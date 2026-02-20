import type { Place } from '@cab/schemas'
import { createContext, use, useMemo, useState, type ReactNode } from 'react'

interface TripValue {
  pickup: Place | null
  dropoff: Place | null
  setPickup: (place: Place) => void
  setDropoff: (place: Place | null) => void
}

const TripContext = createContext<TripValue | null>(null)

export function TripProvider({ children }: { children: ReactNode }) {
  const [pickup, setPickup] = useState<Place | null>(null)
  const [dropoff, setDropoff] = useState<Place | null>(null)
  const value = useMemo(() => ({ pickup, dropoff, setPickup, setDropoff }), [pickup, dropoff])
  return <TripContext value={value}>{children}</TripContext>
}

export function useTrip() {
  const trip = use(TripContext)
  if (!trip) throw new Error('useTrip must be used inside TripProvider')
  return trip
}
