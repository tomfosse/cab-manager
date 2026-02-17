import { radius, space } from '@cab/design-tokens'
import type { RideStatus } from '@cab/types'
import { StyleSheet, View } from 'react-native'
import { Text } from './text'
import { useTheme } from './theme'

export const STATUS_LABELS: Record<RideStatus, string> = {
  REQUESTED: 'Demande envoyée',
  SCHEDULED: 'Programmée',
  SEARCHING: 'Recherche d’un taxi',
  ACCEPTED: 'Taxi attribué',
  DRIVER_EN_ROUTE: 'Taxi en route',
  DRIVER_ARRIVED: 'Taxi arrivé',
  IN_PROGRESS: 'En course',
  COMPLETED: 'Terminée',
  CANCELLED: 'Annulée',
  NO_DRIVER: 'Aucun taxi disponible',
  NO_SHOW: 'Passager absent',
  INTERRUPTED: 'Interrompue',
}

export function StatusPill({ status }: { status: RideStatus }) {
  const { colors } = useTheme()
  const tone =
    status === 'COMPLETED'
      ? colors.success
      : ['CANCELLED', 'NO_DRIVER', 'NO_SHOW', 'INTERRUPTED'].includes(status)
        ? colors.danger
        : colors.accentText
  return (
    <View style={[styles.pill, { backgroundColor: colors.surface }]}>
      <View style={[styles.dot, { backgroundColor: tone }]} />
      <Text variant="caption" weight="medium">
        {STATUS_LABELS[status]}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.xs + 2,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
})
