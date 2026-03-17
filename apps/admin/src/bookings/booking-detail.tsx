import type { AdminBooking } from '@cab/api-client'
import { space } from '@cab/design-tokens'
import { Button, Field, StatusPill, Text, TripLine } from '@cab/ui'
import { formatCents, formatCentsRange } from '@cab/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { messageOf } from '../lib/errors'
import { formatDay } from '../lib/format'
import { useSignedIn } from '../session/session'
import { AssignForm } from './assign-form'
import { ASSIGNABLE, CANCELLABLE, CHANNEL_LABELS, PAYMENT_LABELS } from './labels'

type Pending = 'cancel' | 'start' | null

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text tabular>{value}</Text>
    </View>
  )
}

export function BookingDetail({
  booking,
  onClose,
}: {
  booking: AdminBooking
  onClose: () => void
}) {
  const { api, can, cooperative } = useSignedIn()
  const queryClient = useQueryClient()
  const [pending, setPending] = useState<Pending>(null)
  const [reason, setReason] = useState('')

  const act = useMutation({
    mutationFn: (kind: Exclude<Pending, null>) =>
      kind === 'cancel'
        ? api.bookings.cancel(booking.id, reason.trim())
        : api.admin.startWithoutPin(booking.id, reason.trim()),
    onSuccess: async () => {
      setPending(null)
      setReason('')
      await queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
  })

  const category =
    cooperative.categories.find((entry) => entry.code === booking.category)?.name ??
    booking.category
  const fare =
    booking.finalFareCents !== null
      ? formatCents(booking.finalFareCents)
      : formatCentsRange(booking.fareMinCents, booking.fareMaxCents)

  return (
    <View style={styles.wrapper}>
      <View style={styles.heading}>
        <View style={styles.grow}>
          <Text variant="title" weight="semibold">
            Course {booking.reference}
          </Text>
          <Text variant="caption" tone="muted">
            {CHANNEL_LABELS[booking.channel]}, créée le{' '}
            {formatDay(booking.createdAt, cooperative.timeZone)}
          </Text>
        </View>
        <Button label="Fermer" variant="quiet" onPress={onClose} />
      </View>
      <StatusPill status={booking.status} />
      <TripLine pickup={booking.pickup} dropoff={booking.dropoff} />
      {booking.pickupNote ? <Text tone="muted">« {booking.pickupNote} »</Text> : null}

      <View style={styles.grid}>
        <Detail label="Client" value={booking.customerName ?? 'Compte passager'} />
        {booking.customerPhone ? <Detail label="Téléphone" value={booking.customerPhone} /> : null}
        <Detail
          label="Véhicule"
          value={`${category}, ${booking.passengers} passager${booking.passengers > 1 ? 's' : ''}`}
        />
        <Detail label={booking.finalFareCents !== null ? 'Prix payé' : 'Estimation'} value={fare} />
        <Detail label="Paiement" value={PAYMENT_LABELS[booking.paymentMethod]} />
        {booking.scheduledAt ? (
          <Detail label="Prévue le" value={formatDay(booking.scheduledAt, cooperative.timeZone)} />
        ) : null}
        {booking.driver ? (
          <Detail
            label="Chauffeur"
            value={`${booking.driver.firstName}, ${booking.driver.vehicle.model} ${booking.driver.vehicle.plate}`}
          />
        ) : null}
      </View>

      {booking.status === 'NO_DRIVER' ? (
        <Text tone="muted">
          Aucun taxi n’a accepté cette course. Rappelez le client pour lui proposer un nouvel
          horaire.
        </Text>
      ) : null}

      {ASSIGNABLE.includes(booking.status) && can('bookings:assign') ? (
        <AssignForm booking={booking} onDone={onClose} />
      ) : null}

      {pending ? (
        <View style={styles.form}>
          <Field
            label={
              pending === 'cancel'
                ? 'Motif de l’annulation'
                : 'Pourquoi démarrer sans le code du client ?'
            }
            value={reason}
            onChangeText={setReason}
            maxLength={280}
            autoFocus
          />
          {act.isError ? (
            <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
              {messageOf(act.error)}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Button
              label={pending === 'cancel' ? 'Confirmer l’annulation' : 'Démarrer la course'}
              variant={pending === 'cancel' ? 'danger' : 'primary'}
              busy={act.isPending}
              disabled={reason.trim().length < 3}
              onPress={() => act.mutate(pending)}
            />
            <Button label="Retour" variant="quiet" onPress={() => setPending(null)} />
          </View>
        </View>
      ) : (
        <View style={styles.actions}>
          {booking.status === 'DRIVER_ARRIVED' && can('bookings:assign') ? (
            <Button
              label="Démarrer sans code"
              variant="secondary"
              onPress={() => setPending('start')}
            />
          ) : null}
          {CANCELLABLE.includes(booking.status) && can('bookings:cancel-any') ? (
            <Button
              label="Annuler la course"
              variant="danger"
              onPress={() => setPending('cancel')}
            />
          ) : null}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: { gap: space.lg },
  heading: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  grow: { flex: 1, gap: space.xxs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md, columnGap: space.xl },
  detail: { minWidth: 140, gap: space.xxs },
  form: { gap: space.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
})
