import { randomUUID } from 'node:crypto'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Clock } from '../src/common/clock'
import { PrismaService } from '../src/database/prisma.service'
import { DemoService } from '../src/demo/demo.service'
import { DemoSimulator } from '../src/demo/demo.simulator'
import { createTestApp } from './app'
import { resetDatabase } from './db'
import { createCooperative, createDriver, createTariff, enableCategories, places } from './fixtures'

describe('demo sandboxes', () => {
  let app: NestFastifyApplication
  let templateId: string
  const previous = { mode: process.env.APP_MODE, tick: process.env.DEMO_TICK_MS }

  const server = () => app.getHttpServer()
  const prisma = () => app.get(PrismaService).client
  const clock = () => app.get(Clock)

  const openSandbox = () => request(server()).post('/api/v1/demo/sandboxes').send({})

  beforeAll(async () => {
    process.env.APP_MODE = 'demo'
    process.env.DEMO_TICK_MS = '0'
    app = await createTestApp()
  })

  beforeEach(async () => {
    await resetDatabase(app)
    const template = await createCooperative(app, 'demo')
    templateId = template.id
    await createTariff(app, templateId)
    await enableCategories(app, templateId)
    for (const [name, at] of [
      ['Julie Renard', places.confluence.position],
      ['Karim Benali', places.croixRousse.position],
      ['Sophie Martin', places.partDieu.position],
    ] as const) {
      await createDriver(app, templateId, { name, at })
    }
  })

  afterAll(async () => {
    await app.close()
    process.env.APP_MODE = previous.mode
    process.env.DEMO_TICK_MS = previous.tick
  })

  it('clones the template with a visitor driver and simulated colleagues', async () => {
    const sandbox = await openSandbox().expect(201)
    expect(sandbox.body.slug).toMatch(/^demo-[0-9a-f]{8}$/)
    expect(sandbox.body.sessions.passenger.accessToken).toBeTruthy()
    expect(sandbox.body.sessions.driver.accessToken).toBeTruthy()

    const drivers = await prisma().driver.findMany({
      where: { cooperativeId: sandbox.body.cooperativeId },
      orderBy: { createdAt: 'asc' },
    })
    expect(
      drivers.map((driver) => [driver.firstName, driver.isSimulated, driver.availability]),
    ).toEqual([
      ['Julie', false, 'OFFLINE'],
      ['Karim', true, 'AVAILABLE'],
      ['Sophie', true, 'AVAILABLE'],
    ])
    expect(await prisma().driver.count({ where: { cooperativeId: templateId } })).toBe(3)

    const operator = {
      authorization: `Bearer ${sandbox.body.sessions.operator.accessToken}`,
      'x-cooperative-id': sandbox.body.cooperativeId,
    }
    await request(server()).get('/api/v1/admin/drivers').set(operator).expect(200)
    await request(server())
      .get('/api/v1/admin/drivers')
      .set({ ...operator, 'x-cooperative-id': templateId })
      .expect(403)
  })

  it('lets simulated drivers take a booking from offer to drop-off', async () => {
    const sandbox = await openSandbox().expect(201)
    const cooperativeId = sandbox.body.cooperativeId as string
    const passenger = {
      authorization: `Bearer ${sandbox.body.sessions.passenger.accessToken}`,
      'x-cooperative-id': cooperativeId,
    }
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
        paymentMethod: 'CASH',
      })
      .expect(201)

    const simulator = app.get(DemoSimulator)
    const seen = new Set<string>()
    for (let tick = 0; tick < 120 && !seen.has('COMPLETED'); tick++) {
      clock().travel(5_000)
      await simulator.tick(cooperativeId)
      const current = await prisma().booking.findUniqueOrThrow({ where: { id: booking.body.id } })
      seen.add(current.status)
    }

    expect([...seen]).toEqual(
      expect.arrayContaining(['DRIVER_EN_ROUTE', 'DRIVER_ARRIVED', 'IN_PROGRESS', 'COMPLETED']),
    )
    const ride = await prisma().ride.findUniqueOrThrow({ where: { bookingId: booking.body.id } })
    expect(ride.finalFareCents! % 10).toBe(0)
    expect(ride.finalFareCents).toBeGreaterThanOrEqual(estimate.body.categories[0].fareMinCents)
    expect(
      await prisma().driverLocation.count({ where: { bookingId: booking.body.id } }),
    ).toBeGreaterThan(5)
  })

  it('offers a test ride to the visitor driver before the simulated ones', async () => {
    const sandbox = await openSandbox().expect(201)
    const driver = {
      authorization: `Bearer ${sandbox.body.sessions.driver.accessToken}`,
      'x-cooperative-id': sandbox.body.cooperativeId,
    }
    await request(server()).post('/api/v1/demo/rides').set(driver).expect(409)
    await request(server())
      .post('/api/v1/drivers/availability')
      .set(driver)
      .send({ status: 'AVAILABLE' })
      .expect(200)

    const booking = await request(server()).post('/api/v1/demo/rides').set(driver).expect(201)
    expect(booking.body).toMatchObject({ channel: 'PHONE', status: 'SEARCHING' })
    const offer = await request(server()).get('/api/v1/drivers/me/offer').set(driver).expect(200)
    expect(offer.body.bookingId).toBe(booking.body.id)

    await request(server())
      .post(`/api/v1/dispatch/offers/${offer.body.id}/accept`)
      .set(driver)
      .expect(200)
    const code = await request(server())
      .get(`/api/v1/demo/rides/${booking.body.id}/code`)
      .set(driver)
      .expect(200)
    const ride = await prisma().ride.findUniqueOrThrow({ where: { bookingId: booking.body.id } })
    expect(code.body.pin).toBe(ride.pin)
    const view = await request(server()).get('/api/v1/drivers/me').set(driver).expect(200)
    expect(view.body.activeRide.approach.length).toBeGreaterThan(1)
    expect(view.body.activeRide.approach.at(-1)).toEqual(booking.body.pickup.position)
  })

  it('offers a passenger booking to the visitor driver when on duty', async () => {
    const sandbox = await openSandbox().expect(201)
    const cooperativeId = sandbox.body.cooperativeId as string
    const as = (role: 'passenger' | 'driver') => ({
      authorization: `Bearer ${sandbox.body.sessions[role].accessToken}`,
      'x-cooperative-id': cooperativeId,
    })
    await request(server())
      .post('/api/v1/drivers/availability')
      .set(as('driver'))
      .send({ status: 'AVAILABLE' })
      .expect(200)
    const estimate = await request(server())
      .post('/api/v1/rides/estimate')
      .set(as('passenger'))
      .send({ pickup: places.bellecour, dropoff: places.partDieu })
      .expect(200)
    const booking = await request(server())
      .post('/api/v1/bookings')
      .set(as('passenger'))
      .send({
        idempotencyKey: randomUUID(),
        estimateId: estimate.body.id,
        category: 'standard',
        passengers: 1,
        paymentMethod: 'CASH',
      })
      .expect(201)

    const offer = await request(server())
      .get('/api/v1/drivers/me/offer')
      .set(as('driver'))
      .expect(200)
    expect(offer.body.bookingId).toBe(booking.body.id)
  })

  it('limits how many sandboxes one visitor can open', async () => {
    for (let index = 0; index < 5; index++) await openSandbox().expect(201)
    await openSandbox().expect(429)
  })

  it('removes expired sandboxes with their rides, ledger and accounts but keeps the template', async () => {
    const sandbox = await openSandbox().expect(201)
    const userCount = await prisma().user.count()
    const passenger = {
      authorization: `Bearer ${sandbox.body.sessions.passenger.accessToken}`,
      'x-cooperative-id': sandbox.body.cooperativeId,
    }
    const estimate = await request(server())
      .post('/api/v1/rides/estimate')
      .set(passenger)
      .send({ pickup: places.bellecour, dropoff: places.partDieu })
      .expect(200)
    await request(server())
      .post('/api/v1/bookings')
      .set(passenger)
      .send({
        idempotencyKey: randomUUID(),
        estimateId: estimate.body.id,
        category: 'standard',
        passengers: 1,
        paymentMethod: 'CASH',
      })
      .expect(201)
    for (let tick = 0; tick < 120 && (await prisma().ledgerEntry.count()) === 0; tick++) {
      clock().travel(5_000)
      await app.get(DemoSimulator).tick(sandbox.body.cooperativeId)
    }
    expect(await prisma().ledgerEntry.count()).toBeGreaterThan(0)

    expect(await app.get(DemoService).cleanup()).toBe(0)
    clock().travel(2 * 3_600_000 + 1_000)
    expect(await app.get(DemoService).cleanup()).toBe(1)

    expect(
      await prisma().cooperative.findUnique({ where: { id: sandbox.body.cooperativeId } }),
    ).toBeNull()
    expect(await prisma().user.count()).toBe(userCount - 5)
    expect(await prisma().cooperative.findUnique({ where: { id: templateId } })).not.toBeNull()
    await request(server())
      .get('/api/v1/users/me')
      .set('authorization', `Bearer ${sandbox.body.sessions.passenger.accessToken}`)
      .expect(401)
  })
})
