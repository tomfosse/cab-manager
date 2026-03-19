import { radius, space } from '@cab/design-tokens'
import { placeAt, RideMap } from '@cab/maps'
import { RoundButton, Sheet, StatusPill, Text, useTheme } from '@cab/ui'
import { isFinished } from '@cab/types'
import { formatClock } from '@cab/utils'
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { ChevronRight, History, MapPin, Search, UserRound } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { config } from '../../src/config'
import { useSignedIn } from '../../src/session/session'
import { startingPoint } from '../../src/trip/locate'
import { useTrip } from '../../src/trip/trip'

export default function Home() {
  const { api, cooperative, demoExpiresAt } = useSignedIn()
  const { pickup, setPickup } = useTrip()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const [sheetHeight, setSheetHeight] = useState(240)

  useEffect(() => {
    if (pickup) return
    let cancelled = false
    void startingPoint(cooperative)
      .then(placeAt)
      .then((place) => {
        if (!cancelled) setPickup(place)
      })
    return () => {
      cancelled = true
    }
  }, [cooperative, pickup, setPickup])

  const near = pickup?.position ?? cooperative.center
  const taxis = useQuery({
    queryKey: ['nearby', cooperative.slug, near.lat.toFixed(3), near.lng.toFixed(3)],
    queryFn: () => api.cooperatives.nearby(cooperative.slug, near),
    refetchInterval: 10_000,
  })
  const current = useQuery({
    queryKey: ['bookings', 'latest'],
    queryFn: () => api.bookings.mine(),
    select: (page) => page.items.find((booking) => !isFinished(booking.status)) ?? null,
    refetchInterval: 15_000,
  })

  return (
    <View style={styles.screen}>
      <RideMap
        styleUrl={config.mapStyleUrl}
        center={near}
        pickup={pickup?.position}
        taxis={taxis.data}
        inset={{ top: insets.top + 64, bottom: sheetHeight }}
      />
      <View style={[styles.topBar, { top: insets.top + space.md }]} pointerEvents="box-none">
        <RoundButton label="Compte" onPress={() => router.push('/account')}>
          <UserRound size={20} color={colors.text} />
        </RoundButton>
        {demoExpiresAt ? (
          <View style={[styles.demo, { backgroundColor: colors.surfaceRaised }]}>
            <Text variant="caption" weight="medium">
              Démo, effacée à {formatClock(demoExpiresAt, cooperative.timeZone)}
            </Text>
          </View>
        ) : null}
        <RoundButton label="Mes courses" onPress={() => router.push('/history')}>
          <History size={20} color={colors.text} />
        </RoundButton>
      </View>
      <View
        style={styles.bottom}
        onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
      >
        <Sheet
          style={{ paddingBottom: insets.bottom + space.xl }}
          onOpen={() => router.push({ pathname: '/search', params: { field: 'dropoff' } })}
        >
          {current.data ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/ride/${current.data!.id}`)}
              style={[styles.current, { backgroundColor: colors.surface }]}
            >
              <View style={styles.grow}>
                <StatusPill status={current.data.status} />
                <Text weight="medium" numberOfLines={1}>
                  Vers {current.data.dropoff.label}
                </Text>
              </View>
              <ChevronRight size={20} color={colors.textMuted} />
            </Pressable>
          ) : null}
          <Text variant="title" weight="semibold">
            Où allez-vous ?
          </Text>
          <Pressable
            accessibilityRole="search"
            accessibilityLabel="Saisir la destination"
            onPress={() => router.push({ pathname: '/search', params: { field: 'dropoff' } })}
            style={[styles.search, { backgroundColor: colors.surface }]}
          >
            <Search size={20} color={colors.textMuted} />
            <Text variant="bodyLarge" tone="muted">
              Adresse, gare, lieu
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Modifier le départ"
            onPress={() => router.push({ pathname: '/search', params: { field: 'pickup' } })}
            style={styles.pickup}
          >
            <MapPin size={18} color={colors.textMuted} />
            <View style={styles.grow}>
              <Text variant="caption" tone="muted">
                Départ
              </Text>
              <Text weight="medium" numberOfLines={1}>
                {pickup ? `${pickup.label}, ${pickup.address}` : 'Localisation en cours'}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </Pressable>
        </Sheet>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  demo: {
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
    borderRadius: radius.pill,
  },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  current: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 52,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
  },
  pickup: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  grow: { flex: 1, gap: space.xxs },
})
