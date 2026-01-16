import type { Role } from '@cab/types'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import request from 'supertest'
import { OTP_SENDER, type LogOtpSender } from '../src/auth/otp-sender'
import { PrismaService } from '../src/database/prisma.service'

export const lyonArea = [
  { lat: 45.69, lng: 4.77 },
  { lat: 45.69, lng: 4.92 },
  { lat: 45.81, lng: 4.92 },
  { lat: 45.81, lng: 4.77 },
]

export async function createCooperative(app: NestFastifyApplication, slug = 'taxis-rhone') {
  return app.get(PrismaService).client.cooperative.create({
    data: {
      slug,
      name: slug === 'taxis-rhone' ? 'Taxis du Rhône' : `Coopérative ${slug}`,
      city: 'Lyon',
      centerLat: 45.7578,
      centerLng: 4.832,
      serviceArea: lyonArea,
    },
  })
}

export async function signIn(
  app: NestFastifyApplication,
  email: string,
  options: { cooperative?: string } = {},
) {
  const server = app.getHttpServer()
  const challenge = await request(server)
    .post('/api/v1/auth/otp')
    .send({ channel: 'email', destination: email })
    .expect(202)
  const sender = app.get<LogOtpSender>(OTP_SENDER)
  const code = sender.sent.filter((message) => message.destination === email).at(-1)!.code
  const session = await request(server)
    .post('/api/v1/auth/verify')
    .send({ challengeId: challenge.body.challengeId, code, cooperative: options.cooperative })
    .expect(200)
  return session.body as { accessToken: string; refreshToken: string; user: { id: string } }
}

export async function grantRoles(
  app: NestFastifyApplication,
  userId: string,
  cooperativeId: string,
  roles: Role[],
) {
  await app.get(PrismaService).client.membership.upsert({
    where: { userId_cooperativeId: { userId, cooperativeId } },
    create: { userId, cooperativeId, roles },
    update: { roles },
  })
}
