import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { AppModule } from './app.module'
import { configureApp, createAdapter } from './bootstrap'
import { ENV } from './config/config.module'
import type { Env } from './config/env'

async function start() {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, createAdapter(), {
    bufferLogs: true,
    rawBody: true,
  })
  await configureApp(app)
  const env = app.get<Env>(ENV)
  await app.listen(env.PORT, '0.0.0.0')
}

void start()
