import { space } from '@cab/design-tokens'
import type { Booking } from '@cab/api-client'
import { Button, Field, StatusPill, Text, TripLine } from '@cab/ui'
import { formatCents, formatCentsRange, roundToTenCents } from '@cab/utils'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { messageOf } from '../lib/errors'
import { useSignedIn } from '../session/session'

function centsFrom(text: string) {
  const value = Number(text.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) : null
}

function meterExample(ride: Booking) {
  const cents = roundToTenCents((ride.fareMinCents + ride.fareMaxCents) / 2)
  return (cents / 100).toFixed(2).replace('.', ',')
}

export function RidePanel({ ride }: { ride: Booking }) {
  const { api, demoExpiresAt } = useSignedIn()
  const queryClient = useQueryClient()
  const [pin, setPin] = useState('')
  const [meter, setMeter] = useState('')

  const step = useMutation({
    mutationFn: (action: () => Promise<Booking>) => action(),
    onSuccess: (booking) => {
      queryClient.setQueryData(['shift'], (current: object | undefined) =>
        current ? { ...current, activeRide: booking } : current,
      )
      void queryClient.invalidateQueries({ queryKey: ['shift'] })
    },
  })
  const demoCode = useQuery({
    queryKey: ['demo-code', ride.id],
    queryFn: () => api.demo.testRideCode(ride.id),
    enabled: !!demoExpiresAt && ride.status === 'DRIVER_ARRIVED',
    staleTime: Infinity,
  })

  const fare = centsFrom(meter)
  const going = ride.status === 'ACCEPTED' || ride.status === 'DRIVER_EN_ROUTE'

  return (
    <View style={styles.panel}>
      <View style={styles.heading}>
        <StatusPill status={ride.status} />
        <Text variant="title" weight="semibold">
          {going
            ? 'Direction la prise en charge'
            : ride.status === 'DRIVER_ARRIVED'
              ? 'Demandez le code au client'
              : `En route vers ${ride.dropoff.label}`}
        </Text>
        <Text tone="muted" tabular>
          {ride.passengers} passager{ride.passengers > 1 ? 's' : ''}, estimation{' '}
          {formatCentsRange(ride.fareMinCents, ride.fareMaxCents)},{' '}
          {ride.paymentMethod === 'CARD' ? 'payé par carte dans l’application' : 'paiement à bord'}
        </Text>
      </View>
      <TripLine pickup={ride.pickup} dropoff={ride.dropoff} />
      {ride.pickupNote ? <Text tone="muted">« {ride.pickupNote} »</Text> : null}

      {going ? (
        <Button
          label="Je suis arrivé"
          wide
          busy={step.isPending}
          onPress={() => step.mutate(() => api.rides.arrive(ride.id))}
        />
      ) : null}

      {ride.status === 'DRIVER_ARRIVED' ? (
        <>
          <Field
            label="Code à 4 chiffres du client"
            value={pin}
            onChangeText={(value) => setPin(value.replace(/\D/g, '').slice(0, 4))}
            keyboardType="number-pad"
            hint={
              demoCode.data ? `Code du client de démonstration : ${demoCode.data.pin}` : undefined
            }
          />
          <Button
            label="Démarrer la course"
            wide
            busy={step.isPending}
            disabled={pin.length !== 4}
            onPress={() => step.mutate(() => api.rides.start(ride.id, pin))}
          />
          <Button
            label="Client absent"
            variant="quiet"
            wide
            onPress={() => step.mutate(() => api.rides.report(ride.id, 'NO_SHOW'))}
          />
        </>
      ) : null}

      {ride.status === 'IN_PROGRESS' ? (
        <>
          <Field
            label="Montant affiché au compteur"
            placeholder={meterExample(ride)}
            value={meter}
            onChangeText={setMeter}
            keyboardType="decimal-pad"
            hint={
              fare
                ? `Le client paiera ${formatCents(fare)}`
                : 'En euros, tel qu’indiqué au compteur'
            }
          />
          <Button
            label="Terminer la course"
            wide
            busy={step.isPending}
            disabled={!fare}
            onPress={() => fare && step.mutate(() => api.rides.complete(ride.id, fare))}
          />
        </>
      ) : null}

      {step.isError ? (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {messageOf(step.error)}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  panel: { gap: space.lg },
  heading: { gap: space.sm },
})
