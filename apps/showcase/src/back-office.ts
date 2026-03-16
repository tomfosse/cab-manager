import type { Sandbox } from './demo'

const source = import.meta.env.VITE_ADMIN_URL ?? '/admin/'

export class BackOffice {
  private opened: Window | null = null
  private sandbox: Sandbox | null = null
  private readonly url = new URL(source, window.location.href)

  constructor() {
    window.addEventListener('message', (event) => this.receive(event))
  }

  share(sandbox: Sandbox) {
    this.sandbox = sandbox
    this.send()
  }

  open() {
    this.opened = window.open(this.url.href, 'cab-manager-admin')
    this.opened?.focus()
  }

  private receive(event: MessageEvent) {
    if (!this.opened || event.source !== this.opened || event.origin !== this.url.origin) return
    const message = event.data as { type?: string } | null
    if (message?.type === 'cab:ready') this.send()
  }

  private send() {
    const target = this.opened
    const sandbox = this.sandbox
    if (!target || target.closed || !sandbox) return
    target.postMessage(
      {
        type: 'cab:demo',
        demo: {
          slug: sandbox.slug,
          expiresAt: sandbox.expiresAt,
          session: sandbox.sessions.operator,
        },
      },
      this.url.origin,
    )
  }
}
