import { randomUUID } from 'node:crypto'
import type { Role } from '@cab/types'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Clock } from '../src/common/clock'
import { PrismaService } from '../src/database/prisma.service'
import { SMS_SENDER, type LogSmsSender } from '../src/notifications/sms-sender'
import { createTestApp } from './app'
import { resetDatabase } from './db'
import {
  createCooperative,
  createDriver,
  createTariff,
  enableCategories,
  grantRoles,
  places,
  signIn,
} from './fixtures'

describe('back office', () => {
  let app: NestFastifyApplication
  let cooperativeId: string
  let passenger: Record<string, string>
  let admin: Record<string, string>
  let operator: Record<string, string>
  let karim: Awaited<ReturnType<typeof createDriver>>
  let karimHeaders: Record<string, string>

  const server = () => app.getHttpServer()
  const prisma = () => app.get(PrismaService).client
  const post = (path: string, headers: Record<string, string>, body: object = {}) =>
    request(server()).post(`/api/v1${path}`).set(headers).send(body)
  const get = (path: string, headers: Record<string, string>) =>
    request(server()).get(`/api/v1${path}`).set(headers)

  async function staff(email: string, roles: Role[]) {
    const session = await signIn(app, email, { cooperative: 'taxis-rhone' })
    await grantRoles(app, session.user.id, cooperativeId, roles)
    return { authorization: `Bearer ${session.accessToken}`, 'x-cooperative-id': cooperativeId }
  }

  function phoneBooking(extra: object = {}) {
    return post('/bookings/phone', operator, {
      idempotencyKey: randomUUID(),
      pickup: places.bellecour,
      dropoff: places.partDieu,
      category: 'standard',
      passengers: 2,
      paymentMethod: 'CASH',
      customerName: 'Monique Arnaud',
      customerPhone: '+33478000000',
      ...extra,
    })
  }

  async function documents(driverId: string, expiresInDays: number) {
    const expiresAt = new Date(app.get(Clock).now().getTime() + expiresInDays * 24 * 3_600_000)
    await prisma().driverDocument.createMany({
      data: (['DRIVING_LICENCE', 'TAXI_CARD', 'PARKING_PERMIT', 'INSURANCE'] as const).map(
        (type) => ({
          driverId,
          type,
          status: 'APPROVED',
          storageKey: `documents/${driverId}/${type}.pdf`,
          fileName: `${type.toLowerCase()}.pdf`,
          mimeType: 'application/pdf',
          expiresAt,
        }),
      ),
    })
  }

  beforeAll(async () => {
    app = await createTestApp()
  })

  beforeEach(async () => {
    await resetDatabase(app)
    app.get<LogSmsSender>(SMS_SENDER).sent.length = 0
    const cooperative = await createCooperative(app)
    cooperativeId = cooperative.id
    await createTariff(app, cooperativeId)
    await enableCategories(app, cooperativeId)
    const session = await signIn(app, 'lea@example.com', { cooperative: 'taxis-rhone' })
    passenger = {
      authorization: `Bearer ${session.accessToken}`,
      'x-cooperative-id': cooperativeId,
    }
    operator = await staff('ops@taxis-rhone.example.com', ['OPERATOR'])
    admin = await staff('direction@taxis-rhone.example.com', ['COOP_ADMIN'])
    karim = await createDriver(app, cooperativeId, {
      name: 'Karim Benali',
      at: places.croixRousse.position,
    })
    const driverSession = await signIn(app, karim.email, { cooperative: 'taxis-rhone' })
    karimHeaders = {
      authorization: `Bearer ${driverSession.accessToken}`,
      'x-cooperative-id': cooperativeId,
    }
  })

  afterAll(async () => {
    await app.close()
  })

  it('books a ride by phone, dispatches it and texts the customer', async () => {
    const created = await phoneBooking().expect(201)
    expect(created.body).toMatchObject({ channel: 'PHONE', status: 'SEARCHING', passengers: 2 })
    expect(await prisma().dispatchOffer.count({ where: { driverId: karim.driver.id } })).toBe(1)

    const texts = app.get<LogSmsSender>(SMS_SENDER).sent
    expect(texts).toHaveLength(1)
    expect(texts[0]).toMatchObject({ to: '+33478000000' })
    expect(texts[0]?.body).toContain(created.body.reference)

    const listed = await get('/admin/bookings?status=SEARCHING', operator).expect(200)
    expect(listed.body.items[0]).toMatchObject({
      id: created.body.id,
      customerName: 'Monique Arnaud',
    })
  })

  it('keeps phone bookings to payments made in the vehicle', async () => {
    const refused = await phoneBooking({ paymentMethod: 'CARD' }).expect(422)
    expect(refused.body.code).toBe('payment_in_vehicle_only')
    await phoneBooking().set(passenger).expect(403)
  })

  it('approves a driver only with valid documents and records it', async () => {
    const newcomer = await createDriver(app, cooperativeId, {
      name: 'Sophie Martin',
      at: places.confluence.position,
      status: 'IN_REVIEW',
    })
    const missing = await post(`/admin/drivers/${newcomer.driver.id}/approve`, admin).expect(409)
    expect(missing.body.details.missing).toEqual([
      'DRIVING_LICENCE',
      'TAXI_CARD',
      'PARKING_PERMIT',
      'INSURANCE',
    ])

    await documents(newcomer.driver.id, 200)
    await post(`/admin/drivers/${newcomer.driver.id}/approve`, admin).expect(200)
    await post(`/admin/drivers/${newcomer.driver.id}/approve`, operator).expect(403)

    const audit = await get('/admin/audit', admin).expect(200)
    expect(audit.body[0]).toMatchObject({ action: 'driver.approved', targetId: newcomer.driver.id })
  })

  it('suspends a driver, withdraws the pending offer and lists expiring papers', async () => {
    await documents(karim.driver.id, 10)
    await phoneBooking().expect(201)

    await post(`/admin/drivers/${karim.driver.id}/suspend`, admin, {
      reason: 'Plainte à instruire',
    }).expect(200)
    expect(await prisma().dispatchOffer.count({ where: { status: 'PENDING' } })).toBe(0)

    const drivers = await get('/admin/drivers', operator).expect(200)
    const listed = drivers.body.find((driver: { id: string }) => driver.id === karim.driver.id)
    expect(listed).toMatchObject({ dossierStatus: 'SUSPENDED', availability: 'OFFLINE' })
    expect(listed.expiringDocuments).toHaveLength(4)
    await post('/drivers/availability', karimHeaders, { status: 'AVAILABLE' }).expect(403)
  })

  it('reports the period and exports the ledger', async () => {
    const created = await phoneBooking().expect(201)
    const offer = await prisma().dispatchOffer.findFirstOrThrow()
    await post(`/dispatch/offers/${offer.id}/accept`, karimHeaders).expect(200)
    const ride = await prisma().ride.findUniqueOrThrow({ where: { bookingId: created.body.id } })
    await post(`/rides/${created.body.id}/arrive`, karimHeaders).expect(200)
    await post(`/rides/${created.body.id}/start`, karimHeaders, { pin: ride.pin }).expect(200)
    await post(`/rides/${created.body.id}/complete`, karimHeaders, {
      finalFareCents: 2_150,
    }).expect(200)

    const analytics = await get('/admin/analytics?days=7', admin).expect(200)
    expect(analytics.body).toMatchObject({
      bookings: 1,
      byStatus: { COMPLETED: 1 },
      assignmentRate: 1,
      cancellationRate: 0,
      capturedCents: 2_150,
      fairness: { drivers: 1, fewestRides: 1, mostRides: 1 },
    })
    expect(analytics.body.approachSeconds.p50).toBeGreaterThanOrEqual(0)

    await get('/admin/finance/ledger.csv', operator).expect(403)
    const accountant = await staff('compta@taxis-rhone.example.com', ['ACCOUNTANT'])
    const csv = await get('/admin/finance/ledger.csv?days=30', accountant).expect(200)
    expect(csv.headers['content-type']).toContain('text/csv')
    expect(csv.text).toContain('drivers:earnings;crédit;21,50')
  })

  it('lets riders open tickets and puts safety first in the queue', async () => {
    await post('/support/tickets', passenger, {
      kind: 'LOST_ITEM',
      subject: 'Parapluie oublié',
      body: 'J’ai laissé un parapluie noir sur la banquette arrière.',
    }).expect(201)
    await post('/support/tickets', passenger, {
      kind: 'SAFETY',
      subject: 'Conduite dangereuse',
      body: 'Le chauffeur téléphonait en conduisant sur le quai.',
    }).expect(201)
    await post('/support/tickets', passenger, {
      kind: 'RIDE_ISSUE',
      bookingId: 'not-mine',
      subject: 'Course',
      body: 'Une course qui ne m’appartient pas.',
    }).expect(404)

    const queue = await get('/admin/support/tickets', operator).expect(200)
    expect(queue.body.map((ticket: { kind: string }) => ticket.kind)).toEqual([
      'SAFETY',
      'LOST_ITEM',
    ])
    const updated = await request(server())
      .patch(`/api/v1/admin/support/tickets/${queue.body[1].id}`)
      .set(operator)
      .send({ status: 'RESOLVED' })
      .expect(200)
    expect(updated.body.status).toBe('RESOLVED')
    expect((await get('/support/tickets', passenger).expect(200)).body).toHaveLength(2)
  })
})
