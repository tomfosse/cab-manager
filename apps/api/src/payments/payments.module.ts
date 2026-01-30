import { Global, Module } from '@nestjs/common'
import { ENV } from '../config/config.module'
import type { Env } from '../config/env'
import {
  PAYMENT_PROVIDER,
  SimulatedPaymentProvider,
  StripePaymentProvider,
} from './payment-provider'
import { PaymentsController } from './payments.controller'
import { PaymentsService } from './payments.service'

@Global()
@Module({
  controllers: [PaymentsController],
  providers: [
    {
      provide: PAYMENT_PROVIDER,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.PAYMENT_PROVIDER === 'stripe' && env.STRIPE_SECRET_KEY
          ? new StripePaymentProvider(env.STRIPE_SECRET_KEY, env.STRIPE_WEBHOOK_SECRET)
          : new SimulatedPaymentProvider(),
    },
    PaymentsService,
  ],
  exports: [PaymentsService, PAYMENT_PROVIDER],
})
export class PaymentsModule {}
