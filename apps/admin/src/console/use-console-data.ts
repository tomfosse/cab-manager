import type { AdminBooking } from '@cab/api-client'
import { ACTIVE_RIDE_STATUSES, type RideStatus } from '@cab/types'
import { useQuery } from '@tanstack/react-query'
import { useSignedIn } from '../session/session'

const WAITING: readonly RideStatus[] = ['REQUESTED', 'SEARCHING', 'NO_DRIVER']

export function useFleet() {
  const { api } = useSignedIn()
  return useQuery({
    queryKey: ['admin', 'drivers'],
    queryFn: () => api.admin.drivers(),
    refetchInterval: 4_000,
  })
}

export function useLiveBookings() {
  const { api } = useSignedIn()
  return useQuery({
    queryKey: ['admin', 'bookings', 'live'],
    queryFn: () => api.admin.bookings(),
    refetchInterval: 10_000,
    select: (page) => {
      const waiting: AdminBooking[] = []
      const moving: AdminBooking[] = []
      for (const booking of page.items) {
        if (WAITING.includes(booking.status)) waiting.push(booking)
        else if (ACTIVE_RIDE_STATUSES.includes(booking.status)) moving.push(booking)
      }
      return { waiting, moving, all: page.items }
    },
  })
}

export function useAnalytics(days: number) {
  const { api } = useSignedIn()
  return useQuery({
    queryKey: ['admin', 'analytics', days],
    queryFn: () => api.admin.analytics(days),
    refetchInterval: 30_000,
  })
}
