export const PAYMENT_STATUSES = [
  'PENDING',
  'AUTHORIZED',
  'CAPTURED',
  'FAILED',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
  'CANCELLED',
] as const

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export const PAYMENT_METHODS = ['CARD', 'WALLET', 'CASH', 'DRIVER_TERMINAL'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const EXTERNAL_PAYMENT_METHODS: readonly PaymentMethod[] = ['CASH', 'DRIVER_TERMINAL']

const PAYMENT_ORDER: Record<PaymentStatus, number> = {
  PENDING: 0,
  AUTHORIZED: 1,
  FAILED: 1,
  CANCELLED: 2,
  CAPTURED: 2,
  PARTIALLY_REFUNDED: 3,
  REFUNDED: 4,
}

export function isPaymentRegression(current: PaymentStatus, next: PaymentStatus) {
  return PAYMENT_ORDER[next] < PAYMENT_ORDER[current]
}
