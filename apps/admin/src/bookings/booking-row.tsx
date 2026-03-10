import type { AdminBooking } from '@cab/api-client'
import { radius, space } from '@cab/design-tokens'
import { StatusPill, Text, useTheme } from '@cab/ui'
import { Pressable, StyleSheet, View } from 'react-native'
import { formatSince } from '../lib/format'
import { isHovered } from '../lib/hover'
import { CHANNEL_LABELS } from './labels'

export function BookingRow({
  booking,
  selected,
  onPress,
}: {
  booking: AdminBooking
  selected: boolean
  onPress: () => void
}) {
  const { colors } = useTheme()
  const who = booking.customerName ?? CHANNEL_LABELS[booking.channel]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`Course ${booking.reference}, ${booking.pickup.label} vers ${booking.dropoff.label}`}
      onPress={onPress}
      style={(state) => [
        styles.row,
        {
          backgroundColor: selected || isHovered(state) ? colors.surface : 'transparent',
        },
      ]}
    >
      <View style={styles.line}>
        <Text weight="medium" numberOfLines={1} style={styles.grow}>
          {booking.pickup.label}
        </Text>
        <Text variant="caption" tone="faint" tabular>
          {formatSince(booking.createdAt)}
        </Text>
      </View>
      <Text variant="caption" tone="muted" numberOfLines={1}>
        vers {booking.dropoff.label}
      </Text>
      <View style={styles.line}>
        <StatusPill status={booking.status} />
        <Text variant="caption" tone="muted" numberOfLines={1} style={styles.grow}>
          {booking.driver ? `${booking.driver.firstName}, ${booking.driver.vehicle.plate}` : who}
        </Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { gap: space.xs, padding: space.md, borderRadius: radius.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  grow: { flex: 1 },
})
