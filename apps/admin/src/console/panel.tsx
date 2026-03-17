import { radius, space } from '@cab/design-tokens'
import { Text, useTheme } from '@cab/ui'
import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

export function Panel({
  title,
  aside,
  children,
  style,
}: {
  title?: string
  aside?: ReactNode
  children: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  const { colors } = useTheme()
  return (
    <View style={[styles.panel, { backgroundColor: colors.background }, style]}>
      {title ? (
        <View style={styles.heading}>
          <Text weight="semibold" accessibilityRole="header">
            {title}
          </Text>
          {aside}
        </View>
      ) : null}
      {children}
    </View>
  )
}

export function Figure({
  label,
  value,
  detail,
}: {
  label: string
  value: string
  detail?: string
}) {
  return (
    <View style={styles.figure}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant="headline" weight="semibold" tabular>
        {value}
      </Text>
      {detail ? (
        <Text variant="caption" tone="faint" tabular>
          {detail}
        </Text>
      ) : null}
    </View>
  )
}

export function Empty({ children }: { children: string }) {
  return (
    <Text tone="muted" style={styles.empty}>
      {children}
    </Text>
  )
}

const styles = StyleSheet.create({
  panel: { borderRadius: radius.lg, padding: space.xl, gap: space.lg },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  figure: { gap: space.xxs, minWidth: 140, flexGrow: 1 },
  empty: { paddingVertical: space.sm },
})
