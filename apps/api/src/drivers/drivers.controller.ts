import {
  availabilitySchema,
  earningsQuerySchema,
  locationUpdateSchema,
  type LocationUpdate,
} from '@cab/schemas'
import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common'
import type { z } from 'zod'
import { CurrentAuth, RequirePermission, Tenant, type TenantContext } from '../auth/decorators'
import type { AuthContext } from '../auth/sessions.service'
import { ZodPipe } from '../common/zod.pipe'
import { DriversService } from './drivers.service'

@Controller('drivers')
@RequirePermission('drivers:operate')
export class DriversController {
  constructor(private readonly drivers: DriversService) {}

  @Get('me')
  me(@CurrentAuth() auth: AuthContext, @Tenant() tenant: TenantContext) {
    return this.drivers.me(tenant.cooperativeId, auth.userId)
  }

  @Get('me/offer')
  offer(@CurrentAuth() auth: AuthContext, @Tenant() tenant: TenantContext) {
    return this.drivers.currentOffer(tenant.cooperativeId, auth.userId)
  }

  @Get('earnings')
  earnings(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Query(new ZodPipe(earningsQuerySchema)) query: z.infer<typeof earningsQuerySchema>,
  ) {
    return this.drivers.earnings(tenant.cooperativeId, auth.userId, query.days)
  }

  @Post('availability')
  @HttpCode(200)
  availability(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Body(new ZodPipe(availabilitySchema)) body: z.infer<typeof availabilitySchema>,
  ) {
    return this.drivers.setAvailability(tenant.cooperativeId, auth.userId, body.status)
  }

  @Post('location')
  @HttpCode(200)
  location(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Body(new ZodPipe(locationUpdateSchema)) body: LocationUpdate,
  ) {
    return this.drivers.updateLocation(tenant.cooperativeId, auth.userId, body)
  }
}
