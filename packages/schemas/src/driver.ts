import { DRIVER_AVAILABILITY } from '@cab/types'
import { z } from 'zod'
import { centsSchema, isoDateSchema, placeSchema } from './common'

export const availabilitySchema = z.object({
  status: z.enum(DRIVER_AVAILABILITY).exclude(['BUSY']),
})

export const locationUpdateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  heading: z.number().min(0).max(360).nullable().default(null),
  speed: z.number().min(0).nullable().default(null),
  accuracy: z.number().min(0).max(5_000),
  recordedAt: isoDateSchema,
})

export const earningsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(92).default(7),
})

export const startRideSchema = z.object({
  pin: z.string().regex(/^\d{4}$/),
})

export const completeRideSchema = z.object({
  finalFareCents: centsSchema.max(100_000),
  meterReference: z.string().trim().max(40).optional(),
})

export const startWithoutPinSchema = z.object({
  reason: z.string().trim().min(3).max(280),
})

export const rideIncidentSchema = z.object({
  kind: z.enum(['NO_SHOW', 'PASSENGER_CANCELLED', 'VEHICLE_ISSUE', 'SAFETY', 'OTHER']),
  note: z.string().trim().max(500).optional(),
})

export const offerSchema = z.object({
  id: z.string(),
  bookingId: z.string(),
  expiresAt: z.string(),
  pickup: placeSchema,
  dropoff: placeSchema,
  pickupEtaSeconds: z.number().int(),
  rideDurationSeconds: z.number().int(),
  fareMinCents: centsSchema,
  fareMaxCents: centsSchema,
  passengers: z.number().int(),
  pickupNote: z.string().nullable(),
  score: z.number(),
})

export type LocationUpdate = z.infer<typeof locationUpdateSchema>
export type DispatchOfferView = z.infer<typeof offerSchema>
