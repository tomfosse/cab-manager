import type { Role } from '@cab/types'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import request from 'supertest'
import { OTP_SENDER, type LogOtpSender } from '../src/auth/otp-sender'
import { Clock } from '../src/common/clock'
import { PrismaService } from '../src/database/prisma.service'

export const lyonArea = [
  { lat: 45.69, lng: 4.77 },
  { lat: 45.69, lng: 4.92 },
  { lat: 45.81, lng: 4.92 },
  { lat: 45.81, lng: 4.77 },
]

export async function createCooperative(app: NestFastifyApplication, slug = 'taxis-rhone') {
  return app.get(PrismaService).client.cooperative.create({
    data: {
      slug,
      name: slug === 'taxis-rhone' ? 'Taxis du Rhône' : `Coopérative ${slug}`,
      city: 'Lyon',
      centerLat: 45.7578,
      centerLng: 4.832,
      serviceArea: lyonArea,
    },
  })
}

export async function signIn(
  app: NestFastifyApplication,
  email: string,
  options: { cooperative?: string } = {},
) {
  const server = app.getHttpServer()
  const challenge = await request(server)
    .post('/api/v1/auth/otp')
    .send({ channel: 'email', destination: email })
    .expect(202)
  const sender = app.get<LogOtpSender>(OTP_SENDER)
  const code = sender.sent.filter((message) => message.destination === email).at(-1)!.code
  const session = await request(server)
    .post('/api/v1/auth/verify')
    .send({ challengeId: challenge.body.challengeId, code, cooperative: options.cooperative })
    .expect(200)
  return session.body as { accessToken: string; refreshToken: string; user: { id: string } }
}

export async function grantRoles(
  app: NestFastifyApplication,
  userId: string,
  cooperativeId: string,
  roles: Role[],
) {
  await app.get(PrismaService).client.membership.upsert({
    where: { userId_cooperativeId: { userId, cooperativeId } },
    create: { userId, cooperativeId, roles },
    update: { roles },
  })
}

export async function createTariff(
  app: NestFastifyApplication,
  cooperativeId: string,
  overrides: Partial<{ version: string; effectiveFrom: Date; pickupCents: number }> = {},
) {
  return app.get(PrismaService).client.tariffRule.create({
    data: {
      cooperativeId,
      version: overrides.version ?? '2026-01',
      label: 'Tarif préfectoral 2026',
      source: 'Arrêté préfectoral fictif pour les tests',
      effectiveFrom: overrides.effectiveFrom ?? new Date('2026-01-01T00:00:00Z'),
      pickupCents: overrides.pickupCents ?? 280,
      perKmDayCents: 125,
      perKmNightCents: 185,
      perHourSlowCents: 3_900,
      minimumCents: 800,
      nightStartsMinutes: 19 * 60,
      nightEndsMinutes: 7 * 60,
    },
  })
}

export async function enableCategories(app: NestFastifyApplication, cooperativeId: string) {
  const names = {
    standard: ['Cab Standard', 'Votre taxi du quotidien'],
    comfort: ['Cab Comfort', 'Plus de confort'],
    electric: ['Cab Electric', '100 % électrique'],
    xl: ['Cab XL', 'Groupes et bagages'],
  } as const
  await app.get(PrismaService).client.vehicleCategory.createMany({
    data: Object.entries(names).map(([code, [name, tagline]], index) => ({
      cooperativeId,
      code: code as keyof typeof names,
      name,
      tagline,
      sortOrder: index,
    })),
  })
}

let plateCounter = 100

export async function createDriver(
  app: NestFastifyApplication,
  cooperativeId: string,
  options: {
    name: string
    at: { lat: number; lng: number }
    seats?: number
    comfort?: boolean
    equipment?: ('electric' | 'large_trunk' | 'child_seat' | 'pet_friendly' | 'wheelchair_ramp')[]
    availableSince?: Date
    status?: 'APPROVED' | 'IN_REVIEW'
  },
) {
  const now = app.get(Clock).now()
  const prisma = app.get(PrismaService).client
  const email = `${options.name.toLowerCase().replace(/\s+/g, '.')}@drivers.example.com`
  const user = await prisma.user.create({ data: { email, displayName: options.name } })
  await prisma.membership.create({ data: { userId: user.id, cooperativeId, roles: ['DRIVER'] } })
  const [firstName = options.name, lastName = ''] = options.name.split(' ')
  const driver = await prisma.driver.create({
    data: {
      cooperativeId,
      userId: user.id,
      firstName,
      lastName,
      dossierStatus: options.status ?? 'APPROVED',
      availability: 'AVAILABLE',
      availableSince: options.availableSince ?? new Date(now.getTime() - 30 * 60_000),
      lastLat: options.at.lat,
      lastLng: options.at.lng,
      lastHeading: 90,
      lastAccuracy: 10,
      lastSeenAt: now,
    },
  })
  await prisma.$executeRaw`update "Driver" set position = st_makepoint(${options.at.lng}, ${options.at.lat})::geography where id = ${driver.id}`
  const vehicle = await prisma.vehicle.create({
    data: {
      cooperativeId,
      driverId: driver.id,
      plate: `GT-${plateCounter++}-LY`,
      model: 'Toyota Corolla Hybrid',
      color: 'Blanc',
      seats: options.seats ?? 4,
      comfort: options.comfort ?? false,
      equipment: options.equipment ?? [],
    },
  })
  return { user, driver, vehicle, email }
}

export const places = {
  bellecour: {
    label: 'Place Bellecour',
    address: 'Place Bellecour, 69002 Lyon',
    position: { lat: 45.7578, lng: 4.832 },
  },
  partDieu: {
    label: 'Gare Part-Dieu',
    address: 'Place Charles Béraudier, 69003 Lyon',
    position: { lat: 45.7606, lng: 4.8592 },
  },
  croixRousse: {
    label: 'Croix-Rousse',
    address: 'Place de la Croix-Rousse, 69004 Lyon',
    position: { lat: 45.7743, lng: 4.8317 },
  },
  confluence: {
    label: 'Confluence',
    address: 'Cours Charlemagne, 69002 Lyon',
    position: { lat: 45.7413, lng: 4.8183 },
  },
  paris: {
    label: 'Paris',
    address: 'Place de la Concorde, 75008 Paris',
    position: { lat: 48.8656, lng: 2.3212 },
  },
}
