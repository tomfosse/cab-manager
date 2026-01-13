import cookie from '@fastify/cookie'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import type { INestApplication } from '@nestjs/common'
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify'
import type { IncomingMessage } from 'node:http'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { randomUUID } from 'node:crypto'
import { Logger } from 'nestjs-pino'
import { ENV } from './config/config.module'
import type { Env } from './config/env'

export function createAdapter() {
  return new FastifyAdapter({
    trustProxy: true,
    bodyLimit: 1_048_576,
    genReqId: (request: IncomingMessage) => {
      const header = request.headers['x-correlation-id']
      return typeof header === 'string' && /^[\w-]{8,64}$/.test(header) ? header : randomUUID()
    },
  })
}

export async function configureApp(app: NestFastifyApplication) {
  const env = app.get<Env>(ENV)
  app.useLogger(app.get(Logger))
  app.setGlobalPrefix('api/v1', { exclude: ['health'] })
  app.enableCors({ origin: env.CORS_ORIGINS, credentials: true })
  await app.register(helmet, { contentSecurityPolicy: false })
  await app.register(cookie, { secret: env.SESSION_SECRET })
  await app.register(rateLimit, { max: 300, timeWindow: '1 minute' })
  app.enableShutdownHooks()
  if (env.NODE_ENV === 'development' || env.APP_MODE === 'demo') documentApi(app)
  return app
}

function documentApi(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('Cab Manager API')
    .setVersion('1')
    .addBearerAuth()
    .addCookieAuth('cab_session')
    .build()
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, config))
}
