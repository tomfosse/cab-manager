import { Logger } from '@nestjs/common'
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets'
import type { Server, Socket } from 'socket.io'
import { SESSION_COOKIE } from '../auth/auth.guard'
import { type AuthContext, SessionsService } from '../auth/sessions.service'
import { PrismaService } from '../database/prisma.service'
import { EventBus, rooms } from '../events/event-bus'
import { STAFF_ROLES } from '@cab/types'

function tokenOf(socket: Socket) {
  const fromAuth = (socket.handshake.auth as { token?: unknown }).token
  if (typeof fromAuth === 'string') return fromAuth
  const cookie = socket.handshake.headers.cookie ?? ''
  const match = cookie.split(';').find((part) => part.trim().startsWith(`${SESSION_COOKIE}=`))
  return match ? decodeURIComponent(match.split('=')[1] ?? '') : null
}

@WebSocketGateway({ path: '/realtime', cors: { origin: true, credentials: true } })
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  private readonly logger = new Logger('Realtime')

  @WebSocketServer()
  server!: Server

  constructor(
    private readonly bus: EventBus,
    private readonly sessions: SessionsService,
    private readonly prisma: PrismaService,
  ) {}

  afterInit() {
    this.bus.subscribe(({ rooms: targets, ...event }) => {
      this.server.to(targets).emit('event', event)
    })
  }

  async handleConnection(socket: Socket) {
    const token = tokenOf(socket)
    const auth = token ? await this.sessions.resolve(token) : null
    if (!auth) {
      socket.emit('session.expired')
      socket.disconnect(true)
      return
    }
    socket.data.auth = auth
    await socket.join(rooms.user(auth.userId))
    for (const membership of auth.memberships) {
      if (membership.roles.some((role) => STAFF_ROLES.includes(role))) {
        await socket.join(rooms.operations(membership.cooperativeId))
      }
    }
    const drivers = await this.prisma.client.driver.findMany({
      where: { userId: auth.userId },
      select: { id: true },
    })
    for (const driver of drivers) await socket.join(rooms.driver(driver.id))
    socket.emit('ready', { userId: auth.userId })
  }

  @SubscribeMessage('booking.follow')
  async follow(@ConnectedSocket() socket: Socket, @MessageBody() body: { bookingId?: string }) {
    const auth = socket.data.auth as AuthContext | undefined
    if (!auth || typeof body?.bookingId !== 'string') return { ok: false }
    const booking = await this.prisma.client.booking.findUnique({
      where: { id: body.bookingId },
      select: {
        cooperativeId: true,
        passengerId: true,
        ride: { select: { driver: { select: { userId: true } } } },
      },
    })
    const staff = auth.memberships.some(
      (membership) =>
        membership.cooperativeId === booking?.cooperativeId &&
        membership.roles.some((role) => STAFF_ROLES.includes(role)),
    )
    const allowed =
      booking &&
      (booking.passengerId === auth.userId || booking.ride?.driver.userId === auth.userId || staff)
    if (!allowed) {
      this.logger.warn(`Refused booking follow for ${auth.userId}`)
      return { ok: false }
    }
    await socket.join(rooms.booking(body.bookingId))
    return { ok: true }
  }
}
