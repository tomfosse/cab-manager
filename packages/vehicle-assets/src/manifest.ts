import type { VehicleCategoryCode } from '@cab/types'

export type PhotoKey = 'standard' | 'comfort' | 'electric' | 'xl'

export interface VehicleVisual {
  photo: PhotoKey
  generic: boolean
  alt: string
}

export const VEHICLE_VISUALS: Record<VehicleCategoryCode, VehicleVisual> = {
  standard: { photo: 'standard', generic: false, alt: 'Berline hybride blanche' },
  comfort: { photo: 'comfort', generic: false, alt: 'Berline noire haut de gamme' },
  electric: { photo: 'electric', generic: false, alt: 'SUV électrique blanc' },
  xl: { photo: 'xl', generic: false, alt: 'Van noir sept places' },
  access: { photo: 'xl', generic: true, alt: 'Van adapté, illustration non contractuelle' },
  family: { photo: 'xl', generic: true, alt: 'Van familial, illustration non contractuelle' },
  pet: { photo: 'standard', generic: true, alt: 'Berline, illustration non contractuelle' },
}

export const PHOTO_SIZE = { width: 960, height: 600 }
export const SMALL_PHOTO_SIZE = { width: 360, height: 225 }
export const MAP_ICON_SIZE = { width: 32, height: 56 }
