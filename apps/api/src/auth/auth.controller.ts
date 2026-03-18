import {
  refreshSchema,
  requestOtpSchema,
  verifyOtpSchema,
  type RequestOtpInput,
  type VerifyOtpInput,
} from '@cab/schemas'
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Req, Res } from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { unauthorized } from '../common/errors'
import { ZodPipe } from '../common/zod.pipe'
import { AccountsService } from './accounts.service'
import { REFRESH_COOKIE, SESSION_COOKIE } from './auth.guard'
import { CurrentAuth, Public } from './decorators'
import { OtpService } from './otp.service'
import { type AuthContext, type IssuedSession, SessionsService } from './sessions.service'

const isWebClient = (request: FastifyRequest) => request.headers['x-cab-client'] === 'web'

@Controller('auth')
export class AuthController {
  constructor(
    private readonly otp: OtpService,
    private readonly sessions: SessionsService,
    private readonly accounts: AccountsService,
  ) {}

  @Public()
  @Post('otp')
  @HttpCode(202)
  request(
    @Body(new ZodPipe(requestOtpSchema)) body: RequestOtpInput,
    @Req() request: FastifyRequest,
  ) {
    const locale = request.headers['accept-language']?.startsWith('en') ? 'en' : 'fr'
    return this.otp.request(body, locale)
  }

  @Public()
  @Post('verify')
  @HttpCode(200)
  async verify(
    @Body(new ZodPipe(verifyOtpSchema)) body: VerifyOtpInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const identity = await this.otp.verify(body)
    const user = await this.accounts.findOrCreate(identity, body)
    const issued = await this.sessions.open(user.id, request.headers['user-agent'])
    return this.respond(reply, issued, user.id, {
      cookies: isWebClient(request),
      secure: request.protocol === 'https',
    })
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Body(new ZodPipe(refreshSchema)) body: { refreshToken?: string },
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const token = body.refreshToken ?? request.cookies?.[REFRESH_COOKIE]
    if (!token) throw unauthorized()
    const issued = await this.sessions.refresh(token)
    const auth = await this.sessions.resolve(issued.accessToken)
    if (!auth) throw unauthorized()
    return this.respond(reply, issued, auth.userId, {
      cookies: isWebClient(request) && !body.refreshToken,
      secure: request.protocol === 'https',
    })
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@CurrentAuth() auth: AuthContext, @Res({ passthrough: true }) reply: FastifyReply) {
    await this.sessions.revoke(auth.userId, auth.sessionId)
    reply.clearCookie(SESSION_COOKIE, { path: '/' }).clearCookie(REFRESH_COOKIE, { path: '/' })
  }

  @Get('sessions')
  listSessions(@CurrentAuth() auth: AuthContext) {
    return this.sessions.list(auth.userId)
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  async revokeSession(@CurrentAuth() auth: AuthContext, @Param('id') id: string) {
    await this.sessions.revoke(auth.userId, id)
  }

  private async respond(
    reply: FastifyReply,
    issued: IssuedSession,
    userId: string,
    { cookies, secure }: { cookies: boolean; secure: boolean },
  ) {
    const profile = await this.accounts.profile(userId)
    if (cookies) {
      reply
        .setCookie(SESSION_COOKIE, issued.accessToken, {
          httpOnly: true,
          secure,
          sameSite: 'lax',
          path: '/',
          expires: issued.expiresAt,
        })
        .setCookie(REFRESH_COOKIE, issued.refreshToken, {
          httpOnly: true,
          secure,
          sameSite: 'lax',
          path: '/api/v1/auth',
          expires: issued.refreshExpiresAt,
        })
      return { expiresAt: issued.expiresAt.toISOString(), ...profile }
    }
    return {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      expiresAt: issued.expiresAt.toISOString(),
      ...profile,
    }
  }
}
