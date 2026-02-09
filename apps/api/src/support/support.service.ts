import type { CreateTicketInput, TicketStatus } from '@cab/schemas'
import { Injectable } from '@nestjs/common'
import { notFound } from '../common/errors'
import { PrismaService } from '../database/prisma.service'
import { EventBus } from '../events/event-bus'

@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bus: EventBus,
  ) {}

  async open(cooperativeId: string, userId: string, input: CreateTicketInput) {
    if (input.bookingId) {
      const booking = await this.prisma.client.booking.findFirst({
        where: {
          id: input.bookingId,
          cooperativeId,
          OR: [{ passengerId: userId }, { createdById: userId }, { ride: { driver: { userId } } }],
        },
      })
      if (!booking) throw notFound('Réservation')
    }
    const ticket = await this.prisma.client.supportTicket.create({
      data: {
        cooperativeId,
        userId,
        bookingId: input.bookingId ?? null,
        kind: input.kind,
        subject: input.subject,
        body: input.body,
      },
    })
    if (ticket.kind === 'SAFETY') {
      this.bus.publish(
        'safety.incident.created',
        cooperativeId,
        { ticketId: ticket.id, bookingId: ticket.bookingId },
        [],
      )
    }
    return ticket
  }

  mine(cooperativeId: string, userId: string) {
    return this.prisma.client.supportTicket.findMany({
      where: { cooperativeId, userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })
  }

  async queue(cooperativeId: string, status?: TicketStatus) {
    const tickets = await this.prisma.client.supportTicket.findMany({
      where: {
        cooperativeId,
        ...(status ? { status } : { status: { in: ['OPEN', 'IN_PROGRESS'] } }),
      },
      include: { user: { select: { displayName: true, email: true, phone: true } } },
      orderBy: { createdAt: 'asc' },
      take: 100,
    })
    return tickets.toSorted(
      (left, right) => Number(right.kind === 'SAFETY') - Number(left.kind === 'SAFETY'),
    )
  }

  async update(cooperativeId: string, actorUserId: string, ticketId: string, status: TicketStatus) {
    const ticket = await this.prisma.client.supportTicket.findFirst({
      where: { id: ticketId, cooperativeId },
    })
    if (!ticket) throw notFound('Demande')
    const [updated] = await this.prisma.client.$transaction([
      this.prisma.client.supportTicket.update({ where: { id: ticketId }, data: { status } }),
      this.prisma.client.auditLog.create({
        data: {
          cooperativeId,
          actorUserId,
          action: 'support.status_changed',
          targetType: 'SupportTicket',
          targetId: ticketId,
          data: { from: ticket.status, to: status },
        },
      }),
    ])
    return updated
  }
}
