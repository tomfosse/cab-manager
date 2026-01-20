import { estimateRequestSchema, type EstimateRequest } from '@cab/schemas'
import { Body, Controller, HttpCode, Post } from '@nestjs/common'
import { CurrentAuth, RequirePermission, Tenant, type TenantContext } from '../auth/decorators'
import type { AuthContext } from '../auth/sessions.service'
import { ZodPipe } from '../common/zod.pipe'
import { EstimatesService } from './estimates.service'

@Controller('rides')
export class EstimatesController {
  constructor(private readonly estimates: EstimatesService) {}

  @Post('estimate')
  @HttpCode(200)
  @RequirePermission('bookings:create')
  estimate(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Body(new ZodPipe(estimateRequestSchema)) body: EstimateRequest,
  ) {
    return this.estimates.estimate(tenant.cooperativeId, auth.userId, body)
  }
}
