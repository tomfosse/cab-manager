import { Module } from '@nestjs/common'
import { APP_FILTER } from '@nestjs/core'
import { LoggerModule } from 'nestjs-pino'
import { AdminModule } from './admin/admin.module'
import { AuthModule } from './auth/auth.module'
import { BookingsModule } from './bookings/bookings.module'
import { CommonModule } from './common/common.module'
import { ErrorFilter } from './common/error.filter'
import { ConfigModule } from './config/config.module'
import { CooperativesModule } from './cooperatives/cooperatives.module'
import { DatabaseModule } from './database/database.module'
import { DemoModule } from './demo/demo.module'
import { DriversModule } from './drivers/drivers.module'
import { EventsModule } from './events/events.module'
import { FleetModule } from './fleet/fleet.module'
import { HealthController } from './health/health.controller'
import { JobsModule } from './jobs/jobs.module'
import { NotificationsModule } from './notifications/notifications.module'
import { PaymentsModule } from './payments/payments.module'
import { PricingModule } from './pricing/pricing.module'
import { RealtimeModule } from './realtime/realtime.module'
import { RidesModule } from './rides/rides.module'
import { RoutingModule } from './routing/routing.module'
import { SupportModule } from './support/support.module'

@Module({
  imports: [
    ConfigModule,
    CommonModule,
    DatabaseModule,
    AuthModule,
    EventsModule,
    JobsModule,
    RealtimeModule,
    RoutingModule,
    PricingModule,
    FleetModule,
    PaymentsModule,
    CooperativesModule,
    BookingsModule,
    DriversModule,
    RidesModule,
    NotificationsModule,
    SupportModule,
    AdminModule,
    DemoModule,
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.NODE_ENV === 'test' ? 'silent' : 'info',
        transport: process.env.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
        redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
        customProps: (request) => ({ correlationId: request.id }),
      },
    }),
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_FILTER, useClass: ErrorFilter }],
})
export class AppModule {}
