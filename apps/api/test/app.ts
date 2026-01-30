import { Test } from '@nestjs/testing'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { AppModule } from '../src/app.module'
import { configureApp, createAdapter } from '../src/bootstrap'

export async function createTestApp() {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile()
  const app = moduleRef.createNestApplication<NestFastifyApplication>(createAdapter(), {
    rawBody: true,
  })
  await configureApp(app)
  await app.init()
  await app.getHttpAdapter().getInstance().ready()
  return app
}
