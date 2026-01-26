import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { BookingsService } from '../src/bookings/bookings.service'
import { Clock } from '../src/common/clock'
import { PrismaService } from '../src/database/prisma.service'
import { DispatchService } from '../src/dispatch/dispatch.service'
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

describe('bookings and dispatch', () => {
  let app: NestFastifyApplication
  let cooperativeId: string
  let passenger: Record<string, string>

  const server = () => app.getHttpServer()
  const prisma = () => app.get(PrismaService).client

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

  async function driverSession(name: string, at: { lat: number; lng: number }, idleMinutes = 30) {
    const created = await createDriver(app, cooperativeId, {
      name,
      at,
      availableSince: new Date(app.get(Clock).now().getTime() - idleMinutes * 60_000),
    })
    const { headers } = await headersFor(created.email)
    return { ...created, headers }
  }

  async function book(headers: Record<string, string>, extra: object = {}, status = 201) {
    const estimate = await request(server())
      .post('/api/v1/rides/estimate')
      .set(headers)
      .send({ pickup: places.bellecour, dropoff: places.partDieu, ...extra })
      .expect(200)
    return request(server())
      .post('/api/v1/bookings')
      .set(headers)
      .send({
        idempotencyKey: randomUUID(),
        estimateId: estimate.body.id,
        category: 'standard',
        passengers: 1,
        paymentMethod: 'CARD',
      })
      .expect(status)
  }

  const pendingOffer = (bookingId: string) =>
    prisma().dispatchOffer.findFirst({ where: { bookingId, status: 'PENDING' } })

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
  })

  afterAll(async () => {
    await app.close()
  })

  it('offers the ride to the best ranked driver and assigns it on accept', async () => {
    const near = await driverSession('Karim Benali', places.croixRousse.position)
    await driverSession('Sophie Martin', places.confluence.position, 5)

    const created = await book(passenger)
    expect(created.body).toMatchObject({ status: 'SEARCHING', channel: 'APP', pin: null })

    const offer = await pendingOffer(created.body.id)
    expect(offer?.driverId).toBe(near.driver.id)
    const decision = await prisma().dispatchDecision.findFirstOrThrow({
      where: { bookingId: created.body.id },
    })
    expect(decision.reason).toContain('proximité')

    await request(server())
      .post(`/api/v1/dispatch/offers/${offer!.id}/accept`)
      .set(near.headers)
      .expect(200)

    const followed = await request(server())
      .get(`/api/v1/bookings/${created.body.id}`)
      .set(passenger)
      .expect(200)
    expect(followed.body.status).toBe('DRIVER_EN_ROUTE')
    expect(followed.body.pin).toMatch(/^\d{4}$/)
    expect(followed.body.driver).toMatchObject({ firstName: 'Karim' })
    expect(followed.body.driver.vehicle.plate).toBe(near.vehicle.plate)

    const busy = await prisma().driver.findUniqueOrThrow({ where: { id: near.driver.id } })
    expect(busy.availability).toBe('BUSY')
  })

  it('returns the same booking when the request is replayed', async () => {
    await driverSession('Karim Benali', places.croixRousse.position)
    const estimate = await request(server())
      .post('/api/v1/rides/estimate')
      .set(passenger)
      .send({ pickup: places.bellecour, dropoff: places.partDieu })
      .expect(200)
    const body = {
      idempotencyKey: randomUUID(),
      estimateId: estimate.body.id,
      category: 'standard',
      passengers: 1,
      paymentMethod: 'CASH',
    }
    const first = await request(server()).post('/api/v1/bookings').set(passenger).send(body)
    const second = await request(server()).post('/api/v1/bookings').set(passenger).send(body)
    expect(second.body.id).toBe(first.body.id)
    expect(await prisma().booking.count()).toBe(1)
  })

  it('refuses a second ride while one is open', async () => {
    await driverSession('Karim Benali', places.croixRousse.position)
    await book(passenger)
    const second = await book(passenger, {}, 409)
    expect(second.body.code).toBe('active_booking')
  })

  it('moves to the next driver when the offer is declined or expires', async () => {
    const first = await driverSession('Karim Benali', places.croixRousse.position)
    const second = await driverSession('Sophie Martin', places.confluence.position)
    const third = await driverSession('Hugo Lambert', places.partDieu.position)
    const created = await book(passenger)
    const bookingId = created.body.id as string

    const offered = new Set<string>()
    const firstOffer = await pendingOffer(bookingId)
    offered.add(firstOffer!.driverId)
    const owner = [first, second, third].find(
      (driver) => driver.driver.id === firstOffer!.driverId,
    )!
    await request(server())
      .post(`/api/v1/dispatch/offers/${firstOffer!.id}/decline`)
      .set(owner.headers)
      .expect(204)

    const secondOffer = await pendingOffer(bookingId)
    expect(offered.has(secondOffer!.driverId)).toBe(false)
    offered.add(secondOffer!.driverId)

    app.get(Clock).travel(25_000)
    await app.get(DispatchService).expire(secondOffer!.id)
    const thirdOffer = await pendingOffer(bookingId)
    expect(offered.has(thirdOffer!.driverId)).toBe(false)

    const late = [first, second, third].find(
      (driver) => driver.driver.id === secondOffer!.driverId,
    )!
    const refused = await request(server())
      .post(`/api/v1/dispatch/offers/${secondOffer!.id}/accept`)
      .set(late.headers)
      .expect(409)
    expect(refused.body.code).toBe('offer_unavailable')
  })

  it('lets only the offered driver accept the ride', async () => {
    await driverSession('Karim Benali', places.croixRousse.position)
    const other = await driverSession('Sophie Martin', places.paris.position)
    const created = await book(passenger)
    const offer = await pendingOffer(created.body.id)
    await request(server())
      .post(`/api/v1/dispatch/offers/${offer!.id}/accept`)
      .set(other.headers)
      .expect(404)
  })

  it('gives up when nobody is available before the search timeout', async () => {
    const created = await book(passenger, {}, 409)
    expect(created.body.code).toBe('no_vehicle')

    await driverSession('Karim Benali', places.croixRousse.position)
    const booked = await book(passenger)
    await prisma().driver.updateMany({ data: { availability: 'OFFLINE' } })
    await prisma().dispatchOffer.updateMany({ data: { status: 'DECLINED' } })

    app.get(Clock).travel(5 * 60_000)
    await app.get(DispatchService).search(booked.body.id)
    const view = await request(server())
      .get(`/api/v1/bookings/${booked.body.id}`)
      .set(passenger)
      .expect(200)
    expect(view.body.status).toBe('NO_DRIVER')
  })

  it('cancels a ride, frees the driver and hides it from other passengers', async () => {
    const driver = await driverSession('Karim Benali', places.croixRousse.position)
    const created = await book(passenger)
    const offer = await pendingOffer(created.body.id)
    await request(server())
      .post(`/api/v1/dispatch/offers/${offer!.id}/accept`)
      .set(driver.headers)
      .expect(200)

    const stranger = await headersFor('nina@example.com')
    await request(server())
      .get(`/api/v1/bookings/${created.body.id}`)
      .set(stranger.headers)
      .expect(404)

    const cancelled = await request(server())
      .post(`/api/v1/bookings/${created.body.id}/cancel`)
      .set(passenger)
      .send({ reason: 'Plus besoin' })
      .expect(200)
    expect(cancelled.body.status).toBe('CANCELLED')
    const freed = await prisma().driver.findUniqueOrThrow({ where: { id: driver.driver.id } })
    expect(freed.availability).toBe('AVAILABLE')

    const history = await prisma().rideStatusHistory.findMany({
      where: { bookingId: created.body.id },
      orderBy: { createdAt: 'asc' },
    })
    expect(history.map((entry) => entry.toStatus)).toEqual([
      'REQUESTED',
      'SEARCHING',
      'ACCEPTED',
      'DRIVER_EN_ROUTE',
      'CANCELLED',
    ])
  })

  it('records a manual assignment in the audit log', async () => {
    await driverSession('Karim Benali', places.croixRousse.position)
    const chosen = await driverSession('Sophie Martin', places.confluence.position)
    const created = await book(passenger)

    const operator = await headersFor('ops@taxis-rhone.example.com')
    await grantRoles(app, operator.userId, cooperativeId, ['OPERATOR'])
    await request(server())
      .post(`/api/v1/admin/bookings/${created.body.id}/assign`)
      .set(passenger)
      .send({ driverId: chosen.driver.id, reason: 'Client habitué' })
      .expect(403)
    await request(server())
      .post(`/api/v1/admin/bookings/${created.body.id}/assign`)
      .set(operator.headers)
      .send({ driverId: chosen.driver.id, reason: 'Client habitué' })
      .expect(204)

    const ride = await prisma().ride.findUniqueOrThrow({ where: { bookingId: created.body.id } })
    expect(ride.driverId).toBe(chosen.driver.id)
    expect(await pendingOffer(created.body.id)).toBeNull()
    const audit = await prisma().auditLog.findFirstOrThrow({
      where: { action: 'dispatch.manual_assignment' },
    })
    expect(audit).toMatchObject({ actorUserId: operator.userId, reason: 'Client habitué' })
  })

  it('keeps a scheduled ride on hold until its release', async () => {
    const at = new Date(app.get(Clock).now().getTime() + 3 * 60 * 60_000).toISOString()
    const created = await book(passenger, { scheduledAt: at })
    expect(created.body.status).toBe('SCHEDULED')
    expect(await prisma().dispatchOffer.count()).toBe(0)

    const driver = await driverSession('Karim Benali', places.croixRousse.position)
    await app.get(BookingsService).release(created.body.id)
    const offer = await pendingOffer(created.body.id)
    expect(offer?.driverId).toBe(driver.driver.id)
  })
})
