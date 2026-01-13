import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestApp } from './app'

describe('health', () => {
  let app: NestFastifyApplication

  beforeAll(async () => {
    app = await createTestApp()
  })

  afterAll(async () => {
    await app.close()
  })

  it('answers once the database is reachable', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(200)
    expect(response.body).toEqual({ status: 'ok' })
  })

  it('returns errors with a code and a correlation id', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/nowhere')
      .set('x-correlation-id', 'test-correlation-1')
      .expect(404)
    expect(response.body).toMatchObject({ code: 'not_found', correlationId: 'test-correlation-1' })
  })
})
