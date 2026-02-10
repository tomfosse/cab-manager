import { Controller, Post, Req } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'
import { Public } from '../auth/decorators'
import { DemoService } from './demo.service'

@Controller('demo')
export class DemoController {
  constructor(private readonly demo: DemoService) {}

  @Post('sandboxes')
  @Public()
  create(@Req() request: FastifyRequest) {
    return this.demo.createSandbox(request.ip, request.headers['user-agent'])
  }
}
