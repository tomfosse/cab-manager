import type { DriverProfile } from '@cab/api-client'
import { bearingDegrees, distanceMeters, type LatLng } from '@cab/utils'
import * as Location from 'expo-location'
import { useEffect, useRef, useState } from 'react'
import { useSignedIn } from '../session/session'

export interface Fix {
  position: LatLng
  heading: number
}

const DEMO_TICK_MS = 2_000
const DEMO_SPEED_METERS_PER_SECOND = 18
const HEARTBEAT_MS = 20_000

function stepToward(from: LatLng, to: LatLng, meters: number): LatLng {
  const remaining = distanceMeters(from, to)
  if (remaining <= meters) return to
  const ratio = meters / remaining
  return {
    lat: from.lat + (to.lat - from.lat) * ratio,
    lng: from.lng + (to.lng - from.lng) * ratio,
  }
}

function destinationOf(profile: DriverProfile | undefined): LatLng | null {
  const ride = profile?.activeRide
  if (!ride) return null
  if (ride.status === 'ACCEPTED' || ride.status === 'DRIVER_EN_ROUTE') return ride.pickup.position
  if (ride.status === 'IN_PROGRESS') return ride.dropoff.position
  return null
}

export function usePosition(profile: DriverProfile | undefined) {
  const { api, demoExpiresAt } = useSignedIn()
  const [fix, setFix] = useState<Fix | null>(null)
  const onDuty = profile?.availability === 'AVAILABLE' || profile?.availability === 'BUSY'
  const simulated = !!demoExpiresAt
  const destination = simulated ? destinationOf(profile) : null
  const destinationLat = destination?.lat
  const destinationLng = destination?.lng
  const latest = useRef<Fix | null>(null)
  const known = profile?.position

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
    const target =
      destinationLat !== undefined && destinationLng !== undefined
        ? { lat: destinationLat, lng: destinationLng }
        : null
    let lastSent = 0
    const tick = () => {
      const current = latest.current
      if (!current) return
      let next = current
      if (target && distanceMeters(current.position, target) > 15) {
        const position = stepToward(
          current.position,
          target,
          (DEMO_SPEED_METERS_PER_SECOND * DEMO_TICK_MS) / 1000,
        )
        next = { position, heading: Math.round(bearingDegrees(current.position, position)) }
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
          speed: target ? DEMO_SPEED_METERS_PER_SECOND : 0,
          accuracy: 8,
          recordedAt: new Date().toISOString(),
        })
        .catch(() => undefined)
    }
    tick()
    const timer = setInterval(tick, DEMO_TICK_MS)
    return () => clearInterval(timer)
  }, [api, onDuty, simulated, destinationLat, destinationLng])

  return fix
}
