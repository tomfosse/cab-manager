import type { AdminBooking, AdminDriver } from '@cab/api-client'
import { radius, space } from '@cab/design-tokens'
import { Button, ChoiceChips, Field, Text, useTheme } from '@cab/ui'
import { distanceMeters } from '@cab/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useFleet } from '../console/use-console-data'
import { messageOf } from '../lib/errors'
import { isHovered } from '../lib/hover'
import { useSignedIn } from '../session/session'

const SHOWN_DRIVERS = 6

const REASONS = [
  { value: 'closest', label: 'Taxi le plus proche' },
  { value: 'asked', label: 'Demandé par le client' },
  { value: 'equipment', label: 'Équipement adapté' },
] as const

const REASON_TEXT = {
  closest: 'Taxi le plus proche de la prise en charge',
  asked: 'Chauffeur demandé par le client',
  equipment: 'Véhicule équipé pour ce besoin',
} as const

function distanceLabel(meters: number) {
  return meters < 1_000
    ? `${Math.round(meters / 10) * 10} m`
    : `${(meters / 1_000).toFixed(1).replace('.', ',')} km`
}

function candidates(drivers: readonly AdminDriver[], booking: AdminBooking) {
  return drivers
    .filter(
      (driver) =>
        driver.dossierStatus === 'APPROVED' &&
        driver.availability === 'AVAILABLE' &&
        driver.online &&
        driver.position,
    )
    .map((driver) => ({
      driver,
      meters: distanceMeters(driver.position!, booking.pickup.position),
    }))
    .sort((left, right) => left.meters - right.meters)
    .slice(0, SHOWN_DRIVERS)
}

export function AssignForm({ booking, onDone }: { booking: AdminBooking; onDone: () => void }) {
  const { api } = useSignedIn()
  const { colors } = useTheme()
  const queryClient = useQueryClient()
  const fleet = useFleet()
  const [driverId, setDriverId] = useState<string | null>(null)
  const [preset, setPreset] = useState<keyof typeof REASON_TEXT>('closest')
  const [reason, setReason] = useState<string>(REASON_TEXT.closest)

  const assign = useMutation({
    mutationFn: () => api.admin.assign(booking.id, { driverId: driverId!, reason: reason.trim() }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] })
      onDone()
    },
  })

  const nearby = candidates(fleet.data ?? [], booking)

  return (
    <View style={styles.form}>
      <Text weight="semibold">Attribuer à un chauffeur</Text>
      {nearby.length === 0 ? (
        <Text tone="muted">Aucun chauffeur libre et en ligne pour le moment.</Text>
      ) : (
        <View accessibilityRole="radiogroup" accessibilityLabel="Chauffeur" style={styles.list}>
          {nearby.map(({ driver, meters }) => {
            const selected = driver.id === driverId
            return (
              <Pressable
                key={driver.id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setDriverId(driver.id)}
                style={(state) => [
                  styles.option,
                  {
                    backgroundColor: selected
                      ? colors.primary
                      : isHovered(state)
                        ? colors.surface
                        : 'transparent',
                  },
                ]}
              >
                <Text
                  weight="medium"
                  style={[styles.grow, selected ? { color: colors.onPrimary } : null]}
                  numberOfLines={1}
                >
                  {driver.firstName} {driver.lastName}
                  {driver.plate ? `, ${driver.plate}` : ''}
                </Text>
                <Text
                  variant="caption"
                  tabular
                  style={{ color: selected ? colors.onPrimary : colors.textMuted }}
                >
                  à {distanceLabel(meters)}
                </Text>
              </Pressable>
            )
          })}
        </View>
      )}
      <ChoiceChips
        label="Motif"
        options={REASONS}
        value={preset}
        onChange={(value) => {
          setPreset(value)
          setReason(REASON_TEXT[value])
        }}
      />
      <Field
        label="Motif enregistré dans l’historique"
        value={reason}
        onChangeText={setReason}
        maxLength={280}
      />
      {assign.isError ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {messageOf(assign.error)}
        </Text>
      ) : null}
      <Button
        label="Attribuer la course"
        wide
        busy={assign.isPending}
        disabled={!driverId || reason.trim().length < 3}
        onPress={() => assign.mutate()}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: space.md },
  list: { gap: space.xxs },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    borderRadius: radius.sm,
  },
  grow: { flex: 1 },
})
