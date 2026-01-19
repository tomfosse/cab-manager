import { Global, Module } from '@nestjs/common'
import { FleetService } from './fleet.service'

@Global()
@Module({
  providers: [FleetService],
  exports: [FleetService],
})
export class FleetModule {}
