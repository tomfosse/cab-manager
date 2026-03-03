import medium from '@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'
import regular from '@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'
import semiBold from '@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'

const faces = [
  { url: regular, weight: '400' },
  { url: medium, weight: '500' },
  { url: semiBold, weight: '600' },
]

export function loadFonts() {
  for (const face of faces) {
    const font = new FontFace('Inter', `url(${face.url})`, { weight: face.weight, display: 'swap' })
    document.fonts.add(font)
    void font.load().catch(() => undefined)
  }
}
