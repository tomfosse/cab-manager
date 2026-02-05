import { Module } from '@nestjs/common'
import { DispatchModule } from '../dispatch/dispatch.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { BookingsController } from './bookings.controller'
import { BookingsService } from './bookings.service'
import { EstimatesController } from './estimates.controller'
import { EstimatesService } from './estimates.service'

@Module({
  imports: [DispatchModule, NotificationsModule],
  controllers: [EstimatesController, BookingsController],
  providers: [EstimatesService, BookingsService],
  exports: [EstimatesService, BookingsService],
})
export class BookingsModule {}
