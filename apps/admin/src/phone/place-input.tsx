import { radius, space } from '@cab/design-tokens'
import { searchPlaces, type GeocodedPlace } from '@cab/maps'
import { Field, Text, useTheme } from '@cab/ui'
import { useQuery } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { isHovered } from '../lib/hover'
import { useSignedIn } from '../session/session'

export function PlaceInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: GeocodedPlace | null
  onChange: (place: GeocodedPlace | null) => void
}) {
  const { cooperative } = useSignedIn()
  const { colors } = useTheme()
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query.trim())

  const results = useQuery({
    queryKey: ['places', cooperative.id, deferred],
    queryFn: ({ signal }) =>
      searchPlaces(
        deferred,
        { near: cooperative.center, city: cooperative.city, area: cooperative.serviceArea },
        signal,
      ),
    enabled: !value && deferred.length >= 3,
    staleTime: 5 * 60_000,
  })

  if (value) {
    return (
      <View style={styles.wrapper}>
        <Text variant="caption" weight="medium" tone="muted">
          {label}
        </Text>
        <View style={[styles.chosen, { backgroundColor: colors.surface }]}>
          <View style={styles.grow}>
            <Text weight="medium" numberOfLines={1}>
              {value.label}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {value.address}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Changer ${label.toLowerCase()}`}
            onPress={() => {
              onChange(null)
              setQuery(value.label)
            }}
            style={styles.change}
          >
            <Text variant="caption" weight="semibold">
              Changer
            </Text>
          </Pressable>
        </View>
      </View>
    )
  }

  const places = results.data ?? []
  return (
    <View style={styles.wrapper}>
      <Field
        label={label}
        value={query}
        onChangeText={setQuery}
        placeholder="Adresse, gare, lieu"
        autoComplete="off"
        hint={
          deferred.length >= 3 && results.isSuccess && places.length === 0
            ? 'Aucune adresse trouvée dans la zone desservie'
            : undefined
        }
      />
      {places.length > 0 ? (
        <View style={[styles.results, { borderColor: colors.border }]}>
          {places.map((place) => (
            <Pressable
              key={`${place.label}|${place.address}`}
              accessibilityRole="button"
              onPress={() => onChange(place)}
              style={(state) => [
                styles.result,
                { backgroundColor: isHovered(state) ? colors.surface : 'transparent' },
              ]}
            >
              <Text weight="medium" numberOfLines={1}>
                {place.label}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {place.address}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: { gap: space.xs },
  chosen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    paddingVertical: space.sm,
    borderRadius: radius.md,
  },
  grow: { flex: 1 },
  change: { paddingHorizontal: space.md, paddingVertical: space.sm },
  results: { borderWidth: 1, borderRadius: radius.md, padding: space.xs },
  result: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.sm },
})
