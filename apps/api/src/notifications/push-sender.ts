export const PUSH_SENDER = Symbol('PUSH_SENDER')

export interface PushMessage {
  to: string
  title: string
  body: string
  data: Record<string, string>
}

export interface PushResult {
  token: string
  ok: boolean
  reference: string | null
  error: string | null
  invalidToken: boolean
}

export interface PushSender {
  readonly name: string
  send(messages: PushMessage[]): Promise<PushResult[]>
}

export class LogPushSender implements PushSender {
  readonly name = 'log'
  readonly sent: PushMessage[] = []

  async send(messages: PushMessage[]) {
    this.sent.push(...messages)
    return messages.map((message) => ({
      token: message.to,
      ok: true,
      reference: null,
      error: null,
      invalidToken: false,
    }))
  }
}

interface ExpoTicket {
  status: 'ok' | 'error'
  id?: string
  message?: string
  details?: { error?: string }
}

export class ExpoPushSender implements PushSender {
  readonly name = 'expo'

  constructor(private readonly accessToken: string | undefined) {}

  async send(messages: PushMessage[]) {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        ...(this.accessToken ? { authorization: `Bearer ${this.accessToken}` } : {}),
      },
      body: JSON.stringify(messages.map((message) => ({ ...message, sound: 'default' }))),
      signal: AbortSignal.timeout(8_000),
    })
    if (!response.ok) {
      const error = `Expo push answered ${response.status}`
      return messages.map((message) => ({
        token: message.to,
        ok: false,
        reference: null,
        error,
        invalidToken: false,
      }))
    }
    const { data } = (await response.json()) as { data: ExpoTicket[] }
    return messages.map((message, index) => {
      const ticket = data[index]
      return {
        token: message.to,
        ok: ticket?.status === 'ok',
        reference: ticket?.id ?? null,
        error: ticket?.status === 'ok' ? null : (ticket?.message ?? 'Unknown error'),
        invalidToken: ticket?.details?.error === 'DeviceNotRegistered',
      }
    })
  }
}
