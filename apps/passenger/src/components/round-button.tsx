import { elevation } from '@cab/design-tokens'
import { useTheme } from '@cab/ui'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet } from 'react-native'

export function RoundButton({
  label,
  onPress,
  children,
}: {
  label: string
  onPress: () => void
  children: ReactNode
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        elevation.card,
        { backgroundColor: colors.surfaceRaised, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      {children}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
