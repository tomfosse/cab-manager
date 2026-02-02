import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaService } from '../src/database/prisma.service'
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

describe('payments and ledger', () => {
  let app: NestFastifyApplication
  let cooperativeId: string
  let passenger: Record<string, string>
  let driver: Record<string, string>

  const server = () => app.getHttpServer()
  const prisma = () => app.get(PrismaService).client
  const post = (path: string, headers: Record<string, string>, body: object = {}) =>
    request(server()).post(`/api/v1${path}`).set(headers).send(body)

  async function headersFor(email: string) {
    const session = await signIn(app, email, { cooperative: 'taxis-rhone' })
    return { authorization: `Bearer ${session.accessToken}`, 'x-cooperative-id': cooperativeId }
  }

  async function book(paymentMethod: 'CARD' | 'CASH') {
    const estimate = await post('/rides/estimate', passenger, {
      pickup: places.bellecour,
      dropoff: places.partDieu,
    }).expect(200)
    const booking = await post('/bookings', passenger, {
      idempotencyKey: randomUUID(),
      estimateId: estimate.body.id,
      category: 'standard',
      passengers: 1,
      paymentMethod,
    }).expect(201)
    return booking.body as { id: string; fareMaxCents: number }
  }

  async function driveTo(bookingId: string, finalFareCents: number) {
    const offer = await prisma().dispatchOffer.findFirstOrThrow({
      where: { bookingId, status: 'PENDING' },
    })
    await post(`/dispatch/offers/${offer.id}/accept`, driver).expect(200)
    const ride = await prisma().ride.findUniqueOrThrow({ where: { bookingId } })
    await post(`/rides/${bookingId}/arrive`, driver).expect(200)
    await post(`/rides/${bookingId}/start`, driver, { pin: ride.pin }).expect(200)
    await post(`/rides/${bookingId}/complete`, driver, { finalFareCents }).expect(200)
  }

  async function expectBalancedLedger() {
    const entries = await prisma().ledgerEntry.findMany()
    const sum = (direction: 'DEBIT' | 'CREDIT') =>
      entries
        .filter((entry) => entry.direction === direction)
        .reduce((total, entry) => total + entry.amountCents, 0)
    expect(sum('DEBIT')).toBe(sum('CREDIT'))
    return entries
  }

  beforeAll(async () => {
    app = await createTestApp()
  })

  beforeEach(async () => {
    await resetDatabase(app)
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
  })

  afterAll(async () => {
    await app.close()
  })

  it('holds the upper estimate and captures the metered fare', async () => {
    await prisma().cooperative.update({
      where: { id: cooperativeId },
      data: { settings: { commissionBasisPoints: 800 } },
    })
    const booking = await book('CARD')
    const intent = await post('/payments/intent', passenger, { bookingId: booking.id }).expect(201)
    expect(intent.body).toMatchObject({
      provider: 'simulated',
      status: 'AUTHORIZED',
      amountCents: booking.fareMaxCents,
    })
    const again = await post('/payments/intent', passenger, { bookingId: booking.id }).expect(201)
    expect(again.body.paymentId).toBe(intent.body.paymentId)

    const fare = booking.fareMaxCents - 120
    await driveTo(booking.id, fare)

    const payment = await prisma().payment.findUniqueOrThrow({
      where: { id: intent.body.paymentId },
    })
    expect(payment).toMatchObject({ status: 'CAPTURED', capturedCents: fare })
    const entries = await expectBalancedLedger()
    const commission = Math.round((fare * 800) / 10_000)
    expect(entries.find((entry) => entry.account === 'cooperative:commission')?.amountCents).toBe(
      commission,
    )

    const earnings = await request(server())
      .get('/api/v1/drivers/earnings?days=7')
      .set(driver)
      .expect(200)
    expect(earnings.body).toMatchObject({ totalCents: fare - commission, rides: 1 })
  })

  it('records rides paid in the vehicle without calling the provider', async () => {
    const booking = await book('CASH')
    const refused = await post('/payments/intent', passenger, { bookingId: booking.id }).expect(422)
    expect(refused.body.code).toBe('paid_in_vehicle')

    await driveTo(booking.id, 2_340)
    const payment = await prisma().payment.findFirstOrThrow({ where: { bookingId: booking.id } })
    expect(payment).toMatchObject({
      provider: 'in_vehicle',
      status: 'CAPTURED',
      capturedCents: 2_340,
    })
    const entries = await expectBalancedLedger()
    expect(entries.map((entry) => entry.account).sort()).toEqual([
      'drivers:collected',
      'drivers:earnings',
    ])
  })

  it('releases the hold when the passenger cancels', async () => {
    const booking = await book('CARD')
    const intent = await post('/payments/intent', passenger, { bookingId: booking.id }).expect(201)
    await post(`/bookings/${booking.id}/cancel`, passenger).expect(200)
    const payment = await prisma().payment.findUniqueOrThrow({
      where: { id: intent.body.paymentId },
    })
    expect(payment.status).toBe('CANCELLED')
    expect(await prisma().ledgerEntry.count()).toBe(0)
  })

  it('ignores replayed webhooks and never moves a payment backwards', async () => {
    const booking = await book('CARD')
    const intent = await post('/payments/intent', passenger, { bookingId: booking.id }).expect(201)
    const payment = await prisma().payment.findUniqueOrThrow({
      where: { id: intent.body.paymentId },
    })
    const event = (id: string, status: string) =>
      JSON.stringify({
        id,
        type: 'payment_intent.update',
        providerRef: payment.providerRef,
        status,
        amountCents: null,
        failureReason: null,
      })
    const send = (body: string) =>
      request(server())
        .post('/api/v1/payments/webhook')
        .set('content-type', 'application/json')
        .send(body)

    expect((await send(event('evt_1', 'FAILED')).expect(200)).body.duplicate).toBe(false)
    expect((await send(event('evt_1', 'FAILED')).expect(200)).body.duplicate).toBe(true)
    await send(event('evt_2', 'PENDING')).expect(200)

    const updated = await prisma().payment.findUniqueOrThrow({ where: { id: payment.id } })
    expect(updated.status).toBe('FAILED')
    expect(await prisma().webhookEvent.count()).toBe(2)
  })

  it('refuses to edit or delete ledger entries', async () => {
    const booking = await book('CASH')
    await driveTo(booking.id, 1_500)
    const entry = await prisma().ledgerEntry.findFirstOrThrow()
    await expect(
      prisma().ledgerEntry.update({ where: { id: entry.id }, data: { amountCents: 1 } }),
    ).rejects.toThrow()
    await expect(prisma().ledgerEntry.delete({ where: { id: entry.id } })).rejects.toThrow()
  })
})
