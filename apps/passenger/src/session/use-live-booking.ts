import { isFinished } from '@cab/types'
import type { LatLng } from '@cab/utils'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useSignedIn } from './session'

interface LivePayload {
  bookingId?: string
  lat?: number
  lng?: number
  heading?: number
  recordedAt?: string
}

export function useLiveBooking(id: string) {
  const { api, realtime } = useSignedIn()
  const queryClient = useQueryClient()
  const [live, setLive] = useState<{ position: LatLng; heading: number; at: string } | null>(null)

  const query = useQuery({
    queryKey: ['booking', id],
    queryFn: () => api.bookings.get(id),
    refetchInterval: (current) =>
      current.state.data && isFinished(current.state.data.status) ? false : 8_000,
  })

  useEffect(() => {
    realtime.follow(id)
    const stop = realtime.subscribe((event) => {
      const payload = event.payload as LivePayload
      if (payload.bookingId !== id) return
      if (event.name === 'driver.location.updated') {
        if (payload.lat === undefined || payload.lng === undefined) return
        setLive({
          position: { lat: payload.lat, lng: payload.lng },
          heading: payload.heading ?? 0,
          at: payload.recordedAt ?? event.occurredAt,
        })
        return
      }
      void queryClient.invalidateQueries({ queryKey: ['booking', id] })
    })
    return () => {
      stop()
      realtime.unfollow(id)
    }
  }, [id, queryClient, realtime])

  const polled = query.data?.lastDriverPosition
  const driver =
    live && (!polled || live.at >= polled.recordedAt)
      ? live
      : polled
        ? { position: { lat: polled.lat, lng: polled.lng }, heading: polled.heading }
        : null

  return { ...query, booking: query.data, driver }
}
