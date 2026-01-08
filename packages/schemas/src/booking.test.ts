import { describe, expect, it } from 'vitest'
import { requestOtpSchema } from './auth'
import { createBookingSchema, estimateRequestSchema } from './booking'
import { locationUpdateSchema } from './driver'

const place = (label: string, lat: number, lng: number) => ({
  label,
  address: `${label}, Lyon`,
  position: { lat, lng },
})

describe('schemas', () => {
  it('fills defaults on an estimate request', () => {
    const parsed = estimateRequestSchema.parse({
      pickup: place('Place Bellecour', 45.7578, 4.832),
      dropoff: place('Gare Part-Dieu', 45.7606, 4.8592),
    })
    expect(parsed.passengers).toBe(1)
    expect(parsed.stops).toEqual([])
  })

  it('requires an idempotency key on a booking', () => {
    const result = createBookingSchema.safeParse({
      estimateId: 'est_1',
      category: 'standard',
      passengers: 2,
      paymentMethod: 'CARD',
    })
    expect(result.success).toBe(false)
  })

  it('checks phone numbers for sms codes', () => {
    expect(requestOtpSchema.safeParse({ channel: 'sms', destination: '0612345678' }).success).toBe(
      false,
    )
    expect(
      requestOtpSchema.safeParse({ channel: 'sms', destination: '+33612345678' }).success,
    ).toBe(true)
  })

  it('refuses a location without a timestamp offset', () => {
    const result = locationUpdateSchema.safeParse({
      lat: 45.75,
      lng: 4.83,
      accuracy: 8,
      recordedAt: '2026-01-08 10:00',
    })
    expect(result.success).toBe(false)
  })
})
