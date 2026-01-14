import type { Role } from '@cab/types'
import { Inject, Injectable } from '@nestjs/common'
import { Clock } from '../common/clock'
import { unauthorized } from '../common/errors'
import { ENV } from '../config/config.module'
import type { Env } from '../config/env'
import { PrismaService } from '../database/prisma.service'
import { hashSecret, randomToken } from './tokens'

const ACCESS_TTL_MS = 60 * 60_000
const REFRESH_TTL_MS = 30 * 24 * 60 * 60_000

export interface AuthContext {
  userId: string
  sessionId: string
  displayName: string | null
  memberships: { cooperativeId: string; roles: Role[] }[]
}

export interface IssuedSession {
  accessToken: string
  refreshToken: string
  expiresAt: Date
  refreshExpiresAt: Date
}

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    @Inject(ENV) private readonly env: Env,
  ) {}

  private hash(token: string) {
    return hashSecret(token, this.env.SESSION_SECRET)
  }

  async open(userId: string, userAgent?: string): Promise<IssuedSession> {
    const now = this.clock.now()
    const accessToken = randomToken()
    const refreshToken = randomToken()
    const session = await this.prisma.client.session.create({
      data: {
        userId,
        tokenHash: this.hash(accessToken),
        refreshHash: this.hash(refreshToken),
        expiresAt: new Date(now.getTime() + ACCESS_TTL_MS),
        refreshExpiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
        userAgent: userAgent?.slice(0, 200),
      },
    })
    return {
      accessToken,
      refreshToken,
      expiresAt: session.expiresAt,
      refreshExpiresAt: session.refreshExpiresAt,
    }
  }

  async refresh(refreshToken: string): Promise<IssuedSession> {
    const now = this.clock.now()
    const session = await this.prisma.client.session.findUnique({
      where: { refreshHash: this.hash(refreshToken) },
    })
    if (!session || session.revokedAt || session.refreshExpiresAt < now) throw unauthorized()

    const accessToken = randomToken()
    const nextRefresh = randomToken()
    const rotated = await this.prisma.client.session.updateMany({
      where: { id: session.id, refreshHash: session.refreshHash, revokedAt: null },
      data: {
        tokenHash: this.hash(accessToken),
        refreshHash: this.hash(nextRefresh),
        expiresAt: new Date(now.getTime() + ACCESS_TTL_MS),
        lastUsedAt: now,
      },
    })
    if (rotated.count === 0) throw unauthorized()
    return {
      accessToken,
      refreshToken: nextRefresh,
      expiresAt: new Date(now.getTime() + ACCESS_TTL_MS),
      refreshExpiresAt: session.refreshExpiresAt,
    }
  }

  async resolve(accessToken: string): Promise<AuthContext | null> {
    const now = this.clock.now()
    const session = await this.prisma.client.session.findUnique({
      where: { tokenHash: this.hash(accessToken) },
      include: { user: { include: { memberships: true } } },
    })
    if (!session || session.revokedAt || session.expiresAt < now) return null
    if (session.user.status !== 'ACTIVE') return null
    return {
      userId: session.userId,
      sessionId: session.id,
      displayName: session.user.displayName,
      memberships: session.user.memberships.map((membership) => ({
        cooperativeId: membership.cooperativeId,
        roles: membership.roles,
      })),
    }
  }

  async revoke(userId: string, sessionId: string) {
    await this.prisma.client.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: this.clock.now() },
    })
  }

  async revokeAll(userId: string) {
    await this.prisma.client.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: this.clock.now() },
    })
  }

  list(userId: string) {
    return this.prisma.client.session.findMany({
      where: { userId, revokedAt: null, refreshExpiresAt: { gt: this.clock.now() } },
      select: { id: true, userAgent: true, createdAt: true, lastUsedAt: true },
      orderBy: { lastUsedAt: 'desc' },
    })
  }
}
