import { randomUUID } from 'node:crypto'
import Stripe from 'stripe'

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER')

export interface Authorization {
  providerRef: string
  status: 'PENDING' | 'AUTHORIZED'
  clientSecret: string | null
}

export interface ProviderEvent {
  id: string
  type: string
  providerRef: string | null
  status: 'AUTHORIZED' | 'CAPTURED' | 'FAILED' | 'CANCELLED' | null
  amountCents: number | null
  failureReason: string | null
  payload: unknown
}

export interface PaymentProvider {
  readonly name: string
  authorize(input: { amountCents: number; bookingId: string; key: string }): Promise<Authorization>
  capture(providerRef: string, amountCents: number, key: string): Promise<void>
  cancel(providerRef: string): Promise<void>
  parseWebhook(rawBody: Buffer, signature: string | undefined): ProviderEvent
}

export class SimulatedPaymentProvider implements PaymentProvider {
  readonly name = 'simulated'
  readonly captured = new Map<string, number>()

  async authorize(): Promise<Authorization> {
    return { providerRef: `sim_${randomUUID()}`, status: 'AUTHORIZED', clientSecret: null }
  }

  async capture(providerRef: string, amountCents: number) {
    this.captured.set(providerRef, amountCents)
  }

  async cancel() {}

  parseWebhook(rawBody: Buffer): ProviderEvent {
    const event = JSON.parse(rawBody.toString('utf8')) as Omit<ProviderEvent, 'payload'>
    return { ...event, payload: event }
  }
}

const STRIPE_STATUSES: Record<string, ProviderEvent['status']> = {
  'payment_intent.amount_capturable_updated': 'AUTHORIZED',
  'payment_intent.succeeded': 'CAPTURED',
  'payment_intent.payment_failed': 'FAILED',
  'payment_intent.canceled': 'CANCELLED',
}

export class StripePaymentProvider implements PaymentProvider {
  readonly name = 'stripe'
  private readonly stripe: Stripe

  constructor(
    secretKey: string,
    private readonly webhookSecret: string | undefined,
  ) {
    this.stripe = new Stripe(secretKey, { apiVersion: '2025-12-15.clover', maxNetworkRetries: 2 })
  }

  async authorize(input: { amountCents: number; bookingId: string; key: string }) {
    const intent = await this.stripe.paymentIntents.create(
      {
        amount: input.amountCents,
        currency: 'eur',
        capture_method: 'manual',
        automatic_payment_methods: { enabled: true },
        metadata: { bookingId: input.bookingId },
      },
      { idempotencyKey: input.key },
    )
    return {
      providerRef: intent.id,
      status: intent.status === 'requires_capture' ? ('AUTHORIZED' as const) : ('PENDING' as const),
      clientSecret: intent.client_secret,
    }
  }

  async capture(providerRef: string, amountCents: number, key: string) {
    await this.stripe.paymentIntents.capture(
      providerRef,
      { amount_to_capture: amountCents },
      { idempotencyKey: key },
    )
  }

  async cancel(providerRef: string) {
    await this.stripe.paymentIntents.cancel(providerRef)
  }

  parseWebhook(rawBody: Buffer, signature: string | undefined): ProviderEvent {
    if (!this.webhookSecret || !signature) throw new Error('Missing webhook signature')
    const event = this.stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret)
    const object = event.data.object as Partial<Stripe.PaymentIntent>
    const isIntent = event.type.startsWith('payment_intent.')
    return {
      id: event.id,
      type: event.type,
      providerRef: isIntent ? (object.id ?? null) : null,
      status: STRIPE_STATUSES[event.type] ?? null,
      amountCents:
        event.type === 'payment_intent.succeeded' ? (object.amount_received ?? null) : null,
      failureReason: object.last_payment_error?.message ?? null,
      payload: event,
    }
  }
}
