import { describe, expect, it, vi } from 'vitest'
import { createApiClient } from './client'
import { ApiError } from './errors'
import type { StoredTokens, TokenStore } from './http'

function memoryStore(
  initial: StoredTokens | null = null,
): TokenStore & { value: StoredTokens | null } {
  return {
    value: initial,
    async read() {
      return this.value
    },
    async write(tokens) {
      this.value = tokens
    },
    async clear() {
      this.value = null
    },
  }
}

const json = (status: number, body: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })

describe('api client', () => {
  it('sends the bearer token and cooperative on native', async () => {
    const fetch = vi.fn(async () => json(200, { id: 'b1' }))
    const api = createApiClient({
      baseUrl: 'https://cab.example.com/',
      mode: 'native',
      tokens: memoryStore({ accessToken: 'access', refreshToken: 'refresh' }),
      cooperativeId: () => 'coop',
      fetch,
    })
    await api.bookings.get('b1')
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://cab.example.com/api/v1/bookings/b1')
    expect(init.headers).toMatchObject({
      authorization: 'Bearer access',
      'x-cooperative-id': 'coop',
    })
    expect(init.credentials).toBe('omit')
  })

  it('refreshes once on 401 and replays the request', async () => {
    const store = memoryStore({ accessToken: 'old', refreshToken: 'refresh-1' })
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(401, { code: 'unauthorized', message: 'Session expirée' }))
      .mockResolvedValueOnce(json(200, { accessToken: 'new', refreshToken: 'refresh-2' }))
      .mockResolvedValueOnce(json(200, { user: { id: 'u1' }, memberships: [] }))
    const api = createApiClient({
      baseUrl: 'https://cab.example.com',
      mode: 'native',
      tokens: store,
      fetch,
    })

    const profile = await api.users.me()
    expect(profile.user.id).toBe('u1')
    expect(store.value).toEqual({ accessToken: 'new', refreshToken: 'refresh-2' })
    const replay = fetch.mock.calls[2] as unknown as [string, RequestInit]
    expect(replay[1].headers).toMatchObject({ authorization: 'Bearer new' })
  })

  it('signs out when the refresh is refused', async () => {
    const store = memoryStore({ accessToken: 'old', refreshToken: 'stale' })
    const onSignedOut = vi.fn()
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(401, { code: 'unauthorized', message: 'Session expirée' }))
      .mockResolvedValueOnce(json(401, { code: 'unauthorized', message: 'Session expirée' }))
    const api = createApiClient({
      baseUrl: 'https://cab.example.com',
      mode: 'native',
      tokens: store,
      onSignedOut,
      fetch,
    })
    await expect(api.users.me()).rejects.toMatchObject({ status: 401 })
    expect(store.value).toBeNull()
    expect(onSignedOut).toHaveBeenCalled()
  })

  it('drops stored tokens when a web refresh answers with cookies only', async () => {
    const store = memoryStore({ accessToken: 'old', refreshToken: 'refresh-1' })
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(401, { code: 'unauthorized', message: 'Session expirée' }))
      .mockResolvedValueOnce(json(200, { expiresAt: '' }))
      .mockResolvedValueOnce(json(200, { user: { id: 'u1' }, memberships: [] }))
    const api = createApiClient({
      baseUrl: 'https://cab.example.com',
      mode: 'web',
      tokens: store,
      fetch,
    })

    await api.users.me()
    expect(store.value).toBeNull()
    const replay = fetch.mock.calls[2] as unknown as [string, RequestInit]
    expect(replay[1].headers).not.toHaveProperty('authorization')
  })

  it('relies on cookies and the client header on the web', async () => {
    const fetch = vi.fn(async () => json(200, { challengeId: 'c1', expiresAt: '' }))
    const api = createApiClient({ baseUrl: 'https://cab.example.com', mode: 'web', fetch })
    await api.auth.requestOtp({ channel: 'email', destination: 'lea@example.com' })
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.credentials).toBe('include')
    expect(init.headers).toMatchObject({ 'x-cab-client': 'web' })
    expect(init.headers).not.toHaveProperty('authorization')
  })

  it('keeps demo tokens on the web and sends them as bearer', async () => {
    const store = memoryStore()
    const fetch = vi.fn(async () => json(200, { id: 'b1' }))
    const api = createApiClient({
      baseUrl: 'https://cab.example.com',
      mode: 'web',
      tokens: store,
      fetch,
    })
    await api.auth.adopt({ accessToken: 'demo-access', refreshToken: 'demo-refresh' })
    await api.bookings.get('b1')
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.headers).toMatchObject({
      authorization: 'Bearer demo-access',
      'x-cab-client': 'web',
    })
  })

  it('turns error bodies and network failures into api errors', async () => {
    const api = createApiClient({
      baseUrl: 'https://cab.example.com',
      mode: 'web',
      fetch: vi
        .fn()
        .mockResolvedValueOnce(
          json(422, {
            code: 'wrong_pin',
            message: 'Le code ne correspond pas',
            details: { attemptsLeft: 3 },
          }),
        )
        .mockRejectedValueOnce(new TypeError('Failed to fetch')),
    })
    const wrong = await api.rides.start('b1', '0000').catch((error: unknown) => error)
    expect(wrong).toBeInstanceOf(ApiError)
    expect(wrong).toMatchObject({ code: 'wrong_pin', details: { attemptsLeft: 3 } })
    const offline = await api.bookings.get('b1').catch((error: unknown) => error)
    expect((offline as ApiError).isNetwork).toBe(true)
  })
})
