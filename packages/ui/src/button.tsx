import { radius, space, touchTarget } from '@cab/design-tokens'
import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps } from 'react-native'
import { Text } from './text'
import { useTheme } from './theme'

type Variant = 'primary' | 'accent' | 'secondary' | 'quiet' | 'danger'

export interface ButtonProps extends Omit<PressableProps, 'children'> {
  label: string
  variant?: Variant
  busy?: boolean
  icon?: ReactNode
  wide?: boolean
}

export function Button({
  label,
  variant = 'primary',
  busy,
  icon,
  wide,
  disabled,
  style,
  ...props
}: ButtonProps) {
  const { colors } = useTheme()
  const palette = {
    primary: { background: colors.primary, text: colors.onPrimary, border: colors.primary },
    accent: { background: colors.accent, text: colors.onAccent, border: colors.accent },
    secondary: { background: colors.surfaceRaised, text: colors.text, border: colors.border },
    quiet: { background: 'transparent', text: colors.text, border: 'transparent' },
    danger: { background: colors.surfaceRaised, text: colors.danger, border: colors.border },
  }[variant]
  const inactive = disabled || busy
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!busy }}
      disabled={inactive}
      style={(state) => [
        styles.base,
        {
          backgroundColor: palette.background,
          borderColor: palette.border,
          opacity: inactive ? 0.5 : state.pressed ? 0.85 : 1,
          alignSelf: wide ? 'stretch' : 'flex-start',
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...props}
    >
      {busy ? (
        <ActivityIndicator color={palette.text} />
      ) : (
        <View style={styles.content}>
          {icon}
          <Text weight="semibold" style={{ color: palette.text }}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: {
    minHeight: touchTarget + 4,
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
})
