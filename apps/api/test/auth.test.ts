import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { OTP_SENDER, type LogOtpSender } from '../src/auth/otp-sender'
import { createTestApp } from './app'
import { resetDatabase } from './db'
import { createCooperative, signIn } from './fixtures'

describe('authentication', () => {
  let app: NestFastifyApplication
  const server = () => app.getHttpServer()

  beforeAll(async () => {
    app = await createTestApp()
  })

  beforeEach(async () => {
    await resetDatabase(app)
  })

  afterAll(async () => {
    await app.close()
  })

  it('signs a passenger in with an e-mail code and joins the cooperative', async () => {
    await createCooperative(app)
    const session = await signIn(app, 'lea.martin@example.com', { cooperative: 'taxis-rhone' })
    const me = await request(server())
      .get('/api/v1/users/me')
      .set('authorization', `Bearer ${session.accessToken}`)
      .expect(200)
    expect(me.body.memberships).toEqual([
      expect.objectContaining({ cooperativeName: 'Taxis du Rhône', roles: ['PASSENGER'] }),
    ])
  })

  it('locks a code after five wrong attempts', async () => {
    const challenge = await request(server())
      .post('/api/v1/auth/otp')
      .send({ channel: 'email', destination: 'hugo@example.com' })
      .expect(202)
    const real = app.get<LogOtpSender>(OTP_SENDER).sent.at(-1)!.code
    const wrong = real === '000000' ? '111111' : '000000'
    for (let attempt = 0; attempt < 5; attempt++) {
      await request(server())
        .post('/api/v1/auth/verify')
        .send({ challengeId: challenge.body.challengeId, code: wrong })
        .expect(422)
    }
    await request(server())
      .post('/api/v1/auth/verify')
      .send({ challengeId: challenge.body.challengeId, code: real })
      .expect(429)
  })

  it('limits how many codes one address can ask for', async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      await request(server())
        .post('/api/v1/auth/otp')
        .send({ channel: 'email', destination: 'flood@example.com' })
        .expect(202)
    }
    await request(server())
      .post('/api/v1/auth/otp')
      .send({ channel: 'email', destination: 'flood@example.com' })
      .expect(429)
  })

  it('rotates refresh tokens and refuses the old one', async () => {
    const session = await signIn(app, 'nina@example.com')
    const refreshed = await request(server())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: session.refreshToken })
      .expect(200)
    expect(refreshed.body.refreshToken).not.toBe(session.refreshToken)
    await request(server())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: session.refreshToken })
      .expect(401)
  })

  it('uses http-only cookies on the web and asks for the client header on writes', async () => {
    const challenge = await request(server())
      .post('/api/v1/auth/otp')
      .send({ channel: 'email', destination: 'web@example.com' })
    const code = app.get<LogOtpSender>(OTP_SENDER).sent.at(-1)!.code
    const verified = await request(server())
      .post('/api/v1/auth/verify')
      .set('x-cab-client', 'web')
      .send({ challengeId: challenge.body.challengeId, code })
      .expect(200)
    expect(verified.body.accessToken).toBeUndefined()
    const cookies = verified.headers['set-cookie'] as unknown as string[]
    expect(cookies.join(';')).toContain('HttpOnly')
    const cookie = cookies.map((line) => line.split(';')[0]).join('; ')

    await request(server()).get('/api/v1/users/me').set('cookie', cookie).expect(200)
    await request(server())
      .patch('/api/v1/users/me')
      .set('cookie', cookie)
      .send({ displayName: 'Web' })
      .expect(403)
    await request(server())
      .patch('/api/v1/users/me')
      .set('cookie', cookie)
      .set('x-cab-client', 'web')
      .send({ displayName: 'Web' })
      .expect(200)
  })

  it('keeps tokens out of cookies for a web client that refreshes with its own token', async () => {
    const session = await signIn(app, 'handoff@example.com')
    const refreshed = await request(server())
      .post('/api/v1/auth/refresh')
      .set('x-cab-client', 'web')
      .send({ refreshToken: session.refreshToken })
      .expect(200)
    expect(refreshed.headers['set-cookie']).toBeUndefined()
    expect(refreshed.body.refreshToken).toEqual(expect.any(String))
    await request(server())
      .get('/api/v1/users/me')
      .set('authorization', `Bearer ${refreshed.body.accessToken}`)
      .expect(200)
  })

  it('erases an account and closes its sessions', async () => {
    const session = await signIn(app, 'gone@example.com')
    const auth = { authorization: `Bearer ${session.accessToken}` }
    await request(server()).delete('/api/v1/users/me').set(auth).expect(204)
    await request(server()).get('/api/v1/users/me').set(auth).expect(401)
  })
})
