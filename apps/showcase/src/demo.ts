export interface Session {
  accessToken: string
  refreshToken: string
}

export interface Sandbox {
  slug: string
  expiresAt: string
  sessions: { passenger: Session; driver: Session; operator: Session }
}

const STORED_KEY = 'cab.showcase.sandbox'
const apiUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export class DemoUnavailable extends Error {}

function stored(): Sandbox | null {
  try {
    const raw = window.sessionStorage.getItem(STORED_KEY)
    if (!raw) return null
    const sandbox = JSON.parse(raw) as Sandbox
    const left = new Date(sandbox.expiresAt).getTime() - Date.now()
    return left > 60_000 ? sandbox : null
  } catch {
    return null
  }
}

function remember(sandbox: Sandbox) {
  try {
    window.sessionStorage.setItem(STORED_KEY, JSON.stringify(sandbox))
  } catch {
    return
  }
}

export async function openSandbox(): Promise<Sandbox> {
  let response: Response
  try {
    response = await fetch(`${apiUrl}/api/v1/demo/sandboxes`, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    })
  } catch {
    throw new DemoUnavailable('Le serveur de démo ne répond pas, réessayez dans un instant')
  }
  if (response.status === 429) {
    throw new DemoUnavailable(
      'Trop de démos ouvertes depuis cette connexion, réessayez dans une heure',
    )
  }
  if (!response.ok) {
    throw new DemoUnavailable('La démo n’a pas pu démarrer, réessayez dans un instant')
  }
  const sandbox = (await response.json()) as Sandbox
  remember(sandbox)
  return sandbox
}

export async function currentSandbox() {
  return stored() ?? openSandbox()
}
