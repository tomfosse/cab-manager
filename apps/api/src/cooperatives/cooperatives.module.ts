import { Module } from '@nestjs/common'
import { CooperativesController } from './cooperatives.controller'

@Module({
  controllers: [CooperativesController],
})
export class CooperativesModule {}
