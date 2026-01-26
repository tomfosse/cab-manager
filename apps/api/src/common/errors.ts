import { HttpException, HttpStatus } from '@nestjs/common'

export class AppError extends HttpException {
  constructor(
    readonly code: string,
    message: string,
    status: HttpStatus,
    readonly details?: unknown,
  ) {
    super({ code, message, details }, status)
  }
}

export const notFound = (what: string) =>
  new AppError('not_found', `${what} introuvable`, HttpStatus.NOT_FOUND)

export const forbidden = (message = 'Action non autorisée') =>
  new AppError('forbidden', message, HttpStatus.FORBIDDEN)

export const conflict = (code: string, message: string, details?: unknown) =>
  new AppError(code, message, HttpStatus.CONFLICT, details)

export const invalid = (code: string, message: string, details?: unknown) =>
  new AppError(code, message, HttpStatus.UNPROCESSABLE_ENTITY, details)

export const unauthorized = (message = 'Session absente ou expirée') =>
  new AppError('unauthorized', message, HttpStatus.UNAUTHORIZED)

export const tooMany = (message: string) =>
  new AppError('too_many_attempts', message, HttpStatus.TOO_MANY_REQUESTS)

export const isUniqueViolation = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error as { code?: string }).code === 'P2002'
