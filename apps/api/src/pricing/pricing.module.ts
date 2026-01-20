import { Global, Module } from '@nestjs/common'
import { TariffsService } from './tariffs.service'

@Global()
@Module({
  providers: [TariffsService],
  exports: [TariffsService],
})
export class PricingModule {}
