import { Module } from '@nestjs/common'
import { BookingsModule } from '../bookings/bookings.module'
import { DispatchModule } from '../dispatch/dispatch.module'
import { RidesController } from './rides.controller'
import { RidesService } from './rides.service'

@Module({
  imports: [BookingsModule, DispatchModule],
  controllers: [RidesController],
  providers: [RidesService],
  exports: [RidesService],
})
export class RidesModule {}
