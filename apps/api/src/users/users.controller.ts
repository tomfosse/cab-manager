import { updateProfileSchema } from '@cab/schemas'
import { Body, Controller, Delete, Get, HttpCode, Patch } from '@nestjs/common'
import { AccountsService } from '../auth/accounts.service'
import { CurrentAuth } from '../auth/decorators'
import type { AuthContext } from '../auth/sessions.service'
import { ZodPipe } from '../common/zod.pipe'

@Controller('users/me')
export class UsersController {
  constructor(private readonly accounts: AccountsService) {}

  @Get()
  me(@CurrentAuth() auth: AuthContext) {
    return this.accounts.profile(auth.userId)
  }

  @Patch()
  update(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodPipe(updateProfileSchema)) body: { displayName?: string; locale?: 'fr' | 'en' },
  ) {
    return this.accounts.update(auth.userId, body)
  }

  @Get('export')
  export(@CurrentAuth() auth: AuthContext) {
    return this.accounts.exportData(auth.userId)
  }

  @Delete()
  @HttpCode(204)
  async erase(@CurrentAuth() auth: AuthContext) {
    await this.accounts.erase(auth.userId)
  }
}
