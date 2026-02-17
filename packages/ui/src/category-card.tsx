import { radius, space } from '@cab/design-tokens'
import type { VehicleCategoryCode } from '@cab/types'
import { formatCentsRange } from '@cab/utils'
import { vehicleImage } from '@cab/vehicle-assets'
import { Image, Pressable, StyleSheet, View } from 'react-native'
import { Text } from './text'
import { useTheme } from './theme'

export interface CategoryCardProps {
  code: VehicleCategoryCode
  name: string
  tagline: string
  seats: number
  pickupEtaSeconds: number | null
  fareMinCents: number
  fareMaxCents: number
  available: boolean
  selected: boolean
  onSelect: () => void
}

function etaLabel(seconds: number | null, available: boolean) {
  if (!available) return 'Aucun taxi proche'
  if (seconds === null) return 'Sur réservation'
  return `${Math.max(1, Math.round(seconds / 60))} min`
}

export function CategoryCard(props: CategoryCardProps) {
  const { colors } = useTheme()
  const image = vehicleImage(props.code, 'small')
  const meta = `${props.seats} passagers · ${etaLabel(props.pickupEtaSeconds, props.available)}`
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: props.selected, disabled: !props.available }}
      accessibilityLabel={`${props.name}, ${meta}, ${formatCentsRange(props.fareMinCents, props.fareMaxCents)}`}
      disabled={!props.available}
      onPress={props.onSelect}
      style={({ pressed }) => [
        styles.card,
        {
          borderColor: props.selected ? colors.text : colors.border,
          backgroundColor: colors.surfaceRaised,
          opacity: props.available ? (pressed ? 0.9 : 1) : 0.55,
        },
      ]}
    >
      <View style={styles.tile}>
        <Image
          source={image.source}
          accessibilityLabel={image.alt}
          resizeMode="contain"
          style={styles.image}
        />
      </View>
      <View style={styles.body}>
        <View style={styles.row}>
          <Text variant="bodyLarge" weight="semibold">
            {props.name}
          </Text>
          <Text weight="semibold" tabular>
            {formatCentsRange(props.fareMinCents, props.fareMaxCents)}
          </Text>
        </View>
        <Text variant="caption" tone="muted" tabular>
          {meta}
        </Text>
        <Text variant="caption" tone="faint">
          {props.tagline}
        </Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    width: 232,
    borderRadius: radius.lg,
    borderWidth: 2,
    padding: space.sm,
    gap: space.sm,
  },
  tile: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md,
    aspectRatio: 360 / 225,
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  body: { gap: space.xxs, paddingHorizontal: space.xs, paddingBottom: space.xs },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: space.sm,
  },
})
