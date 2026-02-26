import { createApiClient, Realtime } from '@cab/api-client'
import { Platform } from 'react-native'
import { config } from '../config'
import { tokenStore } from './token-store'

export const tenant = {
  cooperativeId: null as string | null,
  onSignedOut: null as (() => void) | null,
}

export const api = createApiClient({
  baseUrl: config.apiUrl,
  mode: Platform.OS === 'web' ? 'web' : 'native',
  tokens: tokenStore,
  cooperativeId: () => tenant.cooperativeId,
  onSignedOut: () => tenant.onSignedOut?.(),
})

export const realtime = new Realtime(api.http)
