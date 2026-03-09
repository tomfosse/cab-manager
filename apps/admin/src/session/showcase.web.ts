import { config } from '../config'
import type { ShowcaseDemo } from './showcase-types'

function hostWindow(): Window | null {
  if (typeof window === 'undefined') return null
  const opener = window.opener as Window | null
  if (opener && opener !== window && !opener.closed) return opener
  return window.parent !== window ? window.parent : null
}

const host = hostWindow()

export function isInShowcase() {
  return host !== null
}

export function listenToShowcase(onDemo: (demo: ShowcaseDemo) => void) {
  if (!host) return () => undefined
  const trusted = config.showcaseOrigin ?? window.location.origin
  const receive = (event: MessageEvent) => {
    if (event.origin !== trusted || event.source !== host) return
    const message = event.data as { type?: string; demo?: ShowcaseDemo } | null
    if (message?.type === 'cab:demo' && message.demo) onDemo(message.demo)
  }
  window.addEventListener('message', receive)
  host.postMessage({ type: 'cab:ready', app: 'admin' }, trusted)
  return () => window.removeEventListener('message', receive)
}
