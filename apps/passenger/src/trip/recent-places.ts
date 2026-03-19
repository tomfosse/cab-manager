import type { Place } from '@cab/schemas'
import { storage } from '../session/storage'

const RECENT_KEY = 'cab.passenger.recent-places'
const KEPT = 6

const keyOf = (place: Place) => `${place.label}|${place.address}`

export async function readRecentPlaces(): Promise<Place[]> {
  const raw = await storage.read(RECENT_KEY)
  if (!raw) return []
  try {
    return JSON.parse(raw) as Place[]
  } catch {
    return []
  }
}

export async function rememberPlace(place: Place) {
  const kept = (await readRecentPlaces()).filter((known) => keyOf(known) !== keyOf(place))
  await storage.write(RECENT_KEY, JSON.stringify([place, ...kept].slice(0, KEPT)))
}

export function distinctPlaces(places: Place[], limit: number) {
  const seen = new Set<string>()
  return places
    .filter((place) => {
      const key = keyOf(place)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, limit)
}
