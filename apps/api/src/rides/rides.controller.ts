import {
  completeRideSchema,
  rideIncidentSchema,
  startRideSchema,
  startWithoutPinSchema,
} from '@cab/schemas'
import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common'
import type { z } from 'zod'
import { CurrentAuth, RequirePermission, Tenant, type TenantContext } from '../auth/decorators'
import type { AuthContext } from '../auth/sessions.service'
import { ZodPipe } from '../common/zod.pipe'
import { RidesService } from './rides.service'

@Controller()
export class RidesController {
  constructor(private readonly rides: RidesService) {}

  @Post('rides/:bookingId/arrive')
  @HttpCode(200)
  @RequirePermission('drivers:operate')
  arrive(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Param('bookingId') bookingId: string,
  ) {
    return this.rides.arrive(tenant.cooperativeId, auth.userId, bookingId)
  }

  @Post('rides/:bookingId/start')
  @HttpCode(200)
  @RequirePermission('drivers:operate')
  start(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Param('bookingId') bookingId: string,
    @Body(new ZodPipe(startRideSchema)) body: z.infer<typeof startRideSchema>,
  ) {
    return this.rides.start(tenant.cooperativeId, auth.userId, bookingId, body.pin)
  }

  @Post('rides/:bookingId/complete')
  @HttpCode(200)
  @RequirePermission('drivers:operate')
  complete(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Param('bookingId') bookingId: string,
    @Body(new ZodPipe(completeRideSchema)) body: z.infer<typeof completeRideSchema>,
  ) {
    return this.rides.complete(
      tenant.cooperativeId,
      auth.userId,
      bookingId,
      body.finalFareCents,
      body.meterReference,
    )
  }

  @Post('rides/:bookingId/incident')
  @HttpCode(200)
  @RequirePermission('drivers:operate')
  incident(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Param('bookingId') bookingId: string,
    @Body(new ZodPipe(rideIncidentSchema)) body: z.infer<typeof rideIncidentSchema>,
  ) {
    return this.rides.report(tenant.cooperativeId, auth.userId, bookingId, body.kind, body.note)
  }

  @Post('admin/rides/:bookingId/start')
  @HttpCode(200)
  @RequirePermission('bookings:assign')
  startWithoutPin(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Param('bookingId') bookingId: string,
    @Body(new ZodPipe(startWithoutPinSchema)) body: z.infer<typeof startWithoutPinSchema>,
  ) {
    return this.rides.startWithoutPin(tenant.cooperativeId, auth.userId, bookingId, body.reason)
  }
}
