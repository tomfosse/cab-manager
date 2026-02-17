import { elevation, radius, space } from '@cab/design-tokens'
import type { ReactNode } from 'react'
import { StyleSheet, View, type ViewStyle } from 'react-native'
import { useTheme } from './theme'

export function Sheet({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { colors } = useTheme()
  return (
    <View style={[styles.sheet, elevation.sheet, { backgroundColor: colors.background }, style]}>
      <View style={[styles.handle, { backgroundColor: colors.border }]} />
      {children}
    </View>
  )
}

export function Surface({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { colors } = useTheme()
  return (
    <View style={[styles.surface, { backgroundColor: colors.surface }, style]}>{children}</View>
  )
}

const styles = StyleSheet.create({
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    paddingBottom: space.xxl,
    gap: space.lg,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2 },
  surface: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
})
