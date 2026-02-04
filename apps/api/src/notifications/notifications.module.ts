import { Module } from '@nestjs/common'
import { ENV } from '../config/config.module'
import type { Env } from '../config/env'
import { NotificationsController } from './notifications.controller'
import { NotificationsService } from './notifications.service'
import { ExpoPushSender, LogPushSender, PUSH_SENDER } from './push-sender'
import { SMS_SENDER, smsSenderFor } from './sms-sender'

@Module({
  controllers: [NotificationsController],
  providers: [
    {
      provide: PUSH_SENDER,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.PUSH_SENDER === 'expo'
          ? new ExpoPushSender(env.EXPO_ACCESS_TOKEN)
          : new LogPushSender(),
    },
    { provide: SMS_SENDER, inject: [ENV], useFactory: smsSenderFor },
    NotificationsService,
  ],
  exports: [NotificationsService, SMS_SENDER],
})
export class NotificationsModule {}
