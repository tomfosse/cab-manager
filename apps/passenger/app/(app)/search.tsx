import { radius, space } from '@cab/design-tokens'
import type { Place } from '@cab/schemas'
import { Field, Text, useTheme } from '@cab/ui'
import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { LocateFixed, MapPin } from 'lucide-react-native'
import { useDeferredValue, useState } from 'react'
import { FlatList, Pressable, StyleSheet, View } from 'react-native'
import { useSignedIn } from '../../src/session/session'
import { placeAt, searchPlaces } from '../../src/trip/geocoder'
import { startingPoint } from '../../src/trip/locate'
import { useTrip } from '../../src/trip/trip'

type FieldName = 'pickup' | 'dropoff'

export default function SearchScreen() {
  const params = useLocalSearchParams<{ field?: FieldName }>()
  const { cooperative } = useSignedIn()
  const { pickup, dropoff, setPickup, setDropoff } = useTrip()
  const { colors } = useTheme()
  const [field, setField] = useState<FieldName>(params.field === 'pickup' ? 'pickup' : 'dropoff')
  const [texts, setTexts] = useState({ pickup: '', dropoff: '' })
  const query = useDeferredValue(texts[field].trim())

  const near = pickup?.position ?? cooperative.center
  const results = useQuery({
    queryKey: ['places', query, near.lat.toFixed(2), near.lng.toFixed(2)],
    queryFn: ({ signal }) =>
      searchPlaces(query, { near, city: cooperative.city, area: cooperative.serviceArea }, signal),
    enabled: query.length >= 3,
    staleTime: 60_000,
  })

  function choose(place: Place) {
    if (field === 'pickup') {
      setPickup(place)
      if (dropoff) router.replace('/estimate')
      else setField('dropoff')
      return
    }
    setDropoff(place)
    if (pickup) router.replace('/estimate')
    else setField('pickup')
  }

  async function pickMyPosition() {
    setPickup(await placeAt(await startingPoint(cooperative)))
    if (dropoff) router.replace('/estimate')
    else setField('dropoff')
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.fields}>
        <Field
          label="Départ"
          placeholder={pickup ? pickup.label : 'Adresse de prise en charge'}
          value={texts.pickup}
          onChangeText={(pickupText) => setTexts((current) => ({ ...current, pickup: pickupText }))}
          onFocus={() => setField('pickup')}
          autoFocus={field === 'pickup'}
        />
        <Field
          label="Destination"
          placeholder={dropoff ? dropoff.label : 'Où allez-vous ?'}
          value={texts.dropoff}
          onChangeText={(dropoffText) =>
            setTexts((current) => ({ ...current, dropoff: dropoffText }))
          }
          onFocus={() => setField('dropoff')}
          autoFocus={field === 'dropoff'}
        />
      </View>
      <FlatList
        data={query.length >= 3 ? (results.data ?? []) : []}
        keyExtractor={(place) => `${place.position.lat}:${place.position.lng}:${place.label}`}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          field === 'pickup' ? (
            <Suggestion
              icon={<LocateFixed size={18} color={colors.text} />}
              title="Ma position"
              subtitle={
                cooperative.isDemo ? 'Centre de la zone de démonstration' : 'Position actuelle'
              }
              onPress={pickMyPosition}
            />
          ) : null
        }
        ListEmptyComponent={
          query.length >= 3 && !results.isFetching ? (
            <Text tone="muted" style={styles.empty}>
              {results.isError
                ? 'La recherche d’adresse ne répond pas, réessayez dans un instant'
                : 'Aucune adresse trouvée dans la zone desservie, précisez le numéro ou la rue'}
            </Text>
          ) : null
        }
        renderItem={({ item }) => (
          <Suggestion
            icon={<MapPin size={18} color={colors.textMuted} />}
            title={item.label}
            subtitle={item.address}
            onPress={() => choose(item)}
          />
        )}
      />
    </View>
  )
}

function Suggestion({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: React.ReactNode
  title: string
  subtitle: string
  onPress: () => void
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.suggestion,
        { backgroundColor: pressed ? colors.surface : 'transparent' },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: colors.surface }]}>{icon}</View>
      <View style={styles.grow}>
        <Text weight="medium" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  fields: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    padding: space.lg,
    gap: space.md,
  },
  list: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.sm },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: { flex: 1 },
  empty: { padding: space.lg },
})
