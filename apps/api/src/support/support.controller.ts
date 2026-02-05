import {
  createTicketSchema,
  TICKET_STATUSES,
  updateTicketSchema,
  type CreateTicketInput,
} from '@cab/schemas'
import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { z } from 'zod'
import { CurrentAuth, RequirePermission, Tenant, type TenantContext } from '../auth/decorators'
import type { AuthContext } from '../auth/sessions.service'
import { ZodPipe } from '../common/zod.pipe'
import { SupportService } from './support.service'

const queueQuerySchema = z.object({ status: z.enum(TICKET_STATUSES).optional() })

@Controller()
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Post('support/tickets')
  @RequirePermission('bookings:read-own')
  open(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Body(new ZodPipe(createTicketSchema)) body: CreateTicketInput,
  ) {
    return this.support.open(tenant.cooperativeId, auth.userId, body)
  }

  @Get('support/tickets')
  @RequirePermission('bookings:read-own')
  mine(@CurrentAuth() auth: AuthContext, @Tenant() tenant: TenantContext) {
    return this.support.mine(tenant.cooperativeId, auth.userId)
  }

  @Get('admin/support/tickets')
  @RequirePermission('support:handle')
  queue(
    @Tenant() tenant: TenantContext,
    @Query(new ZodPipe(queueQuerySchema)) query: z.infer<typeof queueQuerySchema>,
  ) {
    return this.support.queue(tenant.cooperativeId, query.status)
  }

  @Patch('admin/support/tickets/:id')
  @RequirePermission('support:handle')
  update(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body(new ZodPipe(updateTicketSchema)) body: z.infer<typeof updateTicketSchema>,
  ) {
    return this.support.update(tenant.cooperativeId, auth.userId, id, body.status)
  }
}
