import { preparePaymentSchema, type PreparePaymentInput } from '@cab/schemas'
import { Body, Controller, HttpCode, Post, Req, type RawBodyRequest } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'
import {
  CurrentAuth,
  Public,
  RequirePermission,
  Tenant,
  type TenantContext,
} from '../auth/decorators'
import type { AuthContext } from '../auth/sessions.service'
import { invalid } from '../common/errors'
import { ZodPipe } from '../common/zod.pipe'
import { PaymentsService } from './payments.service'

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('intent')
  @RequirePermission('bookings:create')
  prepare(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Body(new ZodPipe(preparePaymentSchema)) body: PreparePaymentInput,
  ) {
    return this.payments.prepare(tenant.cooperativeId, auth.userId, body.bookingId)
  }

  @Post('webhook')
  @Public()
  @HttpCode(200)
  webhook(@Req() request: RawBodyRequest<FastifyRequest>) {
    if (!request.rawBody) throw invalid('missing_body', 'Corps de requête absent')
    const signature = request.headers['stripe-signature']
    return this.payments.handleWebhook(
      request.rawBody,
      typeof signature === 'string' ? signature : undefined,
    )
  }
}
