import { radius, space } from '@cab/design-tokens'
import type { DispatchOfferView } from '@cab/api-client'
import { Button, Text, TripLine, useTheme } from '@cab/ui'
import { formatCentsRange, formatDuration } from '@cab/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { messageOf } from '../lib/errors'
import { useSignedIn } from '../session/session'

function secondsLeft(expiresAt: string) {
  return Math.max(0, Math.round((new Date(expiresAt).getTime() - Date.now()) / 1000))
}

export function OfferPanel({ offer }: { offer: DispatchOfferView }) {
  const { api } = useSignedIn()
  const { colors } = useTheme()
  const queryClient = useQueryClient()
  const [left, setLeft] = useState(() => secondsLeft(offer.expiresAt))
  const [total] = useState(() => Math.max(secondsLeft(offer.expiresAt), 1))

  useEffect(() => {
    const timer = setInterval(() => setLeft(secondsLeft(offer.expiresAt)), 500)
    return () => clearInterval(timer)
  }, [offer.expiresAt])

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['shift'] })
  const accept = useMutation({
    mutationFn: () => api.dispatch.accept(offer.id),
    onSettled: refresh,
  })
  const decline = useMutation({
    mutationFn: () => api.dispatch.decline(offer.id),
    onSettled: refresh,
  })

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <Text variant="title" weight="semibold">
          Nouvelle course
        </Text>
        <Text weight="semibold" tabular accessibilityLiveRegion="polite">
          {left} s
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.surface }]}>
        <View
          style={[
            styles.progress,
            { backgroundColor: colors.accent, width: `${(left / total) * 100}%` },
          ]}
        />
      </View>
      <View style={styles.facts}>
        <Fact label="Prise en charge" value={`à ${formatDuration(offer.pickupEtaSeconds)}`} />
        <Fact label="Trajet" value={formatDuration(offer.rideDurationSeconds)} />
        <Fact label="Estimation" value={formatCentsRange(offer.fareMinCents, offer.fareMaxCents)} />
      </View>
      <TripLine pickup={offer.pickup} dropoff={offer.dropoff} />
      {offer.pickupNote ? <Text tone="muted">« {offer.pickupNote} »</Text> : null}
      {accept.isError ? <Text tone="danger">{messageOf(accept.error)}</Text> : null}
      <Button
        label="Accepter la course"
        variant="accent"
        wide
        busy={accept.isPending}
        disabled={left === 0 || decline.isPending}
        onPress={() => accept.mutate()}
      />
      <Button
        label="Refuser"
        variant="quiet"
        wide
        busy={decline.isPending}
        disabled={accept.isPending}
        onPress={() => decline.mutate()}
      />
    </View>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text weight="semibold" tabular>
        {value}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  panel: { gap: space.lg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  progress: { height: '100%', borderRadius: radius.pill },
  facts: { flexDirection: 'row', gap: space.lg },
  fact: { flex: 1, gap: space.xxs },
})
