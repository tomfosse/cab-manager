import { Global, Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { ENV } from '../config/config.module'
import type { Env } from '../config/env'
import { UsersController } from '../users/users.controller'
import { AccountsService } from './accounts.service'
import { AuthController } from './auth.controller'
import { AuthGuard } from './auth.guard'
import { OTP_SENDER, otpSenderFor } from './otp-sender'
import { OtpService } from './otp.service'
import { SessionsService } from './sessions.service'

@Global()
@Module({
  controllers: [AuthController, UsersController],
  providers: [
    OtpService,
    SessionsService,
    AccountsService,
    { provide: OTP_SENDER, inject: [ENV], useFactory: (env: Env) => otpSenderFor(env) },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [SessionsService, AccountsService, OTP_SENDER],
})
export class AuthModule {}
