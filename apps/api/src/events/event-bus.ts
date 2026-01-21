import type { RealtimeEnvelope, RealtimeEventName } from '@cab/types'
import { Injectable } from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import { Clock } from '../common/clock'

export interface Published extends RealtimeEnvelope {
  rooms: string[]
}

type Listener = (event: Published) => void

export const rooms = {
  user: (userId: string) => `user:${userId}`,
  driver: (driverId: string) => `driver:${driverId}`,
  booking: (bookingId: string) => `booking:${bookingId}`,
  operations: (cooperativeId: string) => `ops:${cooperativeId}`,
}

const SCHEMA_VERSION = 1

@Injectable()
export class EventBus {
  private readonly listeners = new Set<Listener>()
  readonly recent: Published[] = []

  constructor(private readonly clock: Clock) {}

  subscribe(listener: Listener) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  publish<T>(name: RealtimeEventName, cooperativeId: string, payload: T, targets: string[]) {
    const event: Published = {
      id: randomUUID(),
      name,
      schemaVersion: SCHEMA_VERSION,
      occurredAt: this.clock.now().toISOString(),
      cooperativeId,
      payload,
      rooms: [...new Set([...targets, rooms.operations(cooperativeId)])],
    }
    this.recent.push(event)
    if (this.recent.length > 200) this.recent.shift()
    for (const listener of this.listeners) listener(event)
    return event
  }
}
