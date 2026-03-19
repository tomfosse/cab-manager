import type { Cooperative } from '@cab/api-client'
import { isInsidePolygon, type LatLng } from '@cab/utils'
import * as Location from 'expo-location'

export type Located =
  | { point: LatLng; found: true }
  | { point: LatLng; found: false; reason: 'outside' | 'unavailable' }

export async function locate(cooperative: Cooperative): Promise<Located> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync()
    if (!permission.granted) {
      return { point: cooperative.center, found: false, reason: 'unavailable' }
    }
    const current = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    })
    const point = { lat: current.coords.latitude, lng: current.coords.longitude }
    const served =
      cooperative.serviceArea.length < 3 || isInsidePolygon(point, cooperative.serviceArea)
    return served
      ? { point, found: true }
      : { point: cooperative.center, found: false, reason: 'outside' }
  } catch {
    return { point: cooperative.center, found: false, reason: 'unavailable' }
  }
}

export async function startingPoint(cooperative: Cooperative): Promise<LatLng> {
  if (cooperative.isDemo) return cooperative.center
  return (await locate(cooperative)).point
}
