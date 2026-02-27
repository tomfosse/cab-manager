import { z } from 'zod'

const list = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  )

const optional = z
  .string()
  .optional()
  .transform((value) => (value ? value : undefined))

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  APP_MODE: z.enum(['standard', 'demo']).default('standard'),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: optional,
  JOBS_DRIVER: z.enum(['bullmq', 'memory']).optional(),
  SESSION_SECRET: z.string().min(24),
  CORS_ORIGINS: list,
  PUBLIC_WEB_URL: z.string().default('http://localhost:8081'),
  OTP_SENDER: z.enum(['log', 'brevo', 'twilio']).default('log'),
  BREVO_API_KEY: optional,
  BREVO_SENDER_EMAIL: optional,
  TWILIO_ACCOUNT_SID: optional,
  TWILIO_AUTH_TOKEN: optional,
  TWILIO_FROM: optional,
  ROUTING_PROVIDER: z.enum(['straight', 'osrm', 'geoplateforme']).default('straight'),
  OSRM_URL: optional,
  GEOPLATEFORME_ROUTING_URL: z.string().default('https://data.geopf.fr/navigation/itineraire'),
  PUSH_SENDER: z.enum(['log', 'expo']).default('log'),
  EXPO_ACCESS_TOKEN: optional,
  SMS_SENDER: z.enum(['log', 'twilio']).default('log'),
  PAYMENT_PROVIDER: z.enum(['simulated', 'stripe']).default('simulated'),
  STRIPE_SECRET_KEY: optional,
  STRIPE_WEBHOOK_SECRET: optional,
  DEMO_TEMPLATE_SLUG: z.string().default('demo'),
  DEMO_TICK_MS: z.coerce.number().int().min(0).default(2_000),
  STORAGE_DIR: z.string().default('./storage'),
})

export type Env = z.infer<typeof envSchema>

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source)
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    throw new Error(`Invalid configuration\n${problems.join('\n')}`)
  }
  const env = parsed.data
  if (env.PAYMENT_PROVIDER === 'stripe' && !env.STRIPE_SECRET_KEY?.startsWith('sk_test_')) {
    if (env.APP_MODE === 'demo' || env.NODE_ENV !== 'production') {
      throw new Error('Stripe needs a test key outside production')
    }
  }
  if (
    env.APP_MODE === 'demo' &&
    env.PAYMENT_PROVIDER === 'stripe' &&
    env.STRIPE_SECRET_KEY?.startsWith('sk_live_')
  ) {
    throw new Error('The demo cannot use a live Stripe key')
  }
  return env
}
