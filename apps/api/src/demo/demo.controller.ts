import { Controller, Get, Param, Post, Req } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'
import {
  CurrentAuth,
  Public,
  RequirePermission,
  Tenant,
  type TenantContext,
} from '../auth/decorators'
import type { AuthContext } from '../auth/sessions.service'
import { DemoService } from './demo.service'

@Controller('demo')
export class DemoController {
  constructor(private readonly demo: DemoService) {}

  @Post('sandboxes')
  @Public()
  create(@Req() request: FastifyRequest) {
    return this.demo.createSandbox(request.ip, request.headers['user-agent'])
  }

  @Post('rides')
  @RequirePermission('drivers:operate')
  testRide(@CurrentAuth() auth: AuthContext, @Tenant() tenant: TenantContext) {
    return this.demo.testRide(tenant, auth.userId)
  }

  @Get('rides/:bookingId/code')
  @RequirePermission('drivers:operate')
  testRideCode(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Param('bookingId') bookingId: string,
  ) {
    return this.demo.testRideCode(tenant, auth.userId, bookingId)
  }
}
