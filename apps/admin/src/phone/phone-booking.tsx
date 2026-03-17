import type { Booking } from '@cab/api-client'
import { space } from '@cab/design-tokens'
import type { GeocodedPlace } from '@cab/maps'
import { CATEGORY_REQUIREMENTS, type VehicleCategoryCode } from '@cab/types'
import { Button, ChoiceChips, Field, Text } from '@cab/ui'
import { idempotencyKey } from '@cab/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { PAYMENT_LABELS } from '../bookings/labels'
import { messageOf } from '../lib/errors'
import { useSignedIn } from '../session/session'
import { PlaceInput } from './place-input'

const PAYMENTS = [
  { value: 'CASH', label: PAYMENT_LABELS.CASH },
  { value: 'DRIVER_TERMINAL', label: PAYMENT_LABELS.DRIVER_TERMINAL },
] as const

const SMS = [
  { value: 'yes', label: 'Envoyer un SMS' },
  { value: 'no', label: 'Pas de SMS' },
] as const

export function PhoneBooking({
  onCreated,
  onCancel,
}: {
  onCreated: (booking: Booking) => void
  onCancel: () => void
}) {
  const { api, cooperative } = useSignedIn()
  const queryClient = useQueryClient()
  const [key, setKey] = useState(idempotencyKey)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [pickup, setPickup] = useState<GeocodedPlace | null>(null)
  const [dropoff, setDropoff] = useState<GeocodedPlace | null>(null)
  const [category, setCategory] = useState<VehicleCategoryCode>(
    cooperative.categories[0]?.code ?? 'standard',
  )
  const [passengers, setPassengers] = useState('1')
  const [payment, setPayment] = useState<(typeof PAYMENTS)[number]['value']>('CASH')
  const [sms, setSms] = useState<(typeof SMS)[number]['value']>('yes')
  const [note, setNote] = useState('')

  const seats = CATEGORY_REQUIREMENTS[category].maxPassengers
  const seatOptions = Array.from({ length: seats }, (_, index) => ({
    value: String(index + 1),
    label: String(index + 1),
  }))

  const create = useMutation({
    mutationFn: () =>
      api.bookings.byPhone({
        idempotencyKey: key,
        pickup: pickup!,
        dropoff: dropoff!,
        category,
        passengers: Math.min(Number(passengers), seats),
        needs: [],
        paymentMethod: payment,
        pickupNote: note.trim() || undefined,
        customerName: name.trim(),
        customerPhone: phone.trim(),
        sendSms: sms === 'yes',
      }),
    onSuccess: async (booking) => {
      setKey(idempotencyKey())
      await queryClient.invalidateQueries({ queryKey: ['admin'] })
      onCreated(booking)
    },
  })

  const ready = name.trim().length > 0 && phone.replace(/\D/g, '').length >= 6 && pickup && dropoff

  return (
    <View style={styles.form}>
      <View>
        <Text variant="title" weight="semibold">
          Réservation téléphonique
        </Text>
        <Text variant="caption" tone="muted">
          La course part dans la même file que les réservations de l’application.
        </Text>
      </View>
      <View style={styles.pair}>
        <View style={styles.half}>
          <Field label="Nom du client" value={name} onChangeText={setName} autoComplete="off" />
        </View>
        <View style={styles.half}>
          <Field
            label="Téléphone"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoComplete="off"
          />
        </View>
      </View>
      <PlaceInput label="Prise en charge" value={pickup} onChange={setPickup} />
      <PlaceInput label="Destination" value={dropoff} onChange={setDropoff} />
      <View style={styles.group}>
        <Text variant="caption" weight="medium" tone="muted">
          Véhicule
        </Text>
        <ChoiceChips
          label="Véhicule"
          options={cooperative.categories.map((entry) => ({
            value: entry.code,
            label: entry.name,
          }))}
          value={category}
          onChange={(value) => {
            setCategory(value)
            if (Number(passengers) > CATEGORY_REQUIREMENTS[value].maxPassengers) setPassengers('1')
          }}
        />
      </View>
      <View style={styles.group}>
        <Text variant="caption" weight="medium" tone="muted">
          Passagers
        </Text>
        <ChoiceChips
          label="Passagers"
          options={seatOptions}
          value={passengers}
          onChange={setPassengers}
        />
      </View>
      <View style={styles.group}>
        <Text variant="caption" weight="medium" tone="muted">
          Paiement
        </Text>
        <ChoiceChips label="Paiement" options={PAYMENTS} value={payment} onChange={setPayment} />
      </View>
      <Field
        label="Indication pour le chauffeur"
        value={note}
        onChangeText={setNote}
        maxLength={280}
        placeholder="Interphone, valise, fauteuil pliant"
      />
      <View style={styles.group}>
        <Text variant="caption" weight="medium" tone="muted">
          Confirmation
        </Text>
        <ChoiceChips label="Confirmation" options={SMS} value={sms} onChange={setSms} />
        {cooperative.isDemo ? (
          <Text variant="caption" tone="faint">
            En démo, le SMS est simulé et n’est envoyé à personne.
          </Text>
        ) : null}
      </View>
      {create.isError ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {messageOf(create.error)}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button
          label="Créer la réservation"
          busy={create.isPending}
          disabled={!ready}
          onPress={() => create.mutate()}
        />
        <Button label="Annuler" variant="quiet" onPress={onCancel} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: space.lg },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  half: { flexGrow: 1, flexBasis: 160 },
  group: { gap: space.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
})
