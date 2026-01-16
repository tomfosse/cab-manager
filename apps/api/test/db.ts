import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { PrismaService } from '../src/database/prisma.service'

export async function resetDatabase(app: NestFastifyApplication) {
  const prisma = app.get(PrismaService).client
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    select tablename from pg_tables
    where schemaname = 'public' and tablename not in ('_prisma_migrations', 'spatial_ref_sys')`
  const list = tables.map(({ tablename }) => `"${tablename}"`).join(', ')
  await prisma.$transaction([
    prisma.$executeRawUnsafe(`set local cab.purge_demo = 'on'`),
    prisma.$executeRawUnsafe(`truncate ${list} cascade`),
  ])
}
