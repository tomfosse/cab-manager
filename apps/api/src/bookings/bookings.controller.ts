import {
  cancelBookingSchema,
  createBookingSchema,
  pageQuerySchema,
  phoneBookingSchema,
  type CreateBookingInput,
  type PhoneBookingInput,
} from '@cab/schemas'
import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'
import type { z } from 'zod'
import { CurrentAuth, RequirePermission, Tenant, type TenantContext } from '../auth/decorators'
import type { AuthContext } from '../auth/sessions.service'
import { ZodPipe } from '../common/zod.pipe'
import { BookingsService } from './bookings.service'

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  @RequirePermission('bookings:create')
  create(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Req() request: FastifyRequest,
    @Body(new ZodPipe(createBookingSchema)) body: CreateBookingInput,
  ) {
    return this.bookings.create(
      tenant,
      auth.userId,
      body,
      request.headers['x-cab-client'] === 'web' ? 'WEB' : 'APP',
    )
  }

  @Post('phone')
  @RequirePermission('bookings:assign')
  createByPhone(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Body(new ZodPipe(phoneBookingSchema)) body: PhoneBookingInput,
  ) {
    return this.bookings.createByPhone(tenant, auth.userId, body)
  }

  @Get()
  @RequirePermission('bookings:read-own')
  list(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Query(new ZodPipe(pageQuerySchema)) query: z.infer<typeof pageQuerySchema>,
  ) {
    return this.bookings.listMine(tenant.cooperativeId, auth.userId, query.cursor, query.limit)
  }

  @Get(':id')
  @RequirePermission('bookings:read-own')
  get(@CurrentAuth() auth: AuthContext, @Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.bookings.get(tenant, auth.userId, id)
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @RequirePermission('bookings:read-own')
  cancel(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body(new ZodPipe(cancelBookingSchema)) body: z.infer<typeof cancelBookingSchema>,
  ) {
    return this.bookings.cancel(tenant, auth.userId, id, body.reason)
  }
}
