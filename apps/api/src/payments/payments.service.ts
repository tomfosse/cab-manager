import type { Payment } from '@cab/database'
import { EXTERNAL_PAYMENT_METHODS, isPaymentRegression } from '@cab/types'
import { Inject, Injectable, Logger } from '@nestjs/common'
import { conflict, invalid, isUniqueViolation, notFound } from '../common/errors'
import { PrismaService, type Tx } from '../database/prisma.service'
import { EventBus, rooms } from '../events/event-bus'
import { PAYMENT_PROVIDER, type PaymentProvider, type ProviderEvent } from './payment-provider'

const OPEN_PAYMENT_STATUSES = ['PENDING', 'AUTHORIZED'] as const

interface CooperativeSettings {
  commissionBasisPoints?: number
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger('Payments')

  constructor(
    private readonly prisma: PrismaService,
    private readonly bus: EventBus,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  async prepare(cooperativeId: string, userId: string, bookingId: string) {
    const booking = await this.prisma.client.booking.findFirst({
      where: {
        id: bookingId,
        cooperativeId,
        OR: [{ passengerId: userId }, { createdById: userId }],
      },
    })
    if (!booking) throw notFound('Réservation')
    if (EXTERNAL_PAYMENT_METHODS.includes(booking.paymentMethod)) {
      throw invalid('paid_in_vehicle', 'Cette course se règle directement auprès du chauffeur')
    }
    if (
      ['CANCELLED', 'NO_DRIVER', 'NO_SHOW', 'COMPLETED', 'INTERRUPTED'].includes(booking.status)
    ) {
      throw conflict('booking_closed', 'Cette course est terminée')
    }

    const existing = await this.prisma.client.payment.findFirst({
      where: { bookingId, status: { in: [...OPEN_PAYMENT_STATUSES] } },
    })
    if (existing) return this.intentView(existing, null)

    const key = `authorize-${bookingId}`
    const authorization = await this.provider.authorize({
      amountCents: booking.fareMaxCents,
      bookingId,
      key,
    })
    try {
      const payment = await this.prisma.client.payment.create({
        data: {
          cooperativeId,
          bookingId,
          provider: this.provider.name,
          providerRef: authorization.providerRef,
          method: booking.paymentMethod,
          status: authorization.status,
          authorizedCents: authorization.status === 'AUTHORIZED' ? booking.fareMaxCents : 0,
          idempotencyKey: key,
        },
      })
      return this.intentView(payment, authorization.clientSecret)
    } catch (error) {
      if (!isUniqueViolation(error)) throw error
      const raced = await this.prisma.client.payment.findUniqueOrThrow({
        where: { idempotencyKey: key },
      })
      return this.intentView(raced, authorization.clientSecret)
    }
  }

  private intentView(payment: Payment, clientSecret: string | null) {
    return {
      paymentId: payment.id,
      provider: payment.provider,
      status: payment.status,
      amountCents: payment.authorizedCents,
      clientSecret,
    }
  }

  async settle(bookingId: string, finalFareCents: number) {
    const booking = await this.prisma.client.booking.findUniqueOrThrow({
      where: { id: bookingId },
      include: { ride: true, cooperative: true },
    })
    const driverId = booking.ride?.driverId ?? null
    const settings = booking.cooperative.settings

    if (EXTERNAL_PAYMENT_METHODS.includes(booking.paymentMethod)) {
      const payment = await this.prisma.transaction(async (tx) => {
        const created = await tx.payment.create({
          data: {
            cooperativeId: booking.cooperativeId,
            bookingId,
            provider: 'in_vehicle',
            method: booking.paymentMethod,
            status: 'CAPTURED',
            capturedCents: finalFareCents,
            idempotencyKey: `in-vehicle-${bookingId}`,
          },
        })
        await this.record(
          tx,
          created,
          driverId,
          finalFareCents,
          commissionOf(settings, finalFareCents),
          'drivers:collected',
        )
        return created
      })
      return this.announce(payment, booking.passengerId)
    }

    const payment = await this.prisma.client.payment.findFirst({
      where: { bookingId, status: 'AUTHORIZED' },
    })
    if (!payment?.providerRef) {
      this.logger.warn(`No authorised payment to capture for booking ${bookingId}`)
      return null
    }
    const amount = Math.min(finalFareCents, payment.authorizedCents)
    try {
      await this.provider.capture(payment.providerRef, amount, `capture-${payment.id}`)
    } catch (error) {
      const failed = await this.prisma.client.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED', failureReason: (error as Error).message.slice(0, 280) },
      })
      return this.announce(failed, booking.passengerId)
    }
    const captured = await this.prisma.transaction(async (tx) => {
      const updated = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'CAPTURED',
          capturedCents: amount,
          failureReason:
            amount < finalFareCents
              ? `Montant au compteur supérieur à l’autorisation de ${finalFareCents - amount} centimes`
              : null,
        },
      })
      await this.record(
        tx,
        updated,
        driverId,
        amount,
        commissionOf(settings, amount),
        'payments:clearing',
      )
      return updated
    })
    return this.announce(captured, booking.passengerId)
  }

  async release(bookingId: string) {
    const payments = await this.prisma.client.payment.findMany({
      where: { bookingId, status: { in: [...OPEN_PAYMENT_STATUSES] } },
    })
    for (const payment of payments) {
      try {
        if (payment.providerRef) await this.provider.cancel(payment.providerRef)
        await this.prisma.client.payment.update({
          where: { id: payment.id },
          data: { status: 'CANCELLED' },
        })
      } catch (error) {
        this.logger.error(`Could not release payment ${payment.id}: ${(error as Error).message}`)
      }
    }
  }

  async handleWebhook(rawBody: Buffer, signature: string | undefined) {
    let event: ProviderEvent
    try {
      event = this.provider.parseWebhook(rawBody, signature)
    } catch {
      throw invalid('invalid_signature', 'Signature du webhook invalide')
    }
    try {
      await this.prisma.client.webhookEvent.create({
        data: {
          provider: this.provider.name,
          externalId: event.id,
          type: event.type,
          payload: event.payload as object,
        },
      })
    } catch (error) {
      if (isUniqueViolation(error)) return { received: true, duplicate: true }
      throw error
    }

    if (event.providerRef && event.status) {
      const payment = await this.prisma.client.payment.findUnique({
        where: { providerRef: event.providerRef },
        include: { booking: { select: { passengerId: true, fareMaxCents: true } } },
      })
      if (
        payment &&
        !isPaymentRegression(payment.status, event.status) &&
        payment.status !== event.status
      ) {
        const updated = await this.prisma.client.payment.update({
          where: { id: payment.id },
          data: {
            status: event.status,
            ...(event.status === 'AUTHORIZED' && payment.authorizedCents === 0
              ? { authorizedCents: payment.booking.fareMaxCents }
              : {}),
            ...(event.amountCents !== null ? { capturedCents: event.amountCents } : {}),
            ...(event.failureReason ? { failureReason: event.failureReason.slice(0, 280) } : {}),
          },
        })
        if (updated.status === 'FAILED') this.announce(updated, payment.booking.passengerId)
      }
    }
    await this.prisma.client.webhookEvent.update({
      where: { provider_externalId: { provider: this.provider.name, externalId: event.id } },
      data: { processedAt: new Date() },
    })
    return { received: true, duplicate: false }
  }

  private async record(
    tx: Tx,
    payment: Payment,
    driverId: string | null,
    amountCents: number,
    commissionCents: number,
    sourceAccount: string,
  ) {
    const base = { cooperativeId: payment.cooperativeId, paymentId: payment.id }
    const entries = [
      { account: sourceAccount, direction: 'DEBIT' as const, amountCents, driverId, kind: 'fare' },
      {
        account: 'drivers:earnings',
        direction: 'CREDIT' as const,
        amountCents: amountCents - commissionCents,
        driverId,
        kind: 'fare',
      },
      {
        account: 'cooperative:commission',
        direction: 'CREDIT' as const,
        amountCents: commissionCents,
        driverId,
        kind: 'commission',
      },
    ].filter((entry) => entry.amountCents > 0)
    await tx.ledgerEntry.createMany({
      data: entries.map((entry) => ({
        ...base,
        ...entry,
        description: entry.kind === 'commission' ? 'Commission de la coopérative' : 'Course',
        reference: `${payment.id}:${entry.account}`,
      })),
    })
  }

  private announce(payment: Payment, passengerId: string | null) {
    const name = payment.status === 'FAILED' ? 'payment.failed' : 'payment.succeeded'
    this.bus.publish(
      name,
      payment.cooperativeId,
      { bookingId: payment.bookingId, paymentId: payment.id, status: payment.status },
      [rooms.booking(payment.bookingId), ...(passengerId ? [rooms.user(passengerId)] : [])],
    )
    return payment
  }
}

function commissionOf(settings: unknown, amountCents: number) {
  const basisPoints = (settings as CooperativeSettings | null)?.commissionBasisPoints ?? 0
  return Math.round((amountCents * basisPoints) / 10_000)
}
