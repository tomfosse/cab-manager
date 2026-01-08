import { z } from 'zod'

export const latLngSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
})

export const centsSchema = z.number().int().nonnegative()

export const idempotencyKeySchema = z.string().uuid()

export const isoDateSchema = z.iso.datetime({ offset: true })

export const placeSchema = z.object({
  label: z.string().trim().min(1).max(160),
  address: z.string().trim().min(1).max(240),
  position: latLngSchema,
})

export const pageQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export const apiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  correlationId: z.string().optional(),
  details: z.unknown().optional(),
})

export type LatLngInput = z.infer<typeof latLngSchema>
export type Place = z.infer<typeof placeSchema>
export type ApiError = z.infer<typeof apiErrorSchema>
