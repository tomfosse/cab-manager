import { PAYMENT_STATUSES } from '@cab/types'
import { z } from 'zod'
import { centsSchema } from './common'

export const preparePaymentSchema = z.object({
  bookingId: z.string(),
})

export const paymentIntentSchema = z.object({
  paymentId: z.string(),
  provider: z.string(),
  status: z.enum(PAYMENT_STATUSES),
  amountCents: centsSchema,
  clientSecret: z.string().nullable(),
})

export type PreparePaymentInput = z.infer<typeof preparePaymentSchema>
export type PaymentIntent = z.infer<typeof paymentIntentSchema>
