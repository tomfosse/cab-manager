import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'

interface ErrorBody {
  code: string
  message: string
  details?: unknown
}

function bodyOf(exception: HttpException): ErrorBody {
  const response = exception.getResponse()
  if (typeof response === 'object' && response && 'code' in response) {
    return response as ErrorBody
  }
  const status = exception.getStatus()
  const message =
    typeof response === 'string'
      ? response
      : ((response as { message?: string }).message ?? exception.message)
  return { code: status === HttpStatus.NOT_FOUND ? 'not_found' : 'http_error', message }
}

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors')

  catch(exception: unknown, host: ArgumentsHost) {
    if (host.getType() !== 'http') throw exception
    const http = host.switchToHttp()
    const request = http.getRequest<FastifyRequest>()
    const reply = http.getResponse<FastifyReply>()
    const correlationId = String(request.id)

    if (exception instanceof HttpException) {
      reply.status(exception.getStatus()).send({ ...bodyOf(exception), correlationId })
      return
    }

    this.logger.error({ err: exception, correlationId }, 'Unhandled error')
    reply.status(HttpStatus.INTERNAL_SERVER_ERROR).send({
      code: 'internal_error',
      message: 'Une erreur inattendue est survenue',
      correlationId,
    })
  }
}
