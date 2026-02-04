import { pushTokenSchema, type PushTokenInput } from '@cab/schemas'
import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common'
import { CurrentAuth } from '../auth/decorators'
import type { AuthContext } from '../auth/sessions.service'
import { ZodPipe } from '../common/zod.pipe'
import { NotificationsService } from './notifications.service'

@Controller('users/me')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Post('push-tokens')
  @HttpCode(204)
  async register(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodPipe(pushTokenSchema)) body: PushTokenInput,
  ) {
    await this.notifications.registerToken(auth.userId, body.token, body.platform)
  }

  @Delete('push-tokens/:token')
  @HttpCode(204)
  async forget(@CurrentAuth() auth: AuthContext, @Param('token') token: string) {
    await this.notifications.forgetToken(auth.userId, token)
  }

  @Get('notifications')
  inbox(@CurrentAuth() auth: AuthContext) {
    return this.notifications.inbox(auth.userId)
  }
}
