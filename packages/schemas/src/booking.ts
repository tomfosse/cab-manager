import { EQUIPMENT, PAYMENT_METHODS, RIDE_STATUSES, VEHICLE_CATEGORIES } from '@cab/types'
import { z } from 'zod'
import {
  centsSchema,
  idempotencyKeySchema,
  isoDateSchema,
  latLngSchema,
  placeSchema,
} from './common'

export const estimateRequestSchema = z.object({
  pickup: placeSchema,
  dropoff: placeSchema,
  stops: z.array(placeSchema).max(3).default([]),
  scheduledAt: isoDateSchema.optional(),
  passengers: z.number().int().min(1).max(8).default(1),
})

export const categoryOfferSchema = z.object({
  code: z.enum(VEHICLE_CATEGORIES),
  seats: z.number().int(),
  available: z.boolean(),
  pickupEtaSeconds: z.number().int().nullable(),
  fareMinCents: centsSchema,
  fareMaxCents: centsSchema,
})

export const estimateSchema = z.object({
  id: z.string(),
  distanceMeters: z.number().int(),
  durationSeconds: z.number().int(),
  route: z.array(latLngSchema),
  tariffVersion: z.string(),
  tariffLabel: z.string(),
  expiresAt: z.string(),
  categories: z.array(categoryOfferSchema),
})

export const createBookingSchema = z.object({
  idempotencyKey: idempotencyKeySchema,
  estimateId: z.string(),
  category: z.enum(VEHICLE_CATEGORIES),
  passengers: z.number().int().min(1).max(8),
  needs: z.array(z.enum(EQUIPMENT)).default([]),
  pickupNote: z.string().trim().max(280).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  scheduledAt: isoDateSchema.optional(),
  forThirdParty: z
    .object({ name: z.string().trim().min(1).max(80), phone: z.string().trim().max(20) })
    .optional(),
})

export const phoneBookingSchema = createBookingSchema.omit({ estimateId: true }).extend({
  pickup: placeSchema,
  dropoff: placeSchema,
  customerName: z.string().trim().min(1).max(80),
  customerPhone: z.string().trim().min(6).max(20),
  sendSms: z.boolean().default(true),
})

export const cancelBookingSchema = z.object({
  reason: z.string().trim().max(280).optional(),
})

export const driverCardSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  photoUrl: z.string().nullable(),
  rating: z.number().nullable(),
  vehicle: z.object({
    model: z.string(),
    color: z.string(),
    plate: z.string(),
    category: z.enum(VEHICLE_CATEGORIES),
  }),
})

export const bookingSchema = z.object({
  id: z.string(),
  reference: z.string(),
  status: z.enum(RIDE_STATUSES),
  channel: z.enum(['APP', 'WEB', 'PHONE']),
  category: z.enum(VEHICLE_CATEGORIES),
  pickup: placeSchema,
  dropoff: placeSchema,
  stops: z.array(placeSchema),
  route: z.array(latLngSchema),
  approach: z.array(latLngSchema).nullable(),
  passengers: z.number().int(),
  pickupNote: z.string().nullable(),
  scheduledAt: z.string().nullable(),
  createdAt: z.string(),
  fareMinCents: centsSchema,
  fareMaxCents: centsSchema,
  finalFareCents: centsSchema.nullable(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  pin: z.string().nullable(),
  driver: driverCardSchema.nullable(),
  pickupEtaSeconds: z.number().int().nullable(),
  lastDriverPosition: z
    .object({ lat: z.number(), lng: z.number(), heading: z.number(), recordedAt: z.string() })
    .nullable(),
})

export type EstimateRequest = z.infer<typeof estimateRequestSchema>
export type Estimate = z.infer<typeof estimateSchema>
export type CategoryOffer = z.infer<typeof categoryOfferSchema>
export type CreateBookingInput = z.infer<typeof createBookingSchema>
export type PhoneBookingInput = z.infer<typeof phoneBookingSchema>
export type Booking = z.infer<typeof bookingSchema>
export type DriverCard = z.infer<typeof driverCardSchema>

export const assignBookingSchema = z.object({
  driverId: z.string(),
  reason: z.string().trim().min(3).max(280),
})

export type AssignBookingInput = z.infer<typeof assignBookingSchema>
