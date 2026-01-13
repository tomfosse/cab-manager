import { HttpStatus, type PipeTransform } from '@nestjs/common'
import type { ZodType } from 'zod'
import { AppError } from './errors'

export class ZodPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value)
    if (result.success) return result.data
    throw new AppError(
      'validation_failed',
      'Certaines informations sont invalides',
      HttpStatus.BAD_REQUEST,
      result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    )
  }
}
