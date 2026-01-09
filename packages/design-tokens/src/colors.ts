export const palette = {
  anthracite: '#101114',
  graphite: '#2A2C31',
  slate: '#5B6068',
  mist: '#9A9FA7',
  cloud: '#E4E6EA',
  smoke: '#F3F4F6',
  white: '#FFFFFF',
  taxi: '#F5C542',
  taxiDeep: '#8A6400',
  green: '#16A34A',
  greenDeep: '#11803A',
  red: '#C8362B',
  blue: '#2F6FDB',
} as const

export interface ColorScheme {
  background: string
  surface: string
  surfaceRaised: string
  border: string
  text: string
  textMuted: string
  textFaint: string
  primary: string
  onPrimary: string
  accent: string
  onAccent: string
  accentText: string
  success: string
  danger: string
  info: string
  overlay: string
}

export const light: ColorScheme = {
  background: palette.white,
  surface: palette.smoke,
  surfaceRaised: palette.white,
  border: 'rgba(16, 17, 20, 0.08)',
  text: palette.anthracite,
  textMuted: palette.slate,
  textFaint: '#6B7079',
  primary: palette.anthracite,
  onPrimary: palette.white,
  accent: palette.taxi,
  onAccent: palette.anthracite,
  accentText: palette.taxiDeep,
  success: palette.greenDeep,
  danger: palette.red,
  info: palette.blue,
  overlay: 'rgba(16, 17, 20, 0.4)',
}

export const dark: ColorScheme = {
  background: '#0B0C0E',
  surface: '#17181B',
  surfaceRaised: '#202226',
  border: 'rgba(255, 255, 255, 0.08)',
  text: '#F3F4F6',
  textMuted: '#A8ADB5',
  textFaint: '#8C919A',
  primary: '#F3F4F6',
  onPrimary: palette.anthracite,
  accent: palette.taxi,
  onAccent: palette.anthracite,
  accentText: palette.taxi,
  success: '#3FBF6E',
  danger: '#F0675C',
  info: '#79A6F2',
  overlay: 'rgba(0, 0, 0, 0.6)',
}

export const schemes = { light, dark }
export type SchemeName = keyof typeof schemes
