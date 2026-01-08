export const ROLES = [
  'PASSENGER',
  'DRIVER',
  'OPERATOR',
  'MANAGER',
  'ACCOUNTANT',
  'COOP_ADMIN',
] as const

export type Role = (typeof ROLES)[number]

export const PERMISSIONS = [
  'bookings:create',
  'bookings:read-own',
  'bookings:read-all',
  'bookings:assign',
  'bookings:cancel-any',
  'drivers:operate',
  'drivers:review',
  'vehicles:manage',
  'finance:read',
  'finance:write',
  'tariffs:manage',
  'zones:manage',
  'members:manage',
  'support:handle',
  'analytics:read',
  'settings:manage',
] as const

export type Permission = (typeof PERMISSIONS)[number]

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  PASSENGER: ['bookings:create', 'bookings:read-own'],
  DRIVER: ['drivers:operate', 'bookings:read-own'],
  OPERATOR: [
    'bookings:create',
    'bookings:read-all',
    'bookings:assign',
    'bookings:cancel-any',
    'support:handle',
  ],
  MANAGER: [
    'bookings:read-all',
    'drivers:review',
    'vehicles:manage',
    'zones:manage',
    'support:handle',
    'analytics:read',
  ],
  ACCOUNTANT: ['bookings:read-all', 'finance:read', 'finance:write', 'analytics:read'],
  COOP_ADMIN: [
    'bookings:create',
    'bookings:read-all',
    'bookings:assign',
    'bookings:cancel-any',
    'drivers:review',
    'vehicles:manage',
    'finance:read',
    'tariffs:manage',
    'zones:manage',
    'members:manage',
    'support:handle',
    'analytics:read',
    'settings:manage',
  ],
}

export function hasPermission(roles: readonly Role[], permission: Permission) {
  return roles.some((role) => ROLE_PERMISSIONS[role].includes(permission))
}

export const STAFF_ROLES: readonly Role[] = ['OPERATOR', 'MANAGER', 'ACCOUNTANT', 'COOP_ADMIN']
