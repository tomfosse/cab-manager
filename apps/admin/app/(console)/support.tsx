import type { Ticket } from '@cab/api-client'
import { space } from '@cab/design-tokens'
import { Button, ChoiceChips, Text, useTheme } from '@cab/ui'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { Empty, Panel } from '../../src/console/panel'
import { messageOf } from '../../src/lib/errors'
import { formatDay, formatSince } from '../../src/lib/format'
import { useSignedIn } from '../../src/session/session'

type Queue = 'open' | 'RESOLVED' | 'CLOSED'

const QUEUES: readonly { value: Queue; label: string }[] = [
  { value: 'open', label: 'À traiter' },
  { value: 'RESOLVED', label: 'Résolues' },
  { value: 'CLOSED', label: 'Closes' },
]

const KIND_LABELS: Record<string, string> = {
  QUESTION: 'Question',
  LOST_ITEM: 'Objet perdu',
  RIDE_ISSUE: 'Problème de course',
  PAYMENT: 'Paiement',
  SAFETY: 'Sécurité',
  DISPATCH_CONTEST: 'Contestation d’attribution',
}

const STATUS_LABELS: Record<Ticket['status'], string> = {
  OPEN: 'Nouvelle',
  IN_PROGRESS: 'En cours de traitement',
  RESOLVED: 'Résolue',
  CLOSED: 'Close',
}

const NEXT_STEP: Record<Ticket['status'], { status: Ticket['status']; label: string } | null> = {
  OPEN: { status: 'IN_PROGRESS', label: 'Prendre en charge' },
  IN_PROGRESS: { status: 'RESOLVED', label: 'Marquer comme résolue' },
  RESOLVED: { status: 'CLOSED', label: 'Clore' },
  CLOSED: null,
}

function TicketCard({ ticket }: { ticket: Ticket }) {
  const { api, cooperative } = useSignedIn()
  const { colors } = useTheme()
  const queryClient = useQueryClient()
  const [expanded, setExpanded] = useState(false)
  const next = NEXT_STEP[ticket.status]
  const urgent = ticket.kind === 'SAFETY'

  const move = useMutation({
    mutationFn: (status: Ticket['status']) => api.admin.updateTicket(ticket.id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'tickets'] }),
  })

  const contact = [ticket.user?.displayName, ticket.user?.phone ?? ticket.user?.email]
    .filter(Boolean)
    .join(', ')

  return (
    <View style={[styles.ticket, { borderColor: colors.border }]}>
      <View style={styles.line}>
        <Text variant="caption" weight="semibold" tone={urgent ? 'danger' : 'accent'}>
          {KIND_LABELS[ticket.kind] ?? ticket.kind}
        </Text>
        <Text variant="caption" tone="faint" tabular>
          {STATUS_LABELS[ticket.status]}, {formatSince(ticket.createdAt)}
        </Text>
      </View>
      <Text weight="semibold">{ticket.subject}</Text>
      <Text tone="muted" numberOfLines={expanded ? undefined : 3}>
        {ticket.body}
      </Text>
      <Text variant="caption" tone="faint">
        {contact || 'Contact non renseigné'}, reçue le{' '}
        {formatDay(ticket.createdAt, cooperative.timeZone)}
      </Text>
      {move.isError ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {messageOf(move.error)}
        </Text>
      ) : null}
      <View style={styles.actions}>
        {next ? (
          <Button
            label={next.label}
            variant={ticket.status === 'OPEN' ? 'primary' : 'secondary'}
            busy={move.isPending}
            onPress={() => move.mutate(next.status)}
          />
        ) : null}
        {ticket.status === 'RESOLVED' || ticket.status === 'CLOSED' ? (
          <Button label="Rouvrir" variant="quiet" onPress={() => move.mutate('OPEN')} />
        ) : null}
        {ticket.body.length > 180 ? (
          <Button
            label={expanded ? 'Réduire' : 'Lire la suite'}
            variant="quiet"
            onPress={() => setExpanded((current) => !current)}
          />
        ) : null}
      </View>
    </View>
  )
}

export default function Support() {
  const { api } = useSignedIn()
  const { width } = useWindowDimensions()
  const [queue, setQueue] = useState<Queue>('open')

  const tickets = useQuery({
    queryKey: ['admin', 'tickets', queue],
    queryFn: () => api.admin.tickets(queue === 'open' ? undefined : queue),
    refetchInterval: 30_000,
  })

  const items = tickets.data ?? []
  return (
    <ScrollView contentContainerStyle={[styles.page, width >= 900 && styles.pageWide]}>
      <Panel
        title="Demandes des clients et des chauffeurs"
        aside={
          <Text variant="caption" tone="muted" tabular>
            {items.length}
          </Text>
        }
        style={styles.panel}
      >
        <ChoiceChips label="File de demandes" options={QUEUES} value={queue} onChange={setQueue} />
        {tickets.isPending ? (
          <Empty>Chargement des demandes…</Empty>
        ) : items.length === 0 ? (
          <Empty>
            {queue === 'open'
              ? 'Aucune demande à traiter. Les messages envoyés depuis les applications arrivent ici, les alertes de sécurité en premier.'
              : 'Aucune demande dans cette file.'}
          </Empty>
        ) : (
          <View>
            {items.map((ticket) => (
              <TicketCard key={ticket.id} ticket={ticket} />
            ))}
          </View>
        )}
      </Panel>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { padding: space.lg },
  pageWide: { padding: space.xl },
  panel: { maxWidth: 880, width: '100%', alignSelf: 'center' },
  ticket: { gap: space.sm, paddingVertical: space.lg, borderTopWidth: 1 },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
})
