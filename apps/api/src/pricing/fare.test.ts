import { describe, expect, it } from 'vitest'
import { fareRange, isNight, localMinutesOf, meterFare, type TariffParameters } from './fare'

const tariff: TariffParameters = {
  pickupCents: 280,
  perKmDayCents: 125,
  perKmNightCents: 185,
  perHourSlowCents: 3_900,
  minimumCents: 800,
  nightStartsMinutes: 19 * 60,
  nightEndsMinutes: 7 * 60,
}

describe('fare', () => {
  it('handles a night window that crosses midnight', () => {
    expect(isNight(tariff, 23 * 60)).toBe(true)
    expect(isNight(tariff, 6 * 60 + 59)).toBe(true)
    expect(isNight(tariff, 7 * 60)).toBe(false)
  })

  it('adds pickup, distance and slow traffic in cents', () => {
    const day = meterFare(tariff, {
      distanceMeters: 6_000,
      durationSeconds: 1_200,
      localMinutes: 600,
    })
    expect(day).toBe(280 + 750 + 195)
  })

  it('never goes under the minimum fare', () => {
    const short = fareRange(tariff, {
      distanceMeters: 400,
      durationSeconds: 120,
      localMinutes: 600,
    })
    expect(short.minCents).toBe(800)
    expect(short.maxCents).toBe(800)
  })

  it('gives a range around the expected fare', () => {
    const range = fareRange(tariff, {
      distanceMeters: 6_000,
      durationSeconds: 1_200,
      localMinutes: 1_300,
    })
    expect(range.night).toBe(true)
    expect(range.minCents).toBeLessThan(range.maxCents)
  })

  it('adds the supplements for extra passengers and the category', () => {
    const trip = { distanceMeters: 6_000, durationSeconds: 1_200, localMinutes: 600 }
    const withSupplements = { ...tariff, extraPassengerCents: 250, extraPassengerFrom: 5 }
    expect(meterFare(withSupplements, { ...trip, passengers: 4 })).toBe(meterFare(tariff, trip))
    expect(meterFare(withSupplements, { ...trip, passengers: 6, supplementCents: 300 })).toBe(
      meterFare(tariff, trip) + 2 * 250 + 300,
    )
  })

  it('reads the local time in the cooperative time zone', () => {
    expect(localMinutesOf(new Date('2026-01-16T17:30:00Z'), 'Europe/Paris')).toBe(18 * 60 + 30)
    expect(localMinutesOf(new Date('2026-07-16T17:30:00Z'), 'Europe/Paris')).toBe(19 * 60 + 30)
  })
})
