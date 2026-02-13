export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }

  get isNetwork() {
    return this.status === 0
  }
}

export const networkError = () =>
  new ApiError(0, 'network', 'Connexion impossible, vérifiez votre réseau et réessayez')
