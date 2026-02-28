export const VEHICLE_CATEGORIES = [
  'standard',
  'comfort',
  'electric',
  'xl',
  'access',
  'family',
  'pet',
] as const

export type VehicleCategoryCode = (typeof VEHICLE_CATEGORIES)[number]

export const EQUIPMENT = [
  'wheelchair_ramp',
  'child_seat',
  'booster_seat',
  'pet_friendly',
  'large_trunk',
  'electric',
] as const

export type Equipment = (typeof EQUIPMENT)[number]

export const CATEGORY_REQUIREMENTS: Record<
  VehicleCategoryCode,
  { minSeats: number; maxPassengers: number; equipment: readonly Equipment[] }
> = {
  standard: { minSeats: 4, maxPassengers: 4, equipment: [] },
  comfort: { minSeats: 4, maxPassengers: 4, equipment: [] },
  electric: { minSeats: 4, maxPassengers: 4, equipment: ['electric'] },
  xl: { minSeats: 6, maxPassengers: 7, equipment: ['large_trunk'] },
  access: { minSeats: 1, maxPassengers: 3, equipment: ['wheelchair_ramp'] },
  family: { minSeats: 4, maxPassengers: 4, equipment: ['child_seat'] },
  pet: { minSeats: 4, maxPassengers: 4, equipment: ['pet_friendly'] },
}

export interface VehicleProfile {
  seats: number
  equipment: readonly Equipment[]
  comfort: boolean
}

export function servesCategory(vehicle: VehicleProfile, category: VehicleCategoryCode) {
  const requirement = CATEGORY_REQUIREMENTS[category]
  if (vehicle.seats < requirement.minSeats) return false
  if (category === 'comfort' && !vehicle.comfort) return false
  return requirement.equipment.every((item) => vehicle.equipment.includes(item))
}
