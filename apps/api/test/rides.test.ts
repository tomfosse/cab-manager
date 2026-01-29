import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Clock } from '../src/common/clock'
import { PrismaService } from '../src/database/prisma.service'
import { EventBus } from '../src/events/event-bus'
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

describe('driver operations and ride lifecycle', () => {
  let app: NestFastifyApplication
  let cooperativeId: string
  let passenger: Record<string, string>
  let driver: Awaited<ReturnType<typeof createDriver>> & { headers: Record<string, string> }

  const server = () => app.getHttpServer()
  const prisma = () => app.get(PrismaService).client
  const now = () => app.get(Clock).now()

  async function headersFor(email: string) {
    const session = await signIn(app, email, { cooperative: 'taxis-rhone' })
    return {
      headers: {
        authorization: `Bearer ${session.accessToken}`,
        'x-cooperative-id': cooperativeId,
      },
      userId: session.user.id,
    }
  }

  async function acceptedRide() {
    const estimate = await request(server())
      .post('/api/v1/rides/estimate')
      .set(passenger)
      .send({ pickup: places.bellecour, dropoff: places.partDieu })
      .expect(200)
    const booking = await request(server())
      .post('/api/v1/bookings')
      .set(passenger)
      .send({
        idempotencyKey: randomUUID(),
        estimateId: estimate.body.id,
        category: 'standard',
        passengers: 1,
        paymentMethod: 'CARD',
      })
      .expect(201)
    const me = await request(server()).get('/api/v1/drivers/me').set(driver.headers).expect(200)
    expect(me.body.offer.bookingId).toBe(booking.body.id)
    await request(server())
      .post(`/api/v1/dispatch/offers/${me.body.offer.id}/accept`)
      .set(driver.headers)
      .expect(200)
    const ride = await prisma().ride.findUniqueOrThrow({ where: { bookingId: booking.body.id } })
    return { bookingId: booking.body.id as string, pin: ride.pin }
  }

  const post = (path: string, headers: Record<string, string>, body: object = {}) =>
    request(server()).post(`/api/v1${path}`).set(headers).send(body)

  beforeAll(async () => {
    app = await createTestApp()
  })

  beforeEach(async () => {
    await resetDatabase(app)
    const cooperative = await createCooperative(app)
    cooperativeId = cooperative.id
    await createTariff(app, cooperativeId)
    await enableCategories(app, cooperativeId)
    passenger = (await headersFor('lea@example.com')).headers
    const created = await createDriver(app, cooperativeId, {
      name: 'Karim Benali',
      at: places.croixRousse.position,
    })
    driver = { ...created, headers: (await headersFor(created.email)).headers }
  })

  afterAll(async () => {
    await app.close()
  })

  it('takes a ride from arrival to completion with the passenger pin', async () => {
    const { bookingId, pin } = await acceptedRide()

    await post(`/rides/${bookingId}/arrive`, driver.headers).expect(200)
    const started = await post(`/rides/${bookingId}/start`, driver.headers, { pin }).expect(200)
    expect(started.body.status).toBe('IN_PROGRESS')

    const completed = await post(`/rides/${bookingId}/complete`, driver.headers, {
      finalFareCents: 1_870,
      meterReference: 'T-20260127-0412',
    }).expect(200)
    expect(completed.body).toMatchObject({ status: 'COMPLETED', finalFareCents: 1_870, pin: null })

    const freed = await prisma().driver.findUniqueOrThrow({ where: { id: driver.driver.id } })
    expect(freed.availability).toBe('AVAILABLE')
    expect(freed.lastRideEndedAt).not.toBeNull()
    const published = app.get(EventBus).recent.map((event) => event.name)
    expect(published).toEqual(
      expect.arrayContaining(['ride.driver_arrived', 'ride.started', 'ride.completed']),
    )
  })

  it('refuses a wrong pin and locks after five attempts', async () => {
    const { bookingId, pin } = await acceptedRide()
    await post(`/rides/${bookingId}/arrive`, driver.headers).expect(200)
    const wrong = pin === '0000' ? '1111' : '0000'

    const first = await post(`/rides/${bookingId}/start`, driver.headers, { pin: wrong }).expect(
      422,
    )
    expect(first.body).toMatchObject({ code: 'wrong_pin', details: { attemptsLeft: 4 } })
    for (let attempt = 0; attempt < 4; attempt++) {
      await post(`/rides/${bookingId}/start`, driver.headers, { pin: wrong }).expect(422)
    }
    await post(`/rides/${bookingId}/start`, driver.headers, { pin }).expect(429)

    const operator = await headersFor('ops@taxis-rhone.example.com')
    await grantRoles(app, operator.userId, cooperativeId, ['OPERATOR'])
    const forced = await post(`/admin/rides/${bookingId}/start`, operator.headers, {
      reason: 'Code lu à voix haute par le passager au téléphone',
    }).expect(200)
    expect(forced.body.status).toBe('IN_PROGRESS')
    expect(await prisma().auditLog.count({ where: { action: 'ride.start_without_pin' } })).toBe(1)
  })

  it('lets the driver declare a no-show only after waiting five minutes', async () => {
    const { bookingId } = await acceptedRide()
    await post(`/rides/${bookingId}/arrive`, driver.headers).expect(200)

    const early = await post(`/rides/${bookingId}/incident`, driver.headers, {
      kind: 'NO_SHOW',
    }).expect(409)
    expect(early.body.code).toBe('too_early')

    app.get(Clock).travel(6 * 60_000)
    const noShow = await post(`/rides/${bookingId}/incident`, driver.headers, {
      kind: 'NO_SHOW',
    }).expect(200)
    expect(noShow.body.status).toBe('NO_SHOW')
  })

  it('interrupts a ride in progress and records safety incidents', async () => {
    const { bookingId, pin } = await acceptedRide()
    await post(`/rides/${bookingId}/arrive`, driver.headers).expect(200)
    await post(`/rides/${bookingId}/start`, driver.headers, { pin }).expect(200)

    const interrupted = await post(`/rides/${bookingId}/incident`, driver.headers, {
      kind: 'SAFETY',
      note: 'Passager agressif',
    }).expect(200)
    expect(interrupted.body.status).toBe('INTERRUPTED')
    const audit = await prisma().auditLog.findFirstOrThrow({ where: { action: 'safety.incident' } })
    expect(audit.reason).toBe('Incident de sécurité : Passager agressif')
  })

  it('keeps other drivers away from the ride', async () => {
    const { bookingId } = await acceptedRide()
    const other = await createDriver(app, cooperativeId, {
      name: 'Sophie Martin',
      at: places.confluence.position,
    })
    const { headers } = await headersFor(other.email)
    await post(`/rides/${bookingId}/arrive`, headers).expect(404)
    await post(`/rides/${bookingId}/arrive`, passenger).expect(403)
  })

  it('stores positions and shares them with the passenger during the ride', async () => {
    const { bookingId } = await acceptedRide()
    const at = now()
    const accepted = await post('/drivers/location', driver.headers, {
      lat: 45.7701,
      lng: 4.8322,
      heading: 180,
      accuracy: 8,
      recordedAt: at.toISOString(),
    }).expect(200)
    expect(accepted.body.accepted).toBe(true)

    const older = await post('/drivers/location', driver.headers, {
      lat: 45.775,
      lng: 4.832,
      accuracy: 8,
      recordedAt: new Date(at.getTime() - 5_000).toISOString(),
    }).expect(200)
    expect(older.body.accepted).toBe(false)

    const view = await request(server())
      .get(`/api/v1/bookings/${bookingId}`)
      .set(passenger)
      .expect(200)
    expect(view.body.lastDriverPosition).toMatchObject({ lat: 45.7701, lng: 4.8322, heading: 180 })
    expect(await prisma().driverLocation.count({ where: { bookingId } })).toBe(1)
  })

  it('goes offline only when no ride is running and checks documents to go online', async () => {
    await post('/drivers/availability', driver.headers, { status: 'PAUSED' }).expect(200)
    await prisma().driverDocument.create({
      data: {
        driverId: driver.driver.id,
        type: 'TAXI_CARD',
        status: 'APPROVED',
        storageKey: 'documents/taxi-card.pdf',
        fileName: 'carte-professionnelle.pdf',
        mimeType: 'application/pdf',
        expiresAt: new Date(now().getTime() - 24 * 3_600_000),
      },
    })
    await post('/drivers/availability', driver.headers, { status: 'AVAILABLE' }).expect(403)
    await prisma().driverDocument.deleteMany()
    await post('/drivers/availability', driver.headers, { status: 'AVAILABLE' }).expect(200)

    await acceptedRide()
    const busy = await post('/drivers/availability', driver.headers, { status: 'OFFLINE' }).expect(
      409,
    )
    expect(busy.body.code).toBe('ride_in_progress')
  })
})
