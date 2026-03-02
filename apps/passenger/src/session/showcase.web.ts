import { config } from '../config'
import type { ShowcaseDemo } from './showcase-types'

const embedded = typeof window !== 'undefined' && window.parent !== window

export function isInShowcase() {
  return embedded
}

export function listenToShowcase(onDemo: (demo: ShowcaseDemo) => void) {
  if (!embedded) return () => undefined
  const trusted = config.showcaseOrigin ?? window.location.origin
  const receive = (event: MessageEvent) => {
    if (event.origin !== trusted || event.source !== window.parent) return
    const message = event.data as { type?: string; demo?: ShowcaseDemo } | null
    if (message?.type === 'cab:demo' && message.demo) onDemo(message.demo)
  }
  window.addEventListener('message', receive)
  window.parent.postMessage({ type: 'cab:ready', app: 'passenger' }, trusted)
  return () => window.removeEventListener('message', receive)
}
