import { ApiError, networkError } from './errors'

export interface StoredTokens {
  accessToken: string
  refreshToken: string
}

export interface TokenStore {
  read(): Promise<StoredTokens | null>
  write(tokens: StoredTokens): Promise<void>
  clear(): Promise<void>
}

export interface HttpOptions {
  baseUrl: string
  mode: 'web' | 'native'
  tokens?: TokenStore
  cooperativeId?: () => string | null
  onSignedOut?: () => void
  fetch?: typeof fetch
}

type Query = Record<string, string | number | boolean | undefined>

export interface RequestOptions {
  body?: unknown
  query?: Query
  raw?: boolean
}

export class Http {
  private refreshing: Promise<boolean> | null = null

  constructor(private readonly options: HttpOptions) {}

  get mode() {
    return this.options.mode
  }

  get baseUrl() {
    return this.options.baseUrl
  }

  async accessToken() {
    return (await this.options.tokens?.read())?.accessToken ?? null
  }

  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.send(method, path, options)
    if (response.status === 401 && !path.startsWith('/auth/') && (await this.refresh())) {
      return this.parse<T>(await this.send(method, path, options), options)
    }
    return this.parse<T>(response, options)
  }

  async storeSession(session: { accessToken?: string; refreshToken?: string }) {
    if (session.accessToken && session.refreshToken) {
      await this.options.tokens?.write({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      })
    }
  }

  async forgetSession() {
    await this.options.tokens?.clear()
  }

  private async send(method: string, path: string, { body, query }: RequestOptions) {
    const url = new URL(`${this.options.baseUrl.replace(/\/$/, '')}/api/v1${path}`)
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value))
    }
    const headers: Record<string, string> = { accept: 'application/json' }
    if (body !== undefined) headers['content-type'] = 'application/json'
    if (this.options.mode === 'web') headers['x-cab-client'] = 'web'
    const token = await this.accessToken()
    if (token) headers.authorization = `Bearer ${token}`
    const cooperativeId = this.options.cooperativeId?.()
    if (cooperativeId) headers['x-cooperative-id'] = cooperativeId

    const run = this.options.fetch ?? fetch
    try {
      return await run(url.toString(), {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: this.options.mode === 'web' ? 'include' : 'omit',
      })
    } catch {
      throw networkError()
    }
  }

  private async parse<T>(response: Response, options: RequestOptions): Promise<T> {
    if (response.status === 204) return undefined as T
    if (options.raw && response.ok) return (await response.text()) as T
    const payload = (await response.json().catch(() => null)) as {
      code?: string
      message?: string
      details?: unknown
    } | null
    if (!response.ok) {
      if (response.status === 401) this.options.onSignedOut?.()
      throw new ApiError(
        response.status,
        payload?.code ?? 'unknown',
        payload?.message ?? 'Une erreur est survenue, réessayez dans un instant',
        payload?.details,
      )
    }
    return payload as T
  }

  private refresh() {
    this.refreshing ??= this.renew().finally(() => {
      this.refreshing = null
    })
    return this.refreshing
  }

  private async renew() {
    const stored = await this.options.tokens?.read()
    if (this.options.mode === 'native' && !stored) return false
    const response = await this.send('POST', '/auth/refresh', {
      body: stored ? { refreshToken: stored.refreshToken } : {},
    })
    if (!response.ok) {
      await this.forgetSession()
      return false
    }
    const session = (await response.json()) as Partial<StoredTokens>
    if (session.accessToken) await this.storeSession(session)
    else await this.forgetSession()
    return true
  }
}
