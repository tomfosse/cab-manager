import { z } from 'zod'

export const TICKET_KINDS = [
  'QUESTION',
  'LOST_ITEM',
  'RIDE_ISSUE',
  'PAYMENT',
  'SAFETY',
  'DISPATCH_CONTEST',
] as const

export const TICKET_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const

export const createTicketSchema = z.object({
  kind: z.enum(TICKET_KINDS),
  bookingId: z.string().optional(),
  subject: z.string().trim().min(3).max(120),
  body: z.string().trim().min(10).max(4_000),
})

export const updateTicketSchema = z.object({
  status: z.enum(TICKET_STATUSES),
})

export type CreateTicketInput = z.infer<typeof createTicketSchema>
export type TicketStatus = (typeof TICKET_STATUSES)[number]
