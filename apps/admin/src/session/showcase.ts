import type { ShowcaseDemo } from './showcase-types'

export function isInShowcase() {
  return false
}

export function listenToShowcase(_onDemo: (demo: ShowcaseDemo) => void) {
  return () => undefined
}
