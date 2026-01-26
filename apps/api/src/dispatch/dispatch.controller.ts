import { assignBookingSchema, type AssignBookingInput } from '@cab/schemas'
import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common'
import { CurrentAuth, RequirePermission, Tenant, type TenantContext } from '../auth/decorators'
import type { AuthContext } from '../auth/sessions.service'
import { ZodPipe } from '../common/zod.pipe'
import { DispatchService } from './dispatch.service'

@Controller()
export class DispatchController {
  constructor(private readonly dispatch: DispatchService) {}

  @Post('dispatch/offers/:id/accept')
  @HttpCode(200)
  @RequirePermission('drivers:operate')
  accept(@CurrentAuth() auth: AuthContext, @Param('id') id: string) {
    return this.dispatch.accept(id, auth.userId)
  }

  @Post('dispatch/offers/:id/decline')
  @HttpCode(204)
  @RequirePermission('drivers:operate')
  async decline(@CurrentAuth() auth: AuthContext, @Param('id') id: string) {
    await this.dispatch.decline(id, auth.userId)
  }

  @Post('admin/bookings/:id/assign')
  @HttpCode(204)
  @RequirePermission('bookings:assign')
  async assign(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body(new ZodPipe(assignBookingSchema)) body: AssignBookingInput,
  ) {
    await this.dispatch.assignManually(
      tenant.cooperativeId,
      id,
      body.driverId,
      auth.userId,
      body.reason,
    )
  }
}
