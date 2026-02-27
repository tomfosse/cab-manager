import { Global, Module } from '@nestjs/common'
import { ENV } from '../config/config.module'
import type { Env } from '../config/env'
import { GeoplateformeRouting, OsrmRouting, ROUTING, StraightLineRouting } from './routing.provider'

@Global()
@Module({
  providers: [
    {
      provide: ROUTING,
      inject: [ENV],
      useFactory: (env: Env) => {
        if (env.ROUTING_PROVIDER === 'geoplateforme') {
          return new GeoplateformeRouting(env.GEOPLATEFORME_ROUTING_URL)
        }
        if (env.ROUTING_PROVIDER === 'osrm' && env.OSRM_URL) return new OsrmRouting(env.OSRM_URL)
        return new StraightLineRouting()
      },
    },
  ],
  exports: [ROUTING],
})
export class RoutingModule {}
