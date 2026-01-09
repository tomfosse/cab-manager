import { describe, expect, it } from 'vitest'
import { dark, light } from './colors'
import { contrastRatio } from './contrast'

const textPairs = (scheme: typeof light) =>
  [
    ['text', scheme.text, scheme.background],
    ['textMuted', scheme.textMuted, scheme.background],
    ['textMuted on surface', scheme.textMuted, scheme.surface],
    ['textFaint', scheme.textFaint, scheme.background],
    ['onPrimary', scheme.onPrimary, scheme.primary],
    ['onAccent', scheme.onAccent, scheme.accent],
    ['accentText', scheme.accentText, scheme.background],
    ['success', scheme.success, scheme.background],
    ['danger', scheme.danger, scheme.background],
  ] as const

describe.each([
  ['light', light],
  ['dark', dark],
])('%s scheme', (_name, scheme) => {
  it.each(textPairs(scheme))('keeps %s readable', (_label, foreground, background) => {
    expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5)
  })
})
