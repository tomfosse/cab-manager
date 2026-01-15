import { Controller, Get } from '@nestjs/common'
import { Public } from '../auth/decorators'
import { PrismaService } from '../database/prisma.service'

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check() {
    await this.prisma.client.$queryRaw`select 1`
    return { status: 'ok' }
  }
}
