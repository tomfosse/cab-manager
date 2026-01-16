import type { VerifyOtpInput } from '@cab/schemas'
import { Injectable } from '@nestjs/common'
import { Clock } from '../common/clock'
import { notFound } from '../common/errors'
import { PrismaService } from '../database/prisma.service'

@Injectable()
export class AccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  async findOrCreate(
    identity: { channel: 'EMAIL' | 'SMS'; destination: string },
    input: Pick<VerifyOtpInput, 'displayName' | 'cooperative'>,
  ) {
    const where =
      identity.channel === 'EMAIL'
        ? { email: identity.destination }
        : { phone: identity.destination }
    const existing = await this.prisma.client.user.findUnique({ where })
    const user =
      existing ??
      (await this.prisma.client.user.create({
        data: { ...where, displayName: input.displayName ?? null },
      }))

    if (input.cooperative) {
      const cooperative = await this.prisma.client.cooperative.findUnique({
        where: { slug: input.cooperative },
      })
      if (cooperative) {
        await this.prisma.client.membership.upsert({
          where: { userId_cooperativeId: { userId: user.id, cooperativeId: cooperative.id } },
          create: { userId: user.id, cooperativeId: cooperative.id, roles: ['PASSENGER'] },
          update: {},
        })
      }
    }
    return user
  }

  async profile(userId: string) {
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      include: { memberships: { include: { cooperative: true } } },
    })
    if (!user) throw notFound('Compte')
    return {
      user: {
        id: user.id,
        displayName: user.displayName,
        email: user.email,
        phone: user.phone,
        locale: user.locale === 'en' ? ('en' as const) : ('fr' as const),
      },
      memberships: user.memberships.map((membership) => ({
        cooperativeId: membership.cooperativeId,
        cooperativeName: membership.cooperative.name,
        roles: membership.roles,
      })),
    }
  }

  async update(userId: string, changes: { displayName?: string; locale?: 'fr' | 'en' }) {
    await this.prisma.client.user.update({ where: { id: userId }, data: changes })
    return this.profile(userId)
  }

  async erase(userId: string) {
    const now = this.clock.now()
    await this.prisma.transaction(async (tx) => {
      await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } })
      await tx.pushToken.deleteMany({ where: { userId } })
      await tx.user.update({
        where: { id: userId },
        data: {
          email: null,
          phone: null,
          displayName: null,
          status: 'DELETED',
          deletedAt: now,
        },
      })
      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'account.erased',
          targetType: 'User',
          targetId: userId,
        },
      })
    })
  }

  async exportData(userId: string) {
    const [profile, bookings, tickets] = await Promise.all([
      this.profile(userId),
      this.prisma.client.booking.findMany({
        where: { passengerId: userId },
        select: {
          reference: true,
          status: true,
          pickup: true,
          dropoff: true,
          createdAt: true,
          fareMinCents: true,
          fareMaxCents: true,
          ride: { select: { finalFareCents: true, startedAt: true, endedAt: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.client.supportTicket.findMany({
        where: { userId },
        select: { kind: true, subject: true, body: true, status: true, createdAt: true },
      }),
    ])
    return { exportedAt: this.clock.now().toISOString(), ...profile, bookings, tickets }
  }
}
