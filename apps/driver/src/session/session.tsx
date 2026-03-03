import type { ApiClient, Cooperative, Profile, Realtime } from '@cab/api-client'
import { useQueryClient } from '@tanstack/react-query'
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { config } from '../config'
import { api, realtime, tenant } from './api'
import { isInShowcase, listenToShowcase } from './showcase'
import { storage } from './storage'
import { tokenStore } from './token-store'

const COOPERATIVE_KEY = 'cab.driver.cooperative'
const DEMO_KEY = 'cab.driver.demo-expires'

type Status = 'loading' | 'signed-out' | 'signed-in'

interface SessionValue {
  status: Status
  api: ApiClient
  realtime: Realtime
  cooperative: Cooperative | null
  profile: Profile | null
  demoExpiresAt: string | null
  requestCode: (email: string) => Promise<string>
  verifyCode: (challengeId: string, code: string, displayName?: string) => Promise<void>
  openDemo: () => Promise<void>
  signOut: () => Promise<void>
}

const SessionContext = createContext<SessionValue | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<Status>('loading')
  const [cooperative, setCooperative] = useState<Cooperative | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [demoExpiresAt, setDemoExpiresAt] = useState<string | null>(null)

  useEffect(() => {
    tenant.onSignedOut = () =>
      setStatus((current) => (current === 'loading' ? current : 'signed-out'))
    return () => {
      tenant.onSignedOut = null
    }
  }, [])

  const enter = useCallback(async (slug: string) => {
    const described = await api.cooperatives.describe(slug)
    tenant.cooperativeId = described.id
    const [me] = await Promise.all([api.users.me(), api.drivers.me()])
    await storage.write(COOPERATIVE_KEY, slug)
    setCooperative(described)
    setProfile(me)
    setStatus('signed-in')
    await realtime.connect()
  }, [])

  useEffect(() => {
    let cancelled = false
    async function restore() {
      if (isInShowcase()) return
      const [slug, expires] = await Promise.all([
        storage.read(COOPERATIVE_KEY),
        storage.read(DEMO_KEY),
      ])
      if (expires && new Date(expires).getTime() < Date.now()) {
        await Promise.all([tokenStore.clear(), storage.remove(DEMO_KEY)])
        if (!cancelled) setStatus('signed-out')
        return
      }
      setDemoExpiresAt(expires)
      try {
        await enter(slug ?? config.cooperative)
      } catch {
        tenant.cooperativeId = null
        if (!cancelled) setStatus('signed-out')
      }
    }
    void restore()
    return () => {
      cancelled = true
    }
  }, [enter])

  const requestCode = useCallback(async (email: string) => {
    const challenge = await api.auth.requestOtp({ channel: 'email', destination: email })
    return challenge.challengeId
  }, [])

  const verifyCode = useCallback(
    async (challengeId: string, code: string, displayName?: string) => {
      await api.auth.verify({ challengeId, code, displayName })
      try {
        await enter(config.cooperative)
      } catch (error) {
        tenant.cooperativeId = null
        await api.auth.logout()
        throw error
      }
    },
    [enter],
  )

  const openDemo = useCallback(async () => {
    const sandbox = await api.demo.open()
    if (!sandbox.sessions.driver) throw new Error('Sandbox without a driver account')
    await api.auth.adopt(sandbox.sessions.driver)
    await storage.write(DEMO_KEY, sandbox.expiresAt)
    setDemoExpiresAt(sandbox.expiresAt)
    await enter(sandbox.slug)
  }, [enter])

  useEffect(
    () =>
      listenToShowcase((demo) => {
        realtime.disconnect()
        queryClient.clear()
        void (async () => {
          const [slug, tokens] = await Promise.all([
            storage.read(COOPERATIVE_KEY),
            tokenStore.read(),
          ])
          await storage.write(DEMO_KEY, demo.expiresAt)
          setDemoExpiresAt(demo.expiresAt)
          if (slug === demo.slug && tokens) {
            try {
              await enter(demo.slug)
              return
            } catch {
              tenant.cooperativeId = null
            }
          }
          await api.auth.adopt(demo.session)
          await enter(demo.slug)
        })().catch(() => setStatus('signed-out'))
      }),
    [enter, queryClient],
  )

  const signOut = useCallback(async () => {
    realtime.disconnect()
    await api.auth.logout()
    await Promise.all([storage.remove(COOPERATIVE_KEY), storage.remove(DEMO_KEY)])
    tenant.cooperativeId = null
    queryClient.clear()
    setProfile(null)
    setCooperative(null)
    setDemoExpiresAt(null)
    setStatus('signed-out')
  }, [queryClient])

  const value = useMemo(
    () => ({
      status,
      api,
      realtime,
      cooperative,
      profile,
      demoExpiresAt,
      requestCode,
      verifyCode,
      openDemo,
      signOut,
    }),
    [status, cooperative, profile, demoExpiresAt, requestCode, verifyCode, openDemo, signOut],
  )

  return <SessionContext value={value}>{children}</SessionContext>
}

export function useSession() {
  const session = use(SessionContext)
  if (!session) throw new Error('useSession must be used inside SessionProvider')
  return session
}

export function useSignedIn() {
  const session = useSession()
  if (!session.cooperative || !session.profile) {
    throw new Error('useSignedIn needs a signed-in session')
  }
  return { ...session, cooperative: session.cooperative, profile: session.profile }
}
