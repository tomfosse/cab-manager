import type { Place } from '@cab/schemas'
import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common'
import { PrismaService } from '../database/prisma.service'
import { EventBus, rooms, type Published } from '../events/event-bus'
import { driverNotices, passengerNotices, type Notice, type RideDetails } from './messages'
import { PUSH_SENDER, type PushSender } from './push-sender'
import { SMS_SENDER, type SmsSender } from './sms-sender'

const INBOX_SIZE = 30

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Notifications')
  private readonly inFlight = new Set<Promise<void>>()
  private unsubscribe?: () => void

  constructor(
    private readonly prisma: PrismaService,
    private readonly bus: EventBus,
    @Inject(PUSH_SENDER) private readonly sender: PushSender,
    @Inject(SMS_SENDER) private readonly sms: SmsSender,
  ) {}

  onModuleInit() {
    this.unsubscribe = this.bus.subscribe((event) => {
      if (event.name === 'notification.received') return
      const task = this.handle(event).catch((error: Error) =>
        this.logger.error(`Notification for ${event.name} failed: ${error.message}`),
      )
      this.inFlight.add(task)
      void task.finally(() => this.inFlight.delete(task))
    })
  }

  onModuleDestroy() {
    this.unsubscribe?.()
  }

  async settled() {
    while (this.inFlight.size > 0) await Promise.all([...this.inFlight])
  }

  private async handle(event: Published) {
    const payload = event.payload as { bookingId?: string; status?: string }
    if (!payload.bookingId) return
    const key =
      event.name === 'ride.status.updated' ? `${event.name}:${payload.status}` : event.name
    const forPassenger = passengerNotices[key]
    const forDriver = driverNotices[key]
    if (!forPassenger && !forDriver) return

    const booking = await this.prisma.client.booking.findUnique({
      where: { id: payload.bookingId },
      include: { ride: { include: { driver: true, vehicle: true } } },
    })
    if (!booking) return
    const ride = booking.ride
    const details: RideDetails = {
      driverFirstName: ride?.driver.firstName ?? null,
      vehicle: ride ? `${ride.vehicle.model} ${ride.vehicle.color.toLowerCase()}` : null,
      plate: ride?.vehicle.plate ?? null,
      pickupLabel: (booking.pickup as unknown as Place).label,
      finalFareCents: ride?.finalFareCents ?? null,
    }

    if (forPassenger && booking.passengerId) {
      const notice = forPassenger(details)
      if (notice) await this.deliver(booking.cooperativeId, booking.passengerId, booking.id, notice)
    }
    if (forDriver && event.name === 'dispatch.offer.created') {
      const offer = event.payload as { id: string }
      const driver = await this.prisma.client.dispatchOffer.findUnique({
        where: { id: offer.id },
        include: { driver: true },
      })
      const notice = forDriver(details)
      if (driver && notice) {
        await this.deliver(booking.cooperativeId, driver.driver.userId, booking.id, notice)
      }
    }
  }

  private async deliver(cooperativeId: string, userId: string, bookingId: string, notice: Notice) {
    const tokens = await this.prisma.client.pushToken.findMany({ where: { userId } })
    const results =
      tokens.length > 0
        ? await this.sender.send(
            tokens.map((token) => ({
              to: token.token,
              title: notice.title,
              body: notice.body,
              data: { bookingId, template: notice.template },
            })),
          )
        : []
    const failed = results.filter((result) => !result.ok)
    const stale = results.filter((result) => result.invalidToken).map((result) => result.token)
    if (stale.length > 0)
      await this.prisma.client.pushToken.deleteMany({ where: { token: { in: stale } } })

    const notification = await this.prisma.client.notification.create({
      data: {
        userId,
        channel: tokens.length > 0 ? `push:${this.sender.name}` : 'in_app',
        template: notice.template,
        status:
          tokens.length === 0 ? 'stored' : failed.length === results.length ? 'failed' : 'sent',
        reference: bookingId,
        error: failed[0]?.error ?? null,
      },
    })
    this.bus.publish(
      'notification.received',
      cooperativeId,
      { id: notification.id, bookingId, title: notice.title, body: notice.body },
      [rooms.user(userId)],
    )
  }

  async sendSms(
    userId: string | null,
    to: string,
    template: string,
    body: string,
    reference: string,
  ) {
    let status = 'sent'
    let error: string | null = null
    try {
      await this.sms.send(to, body)
    } catch (failure) {
      status = 'failed'
      error = (failure as Error).message.slice(0, 280)
      this.logger.warn(`SMS ${template} for ${reference} failed: ${error}`)
    }
    await this.prisma.client.notification.create({
      data: { userId, channel: `sms:${this.sms.name}`, template, status, reference, error },
    })
  }

  async registerToken(userId: string, token: string, platform: string) {
    await this.prisma.client.pushToken.upsert({
      where: { token },
      create: { userId, token, platform },
      update: { userId, platform },
    })
  }

  async forgetToken(userId: string, token: string) {
    await this.prisma.client.pushToken.deleteMany({ where: { userId, token } })
  }

  async inbox(userId: string) {
    const notifications = await this.prisma.client.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: INBOX_SIZE,
    })
    return notifications.map((notification) => ({
      id: notification.id,
      template: notification.template,
      bookingId: notification.reference,
      createdAt: notification.createdAt.toISOString(),
    }))
  }
}
