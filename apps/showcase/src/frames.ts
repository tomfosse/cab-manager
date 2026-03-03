import type { Sandbox } from './demo'

export type App = 'client' | 'cab'

const sources: Record<App, string> = {
  client: import.meta.env.VITE_CLIENT_URL ?? '/client/',
  cab: import.meta.env.VITE_CAB_URL ?? '/cab/',
}

const roles = { client: 'passenger', cab: 'driver' } as const

export class Frames {
  private sandbox: Sandbox | null = null
  private readonly ready = new Set<App>()
  private readonly frames: Record<App, HTMLIFrameElement>

  constructor(root: ParentNode) {
    const frameOf = (app: App) => {
      const frame = root.querySelector<HTMLIFrameElement>(`[data-app="${app}"] iframe`)
      if (!frame) throw new Error(`Missing ${app} frame`)
      return frame
    }
    this.frames = { client: frameOf('client'), cab: frameOf('cab') }
    window.addEventListener('message', (event) => this.receive(event))
    for (const app of ['client', 'cab'] as const) {
      this.frames[app].src = new URL(sources[app], window.location.href).href
    }
  }

  share(sandbox: Sandbox) {
    this.sandbox = sandbox
    for (const app of this.ready) this.send(app)
  }

  private appOf(event: MessageEvent): App | null {
    for (const app of ['client', 'cab'] as const) {
      if (event.source === this.frames[app].contentWindow) return app
    }
    return null
  }

  private originOf(app: App) {
    return new URL(this.frames[app].src).origin
  }

  private receive(event: MessageEvent) {
    const app = this.appOf(event)
    if (!app || event.origin !== this.originOf(app)) return
    const message = event.data as { type?: string } | null
    if (message?.type !== 'cab:ready') return
    this.ready.add(app)
    this.send(app)
  }

  private send(app: App) {
    const sandbox = this.sandbox
    const target = this.frames[app].contentWindow
    if (!sandbox || !target) return
    target.postMessage(
      {
        type: 'cab:demo',
        demo: {
          slug: sandbox.slug,
          expiresAt: sandbox.expiresAt,
          session: sandbox.sessions[roles[app]],
        },
      },
      this.originOf(app),
    )
  }
}
