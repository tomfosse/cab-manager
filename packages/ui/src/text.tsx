import { fontFamily, typeScale } from '@cab/design-tokens'
import { Platform, Text as NativeText, type TextProps } from 'react-native'
import { useTheme } from './theme'

type Variant = keyof typeof typeScale
type Tone = 'default' | 'muted' | 'faint' | 'accent' | 'success' | 'danger' | 'inverse'
type Weight = 'regular' | 'medium' | 'semibold'

const webFamily = Platform.OS === 'web' ? fontFamily.web : undefined
const webWeight = { regular: '400', medium: '500', semibold: '600' } as const

export interface CabTextProps extends TextProps {
  variant?: Variant
  tone?: Tone
  weight?: Weight
  tabular?: boolean
}

export function Text({
  variant = 'body',
  tone = 'default',
  weight = 'regular',
  tabular,
  style,
  ...props
}: CabTextProps) {
  const { colors } = useTheme()
  const color = {
    default: colors.text,
    muted: colors.textMuted,
    faint: colors.textFaint,
    accent: colors.accentText,
    success: colors.success,
    danger: colors.danger,
    inverse: colors.onPrimary,
  }[tone]
  return (
    <NativeText
      {...props}
      style={[
        typeScale[variant],
        {
          color,
          fontFamily: webFamily ?? fontFamily[weight],
          fontWeight: webFamily ? webWeight[weight] : undefined,
          fontVariant: tabular ? ['tabular-nums'] : undefined,
          letterSpacing: variant === 'display' || variant === 'headline' ? -0.4 : 0,
        },
        style,
      ]}
    />
  )
}
