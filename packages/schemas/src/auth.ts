import { ROLES } from '@cab/types'
import { z } from 'zod'

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, 'Numéro au format international, par exemple +33612345678')

export const otpChannelSchema = z.enum(['email', 'sms'])

export const requestOtpSchema = z.discriminatedUnion('channel', [
  z.object({ channel: z.literal('email'), destination: z.email().toLowerCase() }),
  z.object({ channel: z.literal('sms'), destination: phoneSchema }),
])

export const verifyOtpSchema = z.object({
  challengeId: z.string().min(1),
  code: z.string().regex(/^\d{6}$/),
  displayName: z.string().trim().min(1).max(80).optional(),
  cooperative: z.string().trim().min(1).max(60).optional(),
})

export const refreshSchema = z.object({
  refreshToken: z.string().min(1).optional(),
})

export const sessionSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string().optional(),
  expiresAt: z.string(),
  user: z.object({
    id: z.string(),
    displayName: z.string().nullable(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    locale: z.enum(['fr', 'en']),
  }),
  memberships: z.array(
    z.object({
      cooperativeId: z.string(),
      cooperativeName: z.string(),
      roles: z.array(z.enum(ROLES)),
    }),
  ),
})

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  locale: z.enum(['fr', 'en']).optional(),
})

export type RequestOtpInput = z.infer<typeof requestOtpSchema>
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>
export type Session = z.infer<typeof sessionSchema>

export const pushTokenSchema = z.object({
  token: z.string().trim().min(10).max(200),
  platform: z.enum(['ios', 'android', 'web']),
})

export type PushTokenInput = z.infer<typeof pushTokenSchema>
