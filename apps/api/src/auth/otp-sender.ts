import { Logger } from '@nestjs/common'
import type { Env } from '../config/env'

export interface OtpMessage {
  channel: 'EMAIL' | 'SMS'
  destination: string
  code: string
  locale: string
}

export interface OtpSender {
  send(message: OtpMessage): Promise<void>
}

export const OTP_SENDER = Symbol('OTP_SENDER')

const text = (code: string, locale: string) =>
  locale === 'en'
    ? `Your Cab Manager code is ${code}. It expires in 10 minutes.`
    : `Votre code Cab Manager est ${code}. Il expire dans 10 minutes.`

export class LogOtpSender implements OtpSender {
  private readonly logger = new Logger('OtpSender')
  readonly sent: OtpMessage[] = []

  async send(message: OtpMessage) {
    this.sent.push(message)
    this.logger.log(`Code for ${message.destination}: ${message.code}`)
  }
}

export class BrevoOtpSender implements OtpSender {
  constructor(
    private readonly apiKey: string,
    private readonly sender: string,
  ) {}

  async send({ channel, destination, code, locale }: OtpMessage) {
    if (channel !== 'EMAIL') throw new Error('Brevo is wired for e-mail codes only')
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': this.apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({
        sender: { email: this.sender, name: 'Cab Manager' },
        to: [{ email: destination }],
        subject: locale === 'en' ? 'Your sign-in code' : 'Votre code de connexion',
        textContent: text(code, locale),
      }),
    })
    if (!response.ok) throw new Error(`Brevo answered ${response.status}`)
  }
}

export class TwilioOtpSender implements OtpSender {
  constructor(
    private readonly accountSid: string,
    private readonly authToken: string,
    private readonly from: string,
  ) {}

  async send({ channel, destination, code, locale }: OtpMessage) {
    if (channel !== 'SMS') throw new Error('Twilio is wired for text messages only')
    const body = new URLSearchParams({ To: destination, From: this.from, Body: text(code, locale) })
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          authorization: `Basic ${Buffer.from(`${this.accountSid}:${this.authToken}`).toString('base64')}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body,
      },
    )
    if (!response.ok) throw new Error(`Twilio answered ${response.status}`)
  }
}

export function otpSenderFor(env: Env): OtpSender {
  if (env.OTP_SENDER === 'brevo' && env.BREVO_API_KEY && env.BREVO_SENDER_EMAIL) {
    return new BrevoOtpSender(env.BREVO_API_KEY, env.BREVO_SENDER_EMAIL)
  }
  if (
    env.OTP_SENDER === 'twilio' &&
    env.TWILIO_ACCOUNT_SID &&
    env.TWILIO_AUTH_TOKEN &&
    env.TWILIO_FROM
  ) {
    return new TwilioOtpSender(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN, env.TWILIO_FROM)
  }
  return new LogOtpSender()
}
