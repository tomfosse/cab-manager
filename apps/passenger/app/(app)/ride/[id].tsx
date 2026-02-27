import { radius, space } from '@cab/design-tokens'
import { RideMap } from '@cab/maps'
import type { Booking } from '@cab/api-client'
import { Button, PinCode, RoundButton, Sheet, StatusPill, Text, TripLine, useTheme } from '@cab/ui'
import { CANCELLABLE_BY_PASSENGER, isFinished } from '@cab/types'
import { formatCents, formatCentsRange, formatDuration } from '@cab/utils'
import { vehicleImage } from '@cab/vehicle-assets'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { ArrowLeft, Star } from 'lucide-react-native'
import { useState } from 'react'
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { messageOf } from '../../../src/lib/errors'
import { config } from '../../../src/config'
import { useSignedIn } from '../../../src/session/session'
import { useLiveBooking } from '../../../src/session/use-live-booking'
import { useTrip } from '../../../src/trip/trip'

function headline(booking: Booking) {
  const driver = booking.driver?.firstName ?? 'Votre chauffeur'
  switch (booking.status) {
    case 'REQUESTED':
    case 'SEARCHING':
      return 'Recherche d’un taxi à proximité'
    case 'SCHEDULED':
      return 'Course programmée'
    case 'ACCEPTED':
    case 'DRIVER_EN_ROUTE':
      return booking.pickupEtaSeconds
        ? `${driver} arrive dans ${formatDuration(booking.pickupEtaSeconds)}`
        : `${driver} est en route`
    case 'DRIVER_ARRIVED':
      return `${driver} vous attend`
    case 'IN_PROGRESS':
      return `En route vers ${booking.dropoff.label}`
    case 'COMPLETED':
      return 'Vous êtes arrivé'
    case 'NO_DRIVER':
      return 'Aucun taxi n’est disponible pour le moment'
    default:
      return 'Course terminée'
  }
}

export default function RideScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { api } = useSignedIn()
  const { setDropoff } = useTrip()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const queryClient = useQueryClient()
  const [sheetHeight, setSheetHeight] = useState(320)
  const [confirming, setConfirming] = useState(false)
  const { booking, driver, isError, error } = useLiveBooking(id)

  const cancel = useMutation({
    mutationFn: () => api.bookings.cancel(id),
    onSuccess: (updated) => {
      queryClient.setQueryData(['booking', id], updated)
      void queryClient.invalidateQueries({ queryKey: ['bookings'] })
      setConfirming(false)
    },
  })

  function leave() {
    if (booking && isFinished(booking.status)) setDropoff(null)
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }

  if (!booking) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        {isError ? <Text tone="danger">{messageOf(error)}</Text> : <ActivityIndicator />}
      </View>
    )
  }

  const finished = isFinished(booking.status)
  const showPin =
    !!booking.pin && ['ACCEPTED', 'DRIVER_EN_ROUTE', 'DRIVER_ARRIVED'].includes(booking.status)
  const canCancel = CANCELLABLE_BY_PASSENGER.includes(booking.status)
  const car = booking.driver ? vehicleImage(booking.driver.vehicle.category, 'small') : null

  return (
    <View style={styles.screen}>
      <RideMap
        styleUrl={config.mapStyleUrl}
        center={booking.pickup.position}
        pickup={booking.status === 'IN_PROGRESS' ? null : booking.pickup.position}
        dropoff={booking.dropoff.position}
        driver={finished ? null : driver}
        route={finished ? undefined : (booking.approach ?? booking.route)}
        inset={{ top: insets.top + 64, bottom: sheetHeight }}
      />
      <View style={[styles.back, { top: insets.top + space.md }]}>
        <RoundButton label="Retour à l’accueil" onPress={leave}>
          <ArrowLeft size={20} color={colors.text} />
        </RoundButton>
      </View>
      <View
        style={styles.bottom}
        onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
      >
        <Sheet style={{ paddingBottom: insets.bottom + space.xl }}>
          <View style={styles.heading}>
            <StatusPill status={booking.status} />
            <Text variant="title" weight="semibold" accessibilityLiveRegion="polite">
              {headline(booking)}
            </Text>
            {booking.status === 'SEARCHING' ? (
              <Text tone="muted">
                Les chauffeurs les plus proches reçoivent la course à tour de rôle.
              </Text>
            ) : null}
          </View>

          {booking.driver && !finished ? (
            <View style={[styles.driver, { backgroundColor: colors.surface }]}>
              {car ? (
                <View style={styles.carTile}>
                  <Image source={car.source} accessibilityLabel={car.alt} style={styles.car} />
                </View>
              ) : null}
              <View style={styles.grow}>
                <View style={styles.nameRow}>
                  <Text weight="semibold">{booking.driver.firstName}</Text>
                  {booking.driver.rating ? (
                    <View style={styles.nameRow}>
                      <Star size={12} color={colors.textMuted} fill={colors.textMuted} />
                      <Text variant="caption" tone="muted" tabular>
                        {booking.driver.rating.toLocaleString('fr-FR', {
                          maximumFractionDigits: 1,
                        })}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text variant="caption" tone="muted">
                  {booking.driver.vehicle.model}, {booking.driver.vehicle.color}
                </Text>
                <View style={[styles.plate, { borderColor: colors.text }]}>
                  <Text weight="semibold" tabular>
                    {booking.driver.vehicle.plate}
                  </Text>
                </View>
              </View>
            </View>
          ) : null}

          {showPin ? (
            <View style={styles.pin}>
              <Text weight="medium">Code à donner au chauffeur</Text>
              <PinCode pin={booking.pin!} />
            </View>
          ) : null}

          {finished ? null : <TripLine pickup={booking.pickup} dropoff={booking.dropoff} />}

          <View style={styles.fare}>
            <Text tone="muted">
              {booking.finalFareCents !== null ? 'Prix payé' : 'Prix estimé'}
            </Text>
            <Text weight="semibold" tabular>
              {booking.finalFareCents !== null
                ? formatCents(booking.finalFareCents)
                : formatCentsRange(booking.fareMinCents, booking.fareMaxCents)}
            </Text>
          </View>

          {cancel.isError ? <Text tone="danger">{messageOf(cancel.error)}</Text> : null}
          {canCancel ? (
            confirming ? (
              <View style={styles.actions}>
                <Button
                  label="Confirmer l’annulation"
                  variant="danger"
                  wide
                  busy={cancel.isPending}
                  onPress={() => cancel.mutate()}
                />
                <Button
                  label="Garder la course"
                  variant="quiet"
                  wide
                  onPress={() => setConfirming(false)}
                />
              </View>
            ) : (
              <Button
                label="Annuler la course"
                variant="secondary"
                wide
                onPress={() => setConfirming(true)}
              />
            )
          ) : null}
          {booking.status === 'NO_DRIVER' ? (
            <Button
              label="Relancer la recherche"
              wide
              onPress={() => router.replace('/estimate')}
            />
          ) : finished ? (
            <Button label="Commander un autre taxi" wide onPress={leave} />
          ) : null}
        </Sheet>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  back: { position: 'absolute', left: space.lg },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  heading: { gap: space.sm },
  driver: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
  },
  carTile: {
    width: 104,
    aspectRatio: 360 / 225,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  car: { width: '100%', height: '100%' },
  grow: { flex: 1, gap: space.xxs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  plate: {
    alignSelf: 'flex-start',
    marginTop: space.xs,
    paddingHorizontal: space.sm,
    paddingVertical: space.xxs,
    borderWidth: 1.5,
    borderRadius: radius.sm - 2,
  },
  pin: { gap: space.sm },
  fare: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  actions: { gap: space.xs },
})
