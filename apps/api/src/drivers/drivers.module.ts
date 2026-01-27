import { Module } from '@nestjs/common'
import { BookingsModule } from '../bookings/bookings.module'
import { DispatchModule } from '../dispatch/dispatch.module'
import { DriversController } from './drivers.controller'
import { DriversService } from './drivers.service'

@Module({
  imports: [BookingsModule, DispatchModule],
  controllers: [DriversController],
  providers: [DriversService],
  exports: [DriversService],
})
export class DriversModule {}
