import { pageQuerySchema } from '@cab/schemas'
import { RIDE_STATUSES } from '@cab/types'
import { Body, Controller, Get, Header, HttpCode, Param, Post, Query } from '@nestjs/common'
import { z } from 'zod'
import { CurrentAuth, RequirePermission, Tenant, type TenantContext } from '../auth/decorators'
import type { AuthContext } from '../auth/sessions.service'
import { ZodPipe } from '../common/zod.pipe'
import { AdminService } from './admin.service'

const periodSchema = z.object({ days: z.coerce.number().int().min(1).max(366).default(7) })
const bookingsQuerySchema = pageQuerySchema.extend({ status: z.enum(RIDE_STATUSES).optional() })
const suspendSchema = z.object({ reason: z.string().trim().min(3).max(280) })
const auditQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(200).default(50) })

@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('analytics')
  @RequirePermission('analytics:read')
  analytics(
    @Tenant() tenant: TenantContext,
    @Query(new ZodPipe(periodSchema)) query: z.infer<typeof periodSchema>,
  ) {
    return this.admin.analytics(tenant.cooperativeId, query.days)
  }

  @Get('bookings')
  @RequirePermission('bookings:read-all')
  bookings(
    @Tenant() tenant: TenantContext,
    @Query(new ZodPipe(bookingsQuerySchema)) query: z.infer<typeof bookingsQuerySchema>,
  ) {
    return this.admin.bookings(tenant.cooperativeId, query.status, query.cursor, query.limit)
  }

  @Get('drivers')
  @RequirePermission('bookings:read-all')
  drivers(@Tenant() tenant: TenantContext) {
    return this.admin.drivers(tenant.cooperativeId)
  }

  @Post('drivers/:id/approve')
  @HttpCode(200)
  @RequirePermission('drivers:review')
  approve(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Param('id') id: string,
  ) {
    return this.admin.approve(tenant.cooperativeId, auth.userId, id)
  }

  @Post('drivers/:id/suspend')
  @HttpCode(200)
  @RequirePermission('drivers:review')
  suspend(
    @CurrentAuth() auth: AuthContext,
    @Tenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body(new ZodPipe(suspendSchema)) body: z.infer<typeof suspendSchema>,
  ) {
    return this.admin.suspend(tenant.cooperativeId, auth.userId, id, body.reason)
  }

  @Get('audit')
  @RequirePermission('settings:manage')
  audit(
    @Tenant() tenant: TenantContext,
    @Query(new ZodPipe(auditQuerySchema)) query: z.infer<typeof auditQuerySchema>,
  ) {
    return this.admin.audit(tenant.cooperativeId, query.limit)
  }

  @Get('finance/ledger.csv')
  @Header('content-type', 'text/csv; charset=utf-8')
  @Header('content-disposition', 'attachment; filename="journal.csv"')
  @RequirePermission('finance:read')
  ledger(
    @Tenant() tenant: TenantContext,
    @Query(new ZodPipe(periodSchema)) query: z.infer<typeof periodSchema>,
  ) {
    return this.admin.ledgerCsv(tenant.cooperativeId, query.days)
  }
}
