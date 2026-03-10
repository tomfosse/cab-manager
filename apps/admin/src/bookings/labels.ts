import type { PaymentMethod, RideStatus } from '@cab/types'

export const CHANNEL_LABELS = { APP: 'Application', WEB: 'Site web', PHONE: 'Téléphone' } as const

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CARD: 'Carte dans l’application',
  WALLET: 'Portefeuille',
  CASH: 'Espèces à bord',
  DRIVER_TERMINAL: 'Terminal du chauffeur',
}

export const ASSIGNABLE: readonly RideStatus[] = ['REQUESTED', 'SCHEDULED', 'SEARCHING']

export const CANCELLABLE: readonly RideStatus[] = [
  'REQUESTED',
  'SCHEDULED',
  'SEARCHING',
  'ACCEPTED',
  'DRIVER_EN_ROUTE',
  'DRIVER_ARRIVED',
]
