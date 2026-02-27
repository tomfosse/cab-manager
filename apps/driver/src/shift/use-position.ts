import type { DriverProfile } from '@cab/api-client'
import { distanceMeters, metersAlong, pointAlong, type LatLng } from '@cab/utils'
import * as Location from 'expo-location'
import { useEffect, useRef, useState } from 'react'
import { useSignedIn } from '../session/session'

export interface Fix {
  position: LatLng
  heading: number
}

const DEMO_TICK_MS = 2_000
const DEMO_SPEED_METERS_PER_SECOND = 11
const HEARTBEAT_MS = 20_000

function pathOf(profile: DriverProfile | undefined): readonly LatLng[] | null {
  const ride = profile?.activeRide
  if (!ride) return null
  if (ride.status === 'ACCEPTED' || ride.status === 'DRIVER_EN_ROUTE') {
    return ride.approach?.length ? ride.approach : [ride.pickup.position]
  }
  if (ride.status === 'IN_PROGRESS') {
    return ride.route.length ? ride.route : [ride.dropoff.position]
  }
  return null
}

function legOf(profile: DriverProfile | undefined) {
  const ride = profile?.activeRide
  return ride ? `${ride.id}:${ride.status === 'IN_PROGRESS' ? 'trip' : 'approach'}` : null
}

export function usePosition(profile: DriverProfile | undefined) {
  const { api, demoExpiresAt } = useSignedIn()
  const [fix, setFix] = useState<Fix | null>(null)
  const onDuty = profile?.availability === 'AVAILABLE' || profile?.availability === 'BUSY'
  const simulated = !!demoExpiresAt
  const path = simulated ? pathOf(profile) : null
  const leg = simulated ? legOf(profile) : null
  const latest = useRef<Fix | null>(null)
  const currentPath = useRef<readonly LatLng[] | null>(null)
  const known = profile?.position

  useEffect(() => {
    currentPath.current = path
  }, [path])

  useEffect(() => {
    if (!known || latest.current) return
    latest.current = { position: { lat: known.lat, lng: known.lng }, heading: known.heading }
    setFix(latest.current)
  }, [known])

  useEffect(() => {
    if (!onDuty || simulated) return
    let subscription: Location.LocationSubscription | null = null
    let stopped = false
    void (async () => {
      const permission = await Location.requestForegroundPermissionsAsync()
      if (!permission.granted || stopped) return
      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 5_000, distanceInterval: 10 },
        (reading) => {
          const next = {
            position: { lat: reading.coords.latitude, lng: reading.coords.longitude },
            heading:
              reading.coords.heading && reading.coords.heading >= 0 ? reading.coords.heading : 0,
          }
          latest.current = next
          setFix(next)
          void api.drivers
            .sendLocation({
              lat: next.position.lat,
              lng: next.position.lng,
              heading: next.heading,
              speed:
                reading.coords.speed && reading.coords.speed >= 0 ? reading.coords.speed : null,
              accuracy: reading.coords.accuracy ?? 50,
              recordedAt: new Date(reading.timestamp).toISOString(),
            })
            .catch(() => undefined)
        },
      )
    })()
    return () => {
      stopped = true
      subscription?.remove()
    }
  }, [api, onDuty, simulated])

  useEffect(() => {
    if (!onDuty || !simulated) return
    let travelled: number | null = null
    let lastSent = 0
    const tick = () => {
      const current = latest.current
      if (!current) return
      const followed = currentPath.current
      const line =
        followed && followed.length > 1
          ? followed
          : followed
            ? [current.position, followed[0]!]
            : null
      let next = current
      let moving = false
      if (line && distanceMeters(current.position, line[line.length - 1]!) > 15) {
        travelled ??= metersAlong(line, current.position)
        travelled += (DEMO_SPEED_METERS_PER_SECOND * DEMO_TICK_MS) / 1000
        const step = pointAlong(line, travelled)
        next = { position: step.position, heading: Math.round(step.heading) }
        moving = true
        latest.current = next
        setFix(next)
      } else if (Date.now() - lastSent < HEARTBEAT_MS) {
        return
      }
      lastSent = Date.now()
      void api.drivers
        .sendLocation({
          lat: next.position.lat,
          lng: next.position.lng,
          heading: next.heading,
          speed: moving ? DEMO_SPEED_METERS_PER_SECOND : 0,
          accuracy: 8,
          recordedAt: new Date().toISOString(),
        })
        .catch(() => undefined)
    }
    tick()
    const timer = setInterval(tick, DEMO_TICK_MS)
    return () => clearInterval(timer)
  }, [api, onDuty, simulated, leg])

  return fix
}
