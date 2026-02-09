import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common'
import { Queue, Worker } from 'bullmq'
import IORedis from 'ioredis'
import { ENV } from '../config/config.module'
import type { Env } from '../config/env'

export type JobName =
  | 'offer.expire'
  | 'dispatch.retry'
  | 'booking.release'
  | 'demo.tick'
  | 'demo.cleanup'
type Handler = (payload: Record<string, string>) => Promise<void>

const QUEUE = 'cab-jobs'

@Injectable()
export class JobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Jobs')
  private readonly handlers = new Map<JobName, Handler>()
  private readonly timers = new Set<NodeJS.Timeout>()
  private connection?: IORedis
  private queue?: Queue
  private worker?: Worker

  constructor(@Inject(ENV) private readonly env: Env) {}

  get driver() {
    return this.env.JOBS_DRIVER ?? (this.env.REDIS_URL ? 'bullmq' : 'memory')
  }

  handle(name: JobName, handler: Handler) {
    this.handlers.set(name, handler)
  }

  async onModuleInit() {
    if (this.driver !== 'bullmq' || !this.env.REDIS_URL) return
    this.connection = new IORedis(this.env.REDIS_URL, { maxRetriesPerRequest: null })
    this.queue = new Queue(QUEUE, { connection: this.connection })
    this.worker = new Worker(QUEUE, (job) => this.run(job.name as JobName, job.data), {
      connection: this.connection,
      concurrency: 8,
    })
  }

  async schedule(name: JobName, payload: Record<string, string>, delayMs: number, key?: string) {
    if (this.queue) {
      await this.queue.add(name, payload, {
        delay: Math.max(0, delayMs),
        jobId: key,
        removeOnComplete: 1_000,
        removeOnFail: 1_000,
        attempts: 3,
        backoff: { type: 'exponential', delay: 1_000 },
      })
      return
    }
    const timer = setTimeout(
      () => {
        this.timers.delete(timer)
        void this.run(name, payload)
      },
      Math.max(0, delayMs),
    )
    timer.unref()
    this.timers.add(timer)
  }

  async run(name: JobName, payload: Record<string, string>) {
    const handler = this.handlers.get(name)
    if (!handler) return
    try {
      await handler(payload)
    } catch (error) {
      this.logger.error({ err: error, name, payload }, 'Job failed')
      if (this.queue) throw error
    }
  }

  async onModuleDestroy() {
    for (const timer of this.timers) clearTimeout(timer)
    await this.worker?.close()
    await this.queue?.close()
    this.connection?.disconnect()
  }
}
