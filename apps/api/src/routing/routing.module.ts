import { Global, Module } from '@nestjs/common'
import { ENV } from '../config/config.module'
import type { Env } from '../config/env'
import { OsrmRouting, ROUTING, StraightLineRouting } from './routing.provider'

@Global()
@Module({
  providers: [
    {
      provide: ROUTING,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.ROUTING_PROVIDER === 'osrm' && env.OSRM_URL
          ? new OsrmRouting(env.OSRM_URL)
          : new StraightLineRouting(),
    },
  ],
  exports: [ROUTING],
})
export class RoutingModule {}
