import type { VehicleCategoryCode } from '@cab/types'
import comfort from '../images/comfort.webp'
import comfortSmall from '../images/comfort-small.webp'
import electric from '../images/electric.webp'
import electricSmall from '../images/electric-small.webp'
import standard from '../images/standard.webp'
import standardSmall from '../images/standard-small.webp'
import xl from '../images/xl.webp'
import xlSmall from '../images/xl-small.webp'
import taxiTop from '../map-icons/taxi-top.png'
import { VEHICLE_VISUALS, type PhotoKey } from './manifest'

export * from './manifest'

const photos: Record<PhotoKey, { large: typeof standard; small: typeof standard }> = {
  standard: { large: standard, small: standardSmall },
  comfort: { large: comfort, small: comfortSmall },
  electric: { large: electric, small: electricSmall },
  xl: { large: xl, small: xlSmall },
}

export function vehicleImage(category: VehicleCategoryCode, size: 'large' | 'small' = 'small') {
  const visual = VEHICLE_VISUALS[category]
  return { source: photos[visual.photo][size], alt: visual.alt, generic: visual.generic }
}

export const taxiMapIcon = taxiTop
