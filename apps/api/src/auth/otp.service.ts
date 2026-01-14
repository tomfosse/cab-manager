import type { RequestOtpInput, VerifyOtpInput } from '@cab/schemas'
import { Inject, Injectable } from '@nestjs/common'
import { Clock } from '../common/clock'
import { invalid, tooMany } from '../common/errors'
import { ENV } from '../config/config.module'
import type { Env } from '../config/env'
import { PrismaService } from '../database/prisma.service'
import { OTP_SENDER, type OtpSender } from './otp-sender'
import { hashSecret, numericCode, sameHash } from './tokens'

const CODE_TTL_MS = 10 * 60_000
const MAX_ATTEMPTS = 5
const MAX_REQUESTS_PER_WINDOW = 3
const REQUEST_WINDOW_MS = 10 * 60_000

@Injectable()
export class OtpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    @Inject(ENV) private readonly env: Env,
    @Inject(OTP_SENDER) private readonly sender: OtpSender,
  ) {}

  async request(input: RequestOtpInput, locale = 'fr') {
    const now = this.clock.now()
    const recent = await this.prisma.client.otpChallenge.count({
      where: {
        destination: input.destination,
        createdAt: { gt: new Date(now.getTime() - REQUEST_WINDOW_MS) },
      },
    })
    if (recent >= MAX_REQUESTS_PER_WINDOW) {
      throw tooMany('Trop de codes demandés. Réessayez dans quelques minutes.')
    }

    const code = numericCode(6)
    const channel = input.channel === 'email' ? 'EMAIL' : 'SMS'
    const challenge = await this.prisma.client.otpChallenge.create({
      data: {
        channel,
        destination: input.destination,
        codeHash: hashSecret(code, this.env.SESSION_SECRET),
        expiresAt: new Date(now.getTime() + CODE_TTL_MS),
      },
    })
    await this.sender.send({ channel, destination: input.destination, code, locale })
    return { challengeId: challenge.id, expiresAt: challenge.expiresAt.toISOString() }
  }

  async verify(input: Pick<VerifyOtpInput, 'challengeId' | 'code'>) {
    const challenge = await this.prisma.client.otpChallenge.findUnique({
      where: { id: input.challengeId },
    })
    const now = this.clock.now()
    if (!challenge || challenge.consumedAt || challenge.expiresAt < now) {
      throw invalid('otp_expired', 'Ce code a expiré. Demandez-en un nouveau.')
    }
    if (challenge.attempts >= MAX_ATTEMPTS) {
      throw tooMany('Trop de tentatives. Demandez un nouveau code.')
    }

    const matches = sameHash(challenge.codeHash, hashSecret(input.code, this.env.SESSION_SECRET))
    const updated = await this.prisma.client.otpChallenge.updateMany({
      where: { id: challenge.id, consumedAt: null, attempts: challenge.attempts },
      data: matches ? { consumedAt: now } : { attempts: { increment: 1 } },
    })
    if (updated.count === 0) throw invalid('otp_expired', 'Ce code vient d’être utilisé.')
    if (!matches) {
      const left = MAX_ATTEMPTS - challenge.attempts - 1
      throw invalid(
        'otp_invalid',
        `Code incorrect. ${left} essai${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''}.`,
      )
    }
    return { channel: challenge.channel, destination: challenge.destination }
  }
}
