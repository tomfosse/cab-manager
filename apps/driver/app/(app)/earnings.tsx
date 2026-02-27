import { radius, space } from '@cab/design-tokens'
import { ChoiceChips, Text, useTheme } from '@cab/ui'
import { formatCents } from '@cab/utils'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native'
import { messageOf } from '../../src/lib/errors'
import { useSignedIn } from '../../src/session/session'

const PERIODS = [
  { value: '7', label: '7 jours' },
  { value: '30', label: '30 jours' },
] as const

const dayFormat = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})

export default function EarningsScreen() {
  const { api } = useSignedIn()
  const { colors } = useTheme()
  const [period, setPeriod] = useState<(typeof PERIODS)[number]['value']>('7')
  const earnings = useQuery({
    queryKey: ['earnings', period],
    queryFn: () => api.drivers.earnings(Number(period)),
  })
  const days = (earnings.data?.days ?? []).filter((day) => day.rides > 0).toReversed()

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <ChoiceChips label="Période" options={PERIODS} value={period} onChange={setPeriod} />
      {earnings.isPending ? (
        <ActivityIndicator />
      ) : earnings.isError ? (
        <Text tone="danger">{messageOf(earnings.error)}</Text>
      ) : (
        <>
          <View style={styles.total}>
            <Text variant="caption" tone="muted">
              Gagné sur {period} jours, commission de la coopérative déduite
            </Text>
            <Text variant="display" weight="semibold" tabular>
              {formatCents(earnings.data.totalCents)}
            </Text>
            <Text tone="muted" tabular>
              {earnings.data.rides} course{earnings.data.rides > 1 ? 's' : ''}
            </Text>
          </View>
          <View style={[styles.list, { backgroundColor: colors.surface }]}>
            {days.length === 0 ? (
              <Text tone="muted">Aucune course terminée sur cette période.</Text>
            ) : (
              days.map((day) => (
                <View key={day.date} style={styles.row}>
                  <View>
                    <Text weight="medium">{dayFormat.format(new Date(day.date))}</Text>
                    <Text variant="caption" tone="muted" tabular>
                      {day.rides} course{day.rides > 1 ? 's' : ''}
                    </Text>
                  </View>
                  <Text weight="semibold" tabular>
                    {formatCents(day.amountCents)}
                  </Text>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    padding: space.lg,
    gap: space.xl,
  },
  total: { gap: space.xs },
  list: { borderRadius: radius.lg, padding: space.lg, gap: space.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
})
