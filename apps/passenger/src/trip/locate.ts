import type { Cooperative } from '@cab/api-client'
import { isInsidePolygon, type LatLng } from '@cab/utils'
import * as Location from 'expo-location'

export async function startingPoint(cooperative: Cooperative): Promise<LatLng> {
  if (cooperative.isDemo) return cooperative.center
  try {
    const permission = await Location.requestForegroundPermissionsAsync()
    if (!permission.granted) return cooperative.center
    const current = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    })
    const point = { lat: current.coords.latitude, lng: current.coords.longitude }
    const served =
      cooperative.serviceArea.length < 3 || isInsidePolygon(point, cooperative.serviceArea)
    return served ? point : cooperative.center
  } catch {
    return cooperative.center
  }
}
