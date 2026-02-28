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

describe('estimates', () => {
  let app: NestFastifyApplication
  let headers: Record<string, string>
  let cooperativeId: string

  beforeAll(async () => {
    app = await createTestApp()
  })

  beforeEach(async () => {
    await resetDatabase(app)
    const cooperative = await createCooperative(app)
    cooperativeId = cooperative.id
    await createTariff(app, cooperative.id)
    await enableCategories(app, cooperative.id)
    const session = await signIn(app, 'lea@example.com', { cooperative: 'taxis-rhone' })
    headers = { authorization: `Bearer ${session.accessToken}`, 'x-cooperative-id': cooperative.id }
  })

  afterAll(async () => {
    await app.close()
  })

  const estimate = (body: object) =>
    request(app.getHttpServer()).post('/api/v1/rides/estimate').set(headers).send(body)

  it('estimates the ride and marks categories with a nearby taxi as available', async () => {
    await createDriver(app, cooperativeId, {
      name: 'Karim Benali',
      at: places.croixRousse.position,
    })
    const response = await estimate({ pickup: places.bellecour, dropoff: places.partDieu }).expect(
      200,
    )

    expect(response.body.distanceMeters).toBeGreaterThan(2_000)
    expect(response.body.tariffVersion).toBe('2026-01')
    const byCode = Object.fromEntries(
      response.body.categories.map((category: { code: string }) => [category.code, category]),
    )
    expect(byCode.standard).toMatchObject({ available: true })
    expect(byCode.standard.pickupEtaSeconds).toBeGreaterThan(0)
    expect(byCode.xl).toMatchObject({ available: false, pickupEtaSeconds: null })
    expect(byCode.standard.fareMinCents).toBe(byCode.xl.fareMinCents)
  })

  it('only offers the categories that seat every passenger and adds their supplements', async () => {
    const prisma = app.get(PrismaService).client
    await prisma.tariffRule.updateMany({
      where: { cooperativeId },
      data: { extraPassengerCents: 250, extraPassengerFrom: 5 },
    })
    await prisma.vehicleCategory.updateMany({
      where: { cooperativeId, code: 'xl' },
      data: { supplementCents: 400 },
    })
    const scheduledAt = new Date(Date.now() + 2 * 3_600_000).toISOString()
    const four = await estimate({
      pickup: places.bellecour,
      dropoff: places.partDieu,
      passengers: 4,
      scheduledAt,
    }).expect(200)
    const six = await estimate({
      pickup: places.bellecour,
      dropoff: places.partDieu,
      passengers: 6,
      scheduledAt,
    }).expect(200)
    const byCode = (body: { categories: { code: string }[] }) =>
      Object.fromEntries(body.categories.map((category) => [category.code, category]))

    expect(byCode(four.body).standard).toMatchObject({ seats: 4, available: true })
    expect(byCode(six.body).standard).toMatchObject({ seats: 4, available: false })
    expect(byCode(six.body).xl).toMatchObject({ seats: 7, available: true })
    expect(byCode(four.body).xl.fareMinCents).toBe(byCode(four.body).standard.fareMinCents + 400)
    expect(byCode(six.body).xl.fareMinCents).toBe(byCode(four.body).xl.fareMinCents + 2 * 250)
  })

  it('ignores drivers whose dossier is not approved', async () => {
    await createDriver(app, cooperativeId, {
      name: 'Paul Morel',
      at: places.croixRousse.position,
      status: 'IN_REVIEW',
    })
    const response = await estimate({ pickup: places.bellecour, dropoff: places.partDieu }).expect(
      200,
    )
    expect(
      response.body.categories.every((category: { available: boolean }) => !category.available),
    ).toBe(true)
  })

  it('refuses a destination outside the service area', async () => {
    const response = await estimate({ pickup: places.bellecour, dropoff: places.paris }).expect(422)
    expect(response.body.code).toBe('outside_service_area')
  })

  it('uses the tariff version in force at the pickup time', async () => {
    const day = 24 * 3_600_000
    await createTariff(app, cooperativeId, {
      version: 'next',
      effectiveFrom: new Date(Date.now() + 2 * day),
      pickupCents: 1_200,
    })
    const now = await estimate({ pickup: places.bellecour, dropoff: places.partDieu }).expect(200)
    const later = await estimate({
      pickup: places.bellecour,
      dropoff: places.partDieu,
      scheduledAt: new Date(Date.now() + 3 * day).toISOString(),
    }).expect(200)
    expect(now.body.tariffVersion).toBe('2026-01')
    expect(later.body.tariffVersion).toBe('next')
    expect(later.body.categories[0].fareMinCents).toBeGreaterThan(
      now.body.categories[0].fareMinCents,
    )
  })

  it('keeps one cooperative away from another one', async () => {
    const other = await createCooperative(app, 'taxis-saone')
    await estimate({ pickup: places.bellecour, dropoff: places.partDieu })
      .set('x-cooperative-id', other.id)
      .expect(403)
  })
})
