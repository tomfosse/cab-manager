import { ApiError } from '@cab/api-client'

export function messageOf(error: unknown) {
  if (error instanceof ApiError) return error.message
  return 'Une erreur est survenue, réessayez dans un instant'
}

export function codeOf(error: unknown) {
  return error instanceof ApiError ? error.code : null
}
