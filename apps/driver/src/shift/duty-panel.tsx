import { space } from '@cab/design-tokens'
import type { DriverProfile } from '@cab/api-client'
import { Button, Text } from '@cab/ui'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { StyleSheet, View } from 'react-native'
import { messageOf } from '../lib/errors'
import { useSignedIn } from '../session/session'

const DOSSIER_NOTES: Record<Exclude<DriverProfile['dossierStatus'], 'APPROVED'>, string> = {
  INCOMPLETE: 'Votre dossier est incomplet. Transmettez vos documents à la coopérative.',
  IN_REVIEW: 'La coopérative vérifie votre dossier. Vous pourrez prendre des courses ensuite.',
  SUSPENDED: 'Votre compte est suspendu. Contactez la coopérative pour en savoir plus.',
}

export function DutyPanel({ profile }: { profile: DriverProfile }) {
  const { api, demoExpiresAt } = useSignedIn()
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['shift'] })
  const availability = useMutation({
    mutationFn: (status: 'AVAILABLE' | 'OFFLINE') => api.drivers.setAvailability(status),
    onSettled: refresh,
  })
  const testRide = useMutation({ mutationFn: () => api.demo.testRide(), onSettled: refresh })

  if (profile.dossierStatus !== 'APPROVED') {
    return (
      <View style={styles.panel}>
        <Text variant="title" weight="semibold">
          Service indisponible
        </Text>
        <Text tone="muted">{DOSSIER_NOTES[profile.dossierStatus]}</Text>
      </View>
    )
  }

  const onDuty = profile.availability === 'AVAILABLE'
  const error = availability.error ?? testRide.error

  return (
    <View style={styles.panel}>
      <View style={styles.heading}>
        <Text variant="title" weight="semibold">
          {onDuty ? 'En service' : 'Hors service'}
        </Text>
        <Text tone="muted">
          {onDuty
            ? 'Les courses proches vous sont proposées automatiquement, à tour de rôle avec vos collègues.'
            : 'Passez en service pour recevoir les courses autour de vous.'}
        </Text>
      </View>
      {onDuty && demoExpiresAt ? (
        <View style={styles.heading}>
          <Button
            label="Recevoir une course d’essai"
            variant="accent"
            wide
            busy={testRide.isPending}
            onPress={() => testRide.mutate()}
          />
          <Text variant="caption" tone="muted">
            Un client fictif vous attend à quelques rues, la course vous est proposée en premier.
          </Text>
        </View>
      ) : null}
      {error ? (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {messageOf(error)}
        </Text>
      ) : null}
      <Button
        label={onDuty ? 'Terminer le service' : 'Passer en service'}
        variant={onDuty ? 'secondary' : 'primary'}
        wide
        busy={availability.isPending}
        onPress={() => availability.mutate(onDuty ? 'OFFLINE' : 'AVAILABLE')}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  panel: { gap: space.lg },
  heading: { gap: space.sm },
})
