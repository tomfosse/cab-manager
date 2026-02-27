import type { RealtimeEventName } from '@cab/types'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useSignedIn } from '../session/session'

const REFRESHING_EVENTS: readonly RealtimeEventName[] = [
  'dispatch.offer.created',
  'dispatch.offer.expired',
  'booking.cancelled',
  'booking.driver_assigned',
  'ride.status.updated',
]

export function useShift() {
  const { api, realtime } = useSignedIn()
  const queryClient = useQueryClient()

  useEffect(
    () =>
      realtime.subscribe((event) => {
        if (REFRESHING_EVENTS.includes(event.name)) {
          void queryClient.invalidateQueries({ queryKey: ['shift'] })
        }
      }),
    [queryClient, realtime],
  )

  return useQuery({
    queryKey: ['shift'],
    queryFn: () => api.drivers.me(),
    refetchInterval: 5_000,
  })
}
