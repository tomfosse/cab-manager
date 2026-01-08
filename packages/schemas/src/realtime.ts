import { REALTIME_EVENTS } from '@cab/types'
import { z } from 'zod'

export const realtimeEnvelopeSchema = z.object({
  id: z.string(),
  name: z.enum(REALTIME_EVENTS),
  schemaVersion: z.number().int().positive(),
  occurredAt: z.string(),
  cooperativeId: z.string(),
  payload: z.unknown(),
})
