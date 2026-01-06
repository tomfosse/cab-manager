export const DRIVER_AVAILABILITY = ['OFFLINE', 'AVAILABLE', 'PAUSED', 'BUSY'] as const
export type DriverAvailability = (typeof DRIVER_AVAILABILITY)[number]

export const DOSSIER_STATUSES = ['INCOMPLETE', 'IN_REVIEW', 'APPROVED', 'SUSPENDED'] as const
export type DossierStatus = (typeof DOSSIER_STATUSES)[number]

export const DOCUMENT_TYPES = [
  'IDENTITY',
  'DRIVING_LICENCE',
  'TAXI_CARD',
  'PARKING_PERMIT',
  'INSURANCE',
  'REGISTRATION',
  'COMPANY_PROOF',
] as const
export type DocumentType = (typeof DOCUMENT_TYPES)[number]

export const DOCUMENT_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED'] as const
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number]

export const CRITICAL_DOCUMENTS: readonly DocumentType[] = [
  'DRIVING_LICENCE',
  'TAXI_CARD',
  'PARKING_PERMIT',
  'INSURANCE',
]

export const OFFER_STATUSES = ['PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'WITHDRAWN'] as const
export type OfferStatus = (typeof OFFER_STATUSES)[number]
