import { radius, space } from '@cab/design-tokens'
import { RideMap } from '@cab/maps'
import type { CreateBookingInput } from '@cab/schemas'
import type { PaymentMethod, VehicleCategoryCode } from '@cab/types'
import { Button, CategoryCard, RoundButton, Sheet, Text, useTheme } from '@cab/ui'
import { formatCentsRange, formatDuration } from '@cab/utils'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Redirect, router } from 'expo-router'
import { ArrowLeft, Minus, Plus } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChoiceChips } from '../../src/components/choice-chips'
import { TripLine } from '../../src/components/trip-line'
import { codeOf, messageOf } from '../../src/lib/errors'
import { idempotencyKey } from '../../src/lib/idempotency'
import { config } from '../../src/config'
import { useSignedIn } from '../../src/session/session'
import { useTrip } from '../../src/trip/trip'

const PAYMENTS = [
  { value: 'CARD', label: 'Carte bancaire' },
  { value: 'CASH', label: 'Espèces' },
  { value: 'DRIVER_TERMINAL', label: 'Carte au chauffeur' },
] as const satisfies readonly { value: PaymentMethod; label: string }[]

const PAYMENT_NOTES: Record<(typeof PAYMENTS)[number]['value'], string> = {
  CARD: 'Le montant maximum est réservé, seul le prix du compteur est débité',
  CASH: 'Vous réglez le chauffeur à l’arrivée',
  DRIVER_TERMINAL: 'Vous payez sur le terminal du chauffeur à l’arrivée',
}

export default function EstimateScreen() {
  const { pickup, dropoff } = useTrip()
  if (!pickup || !dropoff) return <Redirect href="/" />
  return <Estimate />
}

function Estimate() {
  const { api, cooperative } = useSignedIn()
  const trip = useTrip()
  const pickup = trip.pickup!
  const dropoff = trip.dropoff!
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const queryClient = useQueryClient()
  const [sheetHeight, setSheetHeight] = useState(420)
  const [passengers, setPassengers] = useState(1)
  const [picked, setPicked] = useState<VehicleCategoryCode | null>(null)
  const [payment, setPayment] = useState<(typeof PAYMENTS)[number]['value']>('CARD')
  const [key] = useState(idempotencyKey)

  const estimate = useQuery({
    queryKey: ['estimate', pickup, dropoff, passengers],
    queryFn: () => api.rides.estimate({ pickup, dropoff, stops: [], passengers }),
    staleTime: 60_000,
  })

  const offers = (estimate.data?.categories ?? []).flatMap((offer) => {
    const described = cooperative.categories.find((category) => category.code === offer.code)
    return described ? [{ ...offer, ...described }] : []
  })
  const selected =
    offers.find((offer) => offer.code === picked && offer.available) ??
    offers.find((offer) => offer.available && offer.seats >= passengers) ??
    null

  const book = useMutation({
    mutationFn: async (input: CreateBookingInput) => {
      const booking = await api.bookings.create(input)
      if (input.paymentMethod === 'CARD') await api.payments.prepare(booking.id)
      return booking
    },
    onSuccess: (booking) => {
      void queryClient.invalidateQueries({ queryKey: ['bookings'] })
      router.replace(`/ride/${booking.id}`)
    },
    onError: (error) => {
      if (codeOf(error) === 'estimate_expired') void estimate.refetch()
    },
  })

  function confirm() {
    if (!estimate.data || !selected) return
    book.mutate({
      idempotencyKey: key,
      estimateId: estimate.data.id,
      category: selected.code,
      passengers,
      needs: [],
      paymentMethod: payment,
    })
  }

  const seatsLimit = Math.max(...offers.map((offer) => offer.seats), 4)

  return (
    <View style={styles.screen}>
      <RideMap
        styleUrl={config.mapStyleUrl}
        center={pickup.position}
        pickup={pickup.position}
        dropoff={dropoff.position}
        route={estimate.data?.route}
        inset={{ top: insets.top + 64, bottom: sheetHeight }}
      />
      <View style={[styles.back, { top: insets.top + space.md }]}>
        <RoundButton label="Retour" onPress={() => router.back()}>
          <ArrowLeft size={20} color={colors.text} />
        </RoundButton>
      </View>
      <View
        style={styles.bottom}
        onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
      >
        <Sheet style={{ paddingBottom: insets.bottom + space.xl, paddingHorizontal: 0 }}>
          <View style={styles.padded}>
            <TripLine pickup={pickup} dropoff={dropoff} />
            {estimate.data ? (
              <Text variant="caption" tone="muted" tabular>
                {(estimate.data.distanceMeters / 1000).toLocaleString('fr-FR', {
                  maximumFractionDigits: 1,
                })}{' '}
                km, environ {formatDuration(estimate.data.durationSeconds)} de trajet,{' '}
                {estimate.data.tariffLabel}
              </Text>
            ) : null}
          </View>

          {estimate.isError ? (
            <View style={[styles.padded, styles.message]}>
              <Text tone="danger">{messageOf(estimate.error)}</Text>
              <Button label="Réessayer" variant="secondary" onPress={() => estimate.refetch()} />
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.cards}
              accessibilityRole="radiogroup"
              accessibilityLabel="Catégorie de véhicule"
            >
              {estimate.isPending
                ? [0, 1, 2].map((index) => (
                    <View
                      key={index}
                      style={[styles.placeholder, { backgroundColor: colors.surface }]}
                    />
                  ))
                : offers.map((offer) => (
                    <CategoryCard
                      key={offer.code}
                      code={offer.code}
                      name={offer.name}
                      tagline={offer.tagline}
                      seats={offer.seats}
                      pickupEtaSeconds={offer.pickupEtaSeconds}
                      fareMinCents={offer.fareMinCents}
                      fareMaxCents={offer.fareMaxCents}
                      available={offer.available && offer.seats >= passengers}
                      selected={selected?.code === offer.code}
                      onSelect={() => setPicked(offer.code)}
                    />
                  ))}
            </ScrollView>
          )}

          <View style={styles.padded}>
            <View style={styles.row}>
              <Text weight="medium">Passagers</Text>
              <View style={styles.stepper}>
                <Stepper
                  label="Un passager de moins"
                  disabled={passengers <= 1}
                  onPress={() => setPassengers((count) => count - 1)}
                >
                  <Minus size={18} color={colors.text} />
                </Stepper>
                <Text weight="semibold" tabular style={styles.count}>
                  {passengers}
                </Text>
                <Stepper
                  label="Un passager de plus"
                  disabled={passengers >= seatsLimit}
                  onPress={() => setPassengers((count) => count + 1)}
                >
                  <Plus size={18} color={colors.text} />
                </Stepper>
              </View>
            </View>
            <ChoiceChips
              label="Paiement"
              options={PAYMENTS}
              value={payment}
              onChange={setPayment}
            />
            <Text variant="caption" tone="muted">
              {PAYMENT_NOTES[payment]}
            </Text>
            {book.isError ? (
              <Text tone="danger" accessibilityLiveRegion="polite">
                {messageOf(book.error)}
              </Text>
            ) : null}
            <Button
              label={
                selected
                  ? `Commander ${selected.name}, ${formatCentsRange(selected.fareMinCents, selected.fareMaxCents)}`
                  : 'Aucun taxi disponible'
              }
              wide
              busy={book.isPending}
              disabled={!selected || estimate.isFetching}
              onPress={confirm}
            />
          </View>
        </Sheet>
      </View>
    </View>
  )
}

function Stepper({
  label,
  disabled,
  onPress,
  children,
}: {
  label: string
  disabled: boolean
  onPress: () => void
  children: React.ReactNode
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.stepperButton,
        { backgroundColor: colors.surface, opacity: disabled ? 0.4 : 1 },
      ]}
    >
      {children}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  back: { position: 'absolute', left: space.lg },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  padded: { paddingHorizontal: space.xl, gap: space.md },
  message: { alignItems: 'flex-start' },
  cards: { paddingHorizontal: space.xl, gap: space.md },
  placeholder: { width: 232, height: 236, borderRadius: radius.lg },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stepperButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { minWidth: 16, textAlign: 'center' },
})
