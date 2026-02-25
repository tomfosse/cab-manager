import { Module } from '@nestjs/common'
import { BookingsModule } from '../bookings/bookings.module'
import { DispatchModule } from '../dispatch/dispatch.module'
import { DriversModule } from '../drivers/drivers.module'
import { RidesModule } from '../rides/rides.module'
import { DemoController } from './demo.controller'
import { DemoService } from './demo.service'
import { DemoSimulator } from './demo.simulator'

@Module({
  imports: [BookingsModule, DispatchModule, DriversModule, RidesModule],
  controllers: [DemoController],
  providers: [DemoService, DemoSimulator],
})
export class DemoModule {}
