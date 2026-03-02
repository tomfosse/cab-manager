import type { StoredTokens, TokenStore } from '@cab/api-client'
import { storage } from './storage'

const TOKENS_KEY = 'cab.passenger.tokens'

export const tokenStore: TokenStore = {
  async read() {
    const raw = await storage.read(TOKENS_KEY)
    if (!raw) return null
    try {
      return JSON.parse(raw) as StoredTokens
    } catch {
      return null
    }
  },
  write: (tokens) => storage.write(TOKENS_KEY, JSON.stringify(tokens)),
  clear: () => storage.remove(TOKENS_KEY),
}
