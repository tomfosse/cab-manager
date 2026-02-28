import { roundToTenCents } from '@cab/utils'

export interface TariffParameters {
  pickupCents: number
  perKmDayCents: number
  perKmNightCents: number
  perHourSlowCents: number
  minimumCents: number
  nightStartsMinutes: number
  nightEndsMinutes: number
  extraPassengerCents?: number
  extraPassengerFrom?: number
}

export interface FareInput {
  distanceMeters: number
  durationSeconds: number
  localMinutes: number
  passengers?: number
  supplementCents?: number
}

const SLOW_SHARE = 0.15
const LOW_MARGIN = 0.9
const HIGH_MARGIN = 1.15

export function isNight(tariff: TariffParameters, localMinutes: number) {
  const { nightStartsMinutes: start, nightEndsMinutes: end } = tariff
  return start > end
    ? localMinutes >= start || localMinutes < end
    : localMinutes >= start && localMinutes < end
}

function rawFare(tariff: TariffParameters, input: FareInput) {
  const perKm = isNight(tariff, input.localMinutes) ? tariff.perKmNightCents : tariff.perKmDayCents
  const distance = (input.distanceMeters / 1000) * perKm
  const slow = ((input.durationSeconds * SLOW_SHARE) / 3600) * tariff.perHourSlowCents
  return tariff.pickupCents + distance + slow
}

function supplementsOf(tariff: TariffParameters, input: FareInput) {
  const from = tariff.extraPassengerFrom ?? 5
  const extraPassengers = Math.max(0, (input.passengers ?? 1) - from + 1)
  return extraPassengers * (tariff.extraPassengerCents ?? 0) + (input.supplementCents ?? 0)
}

export function meterFare(tariff: TariffParameters, input: FareInput) {
  return (
    Math.max(tariff.minimumCents, Math.round(rawFare(tariff, input))) + supplementsOf(tariff, input)
  )
}

export function fareRange(tariff: TariffParameters, input: FareInput) {
  const expected = rawFare(tariff, input)
  const supplements = supplementsOf(tariff, input)
  return {
    minCents: Math.max(tariff.minimumCents, roundToTenCents(expected * LOW_MARGIN)) + supplements,
    maxCents: Math.max(tariff.minimumCents, roundToTenCents(expected * HIGH_MARGIN)) + supplements,
    night: isNight(tariff, input.localMinutes),
  }
}

export function localMinutesOf(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0)
  return value('hour') * 60 + value('minute')
}
