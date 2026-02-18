import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter'
import { Asset } from 'expo-asset'

const faces = [
  [400, Inter_400Regular],
  [500, Inter_500Medium],
  [600, Inter_600SemiBold],
] as const

if (typeof document !== 'undefined' && !document.getElementById('cab-fonts')) {
  const style = document.createElement('style')
  style.id = 'cab-fonts'
  style.textContent = faces
    .map(
      ([weight, font]) =>
        `@font-face{font-family:Inter;font-weight:${weight};font-display:swap;src:url(${Asset.fromModule(font).uri})}`,
    )
    .join('')
  document.head.appendChild(style)
}

export function useAppFonts() {
  return true
}
