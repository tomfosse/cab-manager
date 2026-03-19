import { radius, space } from '@cab/design-tokens'
import { placeAt, searchPlaces } from '@cab/maps'
import type { Place } from '@cab/schemas'
import { Field, Text, useTheme } from '@cab/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { History, LocateFixed, MapPin } from 'lucide-react-native'
import { useDeferredValue, useRef, useState } from 'react'
import { FlatList, Pressable, StyleSheet, View, type TextInput } from 'react-native'
import { useSignedIn } from '../../src/session/session'
import { locate } from '../../src/trip/locate'
import { distinctPlaces, readRecentPlaces, rememberPlace } from '../../src/trip/recent-places'
import { useTrip } from '../../src/trip/trip'

type FieldName = 'pickup' | 'dropoff'

export default function SearchScreen() {
  const params = useLocalSearchParams<{ field?: FieldName }>()
  const { api, cooperative } = useSignedIn()
  const queryClient = useQueryClient()
  const { pickup, dropoff, setPickup, setDropoff } = useTrip()
  const { colors } = useTheme()
  const [field, setField] = useState<FieldName>(params.field === 'pickup' ? 'pickup' : 'dropoff')
  const [texts, setTexts] = useState({ pickup: '', dropoff: '' })
  const [locating, setLocating] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const dropoffInput = useRef<TextInput>(null)
  const query = useDeferredValue(texts[field].trim())

  const near = pickup?.position ?? cooperative.center
  const results = useQuery({
    queryKey: ['places', query, near.lat.toFixed(2), near.lng.toFixed(2)],
    queryFn: ({ signal }) =>
      searchPlaces(query, { near, city: cooperative.city, area: cooperative.serviceArea }, signal),
    enabled: query.length >= 3,
    staleTime: 60_000,
  })
  const chosen = useQuery({ queryKey: ['recent-places'], queryFn: readRecentPlaces })
  const travelled = useQuery({
    queryKey: ['bookings', 'latest'],
    queryFn: () => api.bookings.mine(),
    select: (page) => page.items.map((booking) => booking[field]),
  })
  const searching = query.length >= 3
  const recent = distinctPlaces([...(chosen.data ?? []), ...(travelled.data ?? [])], 5)

  function remember(place: Place) {
    void rememberPlace(place).then(() =>
      queryClient.invalidateQueries({ queryKey: ['recent-places'] }),
    )
  }

  function choosePickup(place: Place) {
    setPickup(place)
    setTexts((current) => ({ ...current, pickup: place.label }))
    if (dropoff) {
      router.replace('/estimate')
      return
    }
    setField('dropoff')
    dropoffInput.current?.focus()
  }

  function choose(place: Place) {
    remember(place)
    if (field === 'pickup') {
      choosePickup(place)
      return
    }
    setDropoff(place)
    if (pickup) router.replace('/estimate')
    else setField('pickup')
  }

  async function pickMyPosition() {
    setLocating(true)
    setNotice(null)
    const located = await locate(cooperative)
    const place = await placeAt(located.point)
    setLocating(false)
    if (!located.found) {
      setNotice(
        located.reason === 'outside'
          ? `Vous êtes hors de la zone desservie, le départ est placé au centre de ${cooperative.city}`
          : `Votre position n’est pas disponible, le départ est placé au centre de ${cooperative.city}`,
      )
    }
    choosePickup(place)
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
          ref={dropoffInput}
        />
        {notice ? (
          <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
            {notice}
          </Text>
        ) : null}
      </View>
      <FlatList
        data={searching ? (results.data ?? []) : recent}
        keyExtractor={(place) => `${place.position.lat}:${place.position.lng}:${place.label}`}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <>
            {field === 'pickup' ? (
              <Suggestion
                icon={<LocateFixed size={18} color={colors.text} />}
                title="Ma position"
                subtitle={locating ? 'Recherche de votre position' : 'Position actuelle'}
                onPress={locating ? undefined : pickMyPosition}
              />
            ) : null}
            {!searching && recent.length > 0 ? (
              <Text variant="caption" weight="medium" tone="muted" style={styles.heading}>
                Récents
              </Text>
            ) : null}
          </>
        }
        ListEmptyComponent={
          searching && !results.isFetching ? (
            <Text tone="muted" style={styles.empty}>
              {results.isError
                ? 'La recherche d’adresse ne répond pas, réessayez dans un instant'
                : 'Aucune adresse trouvée dans la zone desservie, précisez le numéro ou la rue'}
            </Text>
          ) : null
        }
        renderItem={({ item }) => (
          <Suggestion
            icon={
              searching ? (
                <MapPin size={18} color={colors.textMuted} />
              ) : (
                <History size={18} color={colors.textMuted} />
              )
            }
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
  onPress?: () => void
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
  heading: { paddingHorizontal: space.sm, paddingTop: space.md, paddingBottom: space.xs },
})
