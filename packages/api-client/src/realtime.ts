import type { RealtimeEventName } from '@cab/types'
import { io, type Socket } from 'socket.io-client'
import type { Http } from './http'

export interface RealtimeEvent<T = unknown> {
  id: string
  name: RealtimeEventName
  schemaVersion: number
  occurredAt: string
  cooperativeId: string
  payload: T
}

type Listener = (event: RealtimeEvent) => void

export class Realtime {
  private socket: Socket | null = null
  private readonly listeners = new Set<Listener>()
  private readonly seen: string[] = []
  private readonly followed = new Set<string>()

  constructor(
    private readonly http: Http,
    private readonly onReconnect?: () => void,
  ) {}

  async connect() {
    if (this.socket) return
    const token = await this.http.accessToken()
    const socket = io(this.http.baseUrl, {
      path: '/realtime',
      transports: ['websocket'],
      withCredentials: this.http.mode === 'web',
      auth: token ? { token } : {},
    })
    socket.on('event', (event: RealtimeEvent) => {
      if (this.seen.includes(event.id)) return
      this.seen.push(event.id)
      if (this.seen.length > 200) this.seen.shift()
      for (const listener of this.listeners) listener(event)
    })
    socket.on('ready', () => {
      for (const bookingId of this.followed) socket.emit('booking.follow', { bookingId })
    })
    socket.io.on('reconnect', () => this.onReconnect?.())
    this.socket = socket
  }

  follow(bookingId: string) {
    this.followed.add(bookingId)
    this.socket?.emit('booking.follow', { bookingId })
  }

  unfollow(bookingId: string) {
    this.followed.delete(bookingId)
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  disconnect() {
    this.socket?.disconnect()
    this.socket = null
  }
}
