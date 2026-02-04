import type { Env } from '../config/env'

export const SMS_SENDER = Symbol('SMS_SENDER')

export interface SmsSender {
  readonly name: string
  send(to: string, body: string): Promise<string | null>
}

export class LogSmsSender implements SmsSender {
  readonly name = 'log'
  readonly sent: { to: string; body: string }[] = []

  async send(to: string, body: string) {
    this.sent.push({ to, body })
    return null
  }
}

export class TwilioSmsSender implements SmsSender {
  readonly name = 'twilio'

  constructor(
    private readonly accountSid: string,
    private readonly authToken: string,
    private readonly from: string,
  ) {}

  async send(to: string, body: string) {
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          authorization: `Basic ${Buffer.from(`${this.accountSid}:${this.authToken}`).toString('base64')}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ To: to, From: this.from, Body: body }),
        signal: AbortSignal.timeout(8_000),
      },
    )
    if (!response.ok) throw new Error(`Twilio answered ${response.status}`)
    const message = (await response.json()) as { sid?: string }
    return message.sid ?? null
  }
}

export function smsSenderFor(env: Env): SmsSender {
  if (
    env.SMS_SENDER === 'twilio' &&
    env.TWILIO_ACCOUNT_SID &&
    env.TWILIO_AUTH_TOKEN &&
    env.TWILIO_FROM
  ) {
    return new TwilioSmsSender(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN, env.TWILIO_FROM)
  }
  return new LogSmsSender()
}
