import type { RealtimeEventName } from '@cab/types'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useSignedIn } from '../session/session'

const REFRESHES: Partial<Record<RealtimeEventName, readonly string[]>> = {
  'booking.created': ['bookings', 'analytics'],
  'booking.driver_assigned': ['bookings', 'drivers'],
  'booking.cancelled': ['bookings', 'drivers', 'analytics'],
  'ride.status.updated': ['bookings', 'drivers'],
  'ride.driver_arrived': ['bookings'],
  'ride.started': ['bookings'],
  'ride.completed': ['bookings', 'drivers', 'analytics'],
  'payment.succeeded': ['analytics'],
  'driver.availability.changed': ['drivers'],
  'safety.incident.created': ['tickets', 'bookings'],
}

export function useOperationsFeed() {
  const { realtime } = useSignedIn()
  const queryClient = useQueryClient()

  useEffect(
    () =>
      realtime.subscribe((event) => {
        for (const scope of REFRESHES[event.name] ?? []) {
          void queryClient.invalidateQueries({ queryKey: ['admin', scope] })
        }
      }),
    [realtime, queryClient],
  )
}
