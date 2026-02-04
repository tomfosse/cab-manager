import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/database/prisma.service'
import { NotificationsService } from '../src/notifications/notifications.service'
import { PUSH_SENDER, type LogPushSender } from '../src/notifications/push-sender'
import { createTestApp } from './app'
import { resetDatabase } from './db'
import {
  createCooperative,
  createDriver,
  createTariff,
  enableCategories,
  places,
  signIn,
} from './fixtures'

describe('notifications', () => {
  let app: NestFastifyApplication
  let cooperativeId: string
  let passenger: Record<string, string>
  let driver: Record<string, string>

  const server = () => app.getHttpServer()
  const prisma = () => app.get(PrismaService).client
  const sender = () => app.get<LogPushSender>(PUSH_SENDER)
  const post = (path: string, headers: Record<string, string>, body: object = {}) =>
    request(server()).post(`/api/v1${path}`).set(headers).send(body)

  async function headersFor(email: string) {
    const session = await signIn(app, email, { cooperative: 'taxis-rhone' })
    return { authorization: `Bearer ${session.accessToken}`, 'x-cooperative-id': cooperativeId }
  }

  async function bookAndAccept() {
    const estimate = await post('/rides/estimate', passenger, {
      pickup: places.bellecour,
      dropoff: places.partDieu,
    }).expect(200)
    const booking = await post('/bookings', passenger, {
      idempotencyKey: randomUUID(),
      estimateId: estimate.body.id,
      category: 'standard',
      passengers: 1,
      paymentMethod: 'CASH',
    }).expect(201)
    const offer = await prisma().dispatchOffer.findFirstOrThrow({
      where: { bookingId: booking.body.id },
    })
    await post(`/dispatch/offers/${offer.id}/accept`, driver).expect(200)
    await app.get(NotificationsService).settled()
    return booking.body.id as string
  }

  beforeAll(async () => {
    app = await createTestApp()
  })

  beforeEach(async () => {
    await resetDatabase(app)
    sender().sent.length = 0
    const cooperative = await createCooperative(app)
    cooperativeId = cooperative.id
    await createTariff(app, cooperativeId)
    await enableCategories(app, cooperativeId)
    passenger = await headersFor('lea@example.com')
    const created = await createDriver(app, cooperativeId, {
      name: 'Karim Benali',
      at: places.croixRousse.position,
    })
    driver = await headersFor(created.email)
    await post('/users/me/push-tokens', passenger, {
      token: 'ExponentPushToken[passenger-iphone]',
      platform: 'ios',
    }).expect(204)
    await post('/users/me/push-tokens', driver, {
      token: 'ExponentPushToken[driver-android]',
      platform: 'android',
    }).expect(204)
  })

  afterAll(async () => {
    await app.close()
  })

  it('tells the driver about the offer and the passenger about the assigned taxi', async () => {
    await bookAndAccept()
    const toDriver = sender().sent.filter((message) => message.to.includes('driver'))
    const toPassenger = sender().sent.filter((message) => message.to.includes('passenger'))

    expect(toDriver.map((message) => message.title)).toEqual(['Nouvelle course proposée'])
    expect(toDriver[0]?.body).toContain('Place Bellecour')
    expect(toPassenger.map((message) => message.title)).toEqual(['Votre taxi est en route'])
    expect(toPassenger[0]?.body).toMatch(/^Karim arrive en Toyota Corolla Hybrid blanc, plaque GT-/)
  })

  it('never puts the pickup code in a push message', async () => {
    const bookingId = await bookAndAccept()
    const ride = await prisma().ride.findUniqueOrThrow({ where: { bookingId } })
    await post(`/rides/${bookingId}/arrive`, driver).expect(200)
    await post(`/rides/${bookingId}/start`, driver, { pin: ride.pin }).expect(200)
    await post(`/rides/${bookingId}/complete`, driver, { finalFareCents: 1_870 }).expect(200)
    await app.get(NotificationsService).settled()

    const bodies = sender().sent.map((message) => message.body)
    expect(bodies.some((body) => body.includes(ride.pin))).toBe(false)
    expect(bodies.at(-1)).toContain('18,70')

    const inbox = await request(server())
      .get('/api/v1/users/me/notifications')
      .set(passenger)
      .expect(200)
    expect(inbox.body.map((item: { template: string }) => item.template)).toEqual([
      'ride_completed',
      'ride_started',
      'driver_arrived',
      'driver_assigned',
    ])
  })

  it('keeps the notification in the inbox when the passenger has no device', async () => {
    await request(server())
      .delete('/api/v1/users/me/push-tokens/ExponentPushToken[passenger-iphone]')
      .set(passenger)
      .expect(204)
    const bookingId = await bookAndAccept()
    await post(`/bookings/${bookingId}/cancel`, passenger).expect(200)
    await app.get(NotificationsService).settled()

    const stored = await prisma().notification.findMany({
      where: { template: { in: ['driver_assigned', 'booking_cancelled'] } },
    })
    expect(stored.map((notification) => notification.status)).toEqual(['stored', 'stored'])
  })
})
