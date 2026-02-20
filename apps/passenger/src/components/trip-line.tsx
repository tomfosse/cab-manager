import { space } from '@cab/design-tokens'
import type { Place } from '@cab/schemas'
import { Text, useTheme } from '@cab/ui'
import { StyleSheet, View } from 'react-native'

export function TripLine({ pickup, dropoff }: { pickup: Place; dropoff: Place }) {
  const { colors } = useTheme()
  return (
    <View style={styles.wrapper}>
      {[pickup, dropoff].map((place, index) => (
        <View key={index} style={styles.row}>
          <View
            style={[
              styles.mark,
              { backgroundColor: colors.text, borderRadius: index === 0 ? 5 : 2 },
            ]}
          />
          <View style={styles.text}>
            <Text weight="medium" numberOfLines={1}>
              {place.label}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {place.address}
            </Text>
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  mark: { width: 10, height: 10 },
  text: { flex: 1 },
})
