import { createPrismaClient, type Database } from '@cab/database'
import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common'
import { ENV } from '../config/config.module'
import type { Env } from '../config/env'

export type Tx = Parameters<Parameters<Database['$transaction']>[0]>[0]

@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly client: Database

  constructor(@Inject(ENV) env: Env) {
    this.client = createPrismaClient(env.DATABASE_URL)
  }

  transaction<T>(work: (tx: Tx) => Promise<T>) {
    return this.client.$transaction(work, { isolationLevel: 'ReadCommitted', timeout: 15_000 })
  }

  async onModuleDestroy() {
    await this.client.$disconnect()
  }
}
