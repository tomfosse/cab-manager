import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from './generated/prisma/client'

export * from './generated/prisma/client'
export * from './generated/prisma/enums'

export function createPrismaClient(connectionString: string, poolSize = 10) {
  const adapter = new PrismaPg({ connectionString, max: poolSize })
  return new PrismaClient({ adapter })
}

export type Database = ReturnType<typeof createPrismaClient>
