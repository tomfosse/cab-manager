import type { Analytics } from '@cab/api-client'
import { radius, space } from '@cab/design-tokens'
import type { RideStatus } from '@cab/types'
import { Button, ChoiceChips, STATUS_LABELS, Text, useTheme } from '@cab/ui'
import { formatCents } from '@cab/utils'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { Empty, Figure, Panel } from '../../src/console/panel'
import { useAnalytics } from '../../src/console/use-console-data'
import { saveTextFile } from '../../src/lib/download'
import { messageOf } from '../../src/lib/errors'
import { formatDay, formatMinutes, formatRate } from '../../src/lib/format'
import { useSignedIn } from '../../src/session/session'

const PERIODS = [
  { value: '7', label: '7 jours' },
  { value: '30', label: '30 jours' },
  { value: '90', label: '90 jours' },
] as const

const AUDIT_LABELS: Record<string, string> = {
  'dispatch.manual_assignment': 'Attribution manuelle',
  'driver.approved': 'Dossier validé',
  'driver.suspended': 'Chauffeur suspendu',
  'ride.start_without_pin': 'Course démarrée sans code',
  'safety.incident': 'Alerte de sécurité',
  'support.status_changed': 'Demande de support mise à jour',
  'account.erased': 'Compte supprimé',
}

function StatusBreakdown({ stats }: { stats: Analytics }) {
  const { colors } = useTheme()
  const rows = (Object.entries(stats.byStatus) as [RideStatus, number][])
    .filter(([, count]) => count > 0)
    .toSorted(([, left], [, right]) => right - left)
  const largest = rows[0]?.[1] ?? 0
  if (rows.length === 0) return <Empty>Aucune course sur la période.</Empty>
  return (
    <View style={styles.bars}>
      {rows.map(([status, count]) => (
        <View key={status} style={styles.barRow}>
          <Text style={styles.barLabel} numberOfLines={1}>
            {STATUS_LABELS[status]}
          </Text>
          <View style={[styles.track, { backgroundColor: colors.surface }]}>
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.max(4, (count / largest) * 100)}%`,
                  backgroundColor: status === 'COMPLETED' ? colors.accent : colors.textFaint,
                },
              ]}
            />
          </View>
          <Text tabular style={styles.barCount}>
            {count}
          </Text>
        </View>
      ))}
    </View>
  )
}

function Fairness({ stats }: { stats: Analytics }) {
  const { drivers, fewestRides, mostRides } = stats.fairness
  if (drivers === 0 || fewestRides === null || mostRides === null) {
    return <Empty>Pas encore de course terminée sur la période.</Empty>
  }
  const gap = mostRides - fewestRides
  return (
    <View style={styles.stack}>
      <View style={styles.figures}>
        <Figure label="Chauffeurs ayant roulé" value={String(drivers)} />
        <Figure label="Le moins servi" value={`${fewestRides}`} detail="courses terminées" />
        <Figure label="Le plus servi" value={`${mostRides}`} detail="courses terminées" />
      </View>
      <Text tone="muted">
        {gap <= 1
          ? 'Les courses sont réparties de façon équilibrée entre les chauffeurs.'
          : `Écart de ${gap} courses entre le chauffeur le moins servi et le plus servi.`}
      </Text>
    </View>
  )
}

function AuditTrail() {
  const { api, cooperative } = useSignedIn()
  const audit = useQuery({ queryKey: ['admin', 'audit'], queryFn: () => api.admin.audit(30) })
  const entries = audit.data ?? []
  if (audit.isPending) return <Empty>Chargement de l’historique…</Empty>
  if (entries.length === 0) {
    return (
      <Empty>
        Aucune action enregistrée. Les attributions manuelles et les décisions sur les dossiers
        apparaissent ici.
      </Empty>
    )
  }
  return (
    <View style={styles.audit}>
      {entries.map((entry) => (
        <View key={entry.id} style={styles.auditRow}>
          <Text variant="caption" tone="faint" tabular style={styles.auditTime}>
            {formatDay(entry.createdAt, cooperative.timeZone)}
          </Text>
          <View style={styles.grow}>
            <Text weight="medium">{AUDIT_LABELS[entry.action] ?? entry.action}</Text>
            {entry.reason ? (
              <Text variant="caption" tone="muted">
                {entry.reason}
              </Text>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  )
}

export default function Reports() {
  const { api, can } = useSignedIn()
  const { width } = useWindowDimensions()
  const wide = width >= 1100
  const [period, setPeriod] = useState<(typeof PERIODS)[number]['value']>('7')
  const days = Number(period)
  const analytics = useAnalytics(days)
  const stats = analytics.data

  const exportLedger = useMutation({
    mutationFn: async () => {
      const csv = await api.admin.ledgerCsv(days)
      if (!saveTextFile(`journal-${days}-jours.csv`, csv)) {
        throw new Error('L’export est disponible depuis la version web de la régulation')
      }
    },
  })

  return (
    <ScrollView contentContainerStyle={[styles.page, wide && styles.pageWide]}>
      <View style={styles.toolbar}>
        <ChoiceChips label="Période" options={PERIODS} value={period} onChange={setPeriod} />
        {can('finance:read') ? (
          <View style={styles.export}>
            <Button
              label="Exporter le journal comptable"
              variant="secondary"
              busy={exportLedger.isPending}
              onPress={() => exportLedger.mutate()}
            />
            {exportLedger.isError ? (
              <Text variant="caption" tone="danger">
                {messageOf(exportLedger.error)}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>

      <Panel style={styles.figures}>
        <Figure label="Courses" value={stats ? String(stats.bookings) : '–'} />
        <Figure
          label="Taux d’attribution"
          value={stats ? formatRate(stats.assignmentRate) : '–'}
          detail="courses confiées à un taxi"
        />
        <Figure
          label="Taux d’annulation"
          value={stats ? formatRate(stats.cancellationRate) : '–'}
        />
        <Figure label="Encaissé" value={stats ? formatCents(stats.capturedCents) : '–'} />
        <Figure
          label="Approche"
          value={stats ? formatMinutes(stats.approachSeconds.p50) : '–'}
          detail={
            stats ? `95 % sous ${formatMinutes(stats.approachSeconds.p95)}` : undefined
          }
        />
      </Panel>

      <View style={[styles.columns, wide && styles.columnsWide]}>
        <View style={[styles.column, wide && styles.mainColumn]}>
          <Panel title="Courses par statut">
            {stats ? <StatusBreakdown stats={stats} /> : <Empty>Chargement…</Empty>}
          </Panel>
          <Panel title="Répartition entre chauffeurs">
            {stats ? <Fairness stats={stats} /> : <Empty>Chargement…</Empty>}
          </Panel>
        </View>
        {can('settings:manage') ? (
          <View style={[styles.column, wide && styles.sideColumn]}>
            <Panel title="Historique des décisions">
              <AuditTrail />
            </Panel>
          </View>
        ) : null}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { padding: space.lg, gap: space.lg },
  pageWide: { padding: space.xl },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  export: { alignItems: 'flex-end', gap: space.xs },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xl },
  columns: { gap: space.lg },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { gap: space.lg },
  mainColumn: { flex: 1.6 },
  sideColumn: { flex: 1 },
  stack: { gap: space.md },
  bars: { gap: space.sm },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  barLabel: { width: 170 },
  track: { flex: 1, height: 10, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  barCount: { width: 40, textAlign: 'right' },
  audit: { gap: space.md },
  auditRow: { flexDirection: 'row', gap: space.md },
  auditTime: { width: 110, paddingTop: 2 },
  grow: { flex: 1, gap: space.xxs },
})
