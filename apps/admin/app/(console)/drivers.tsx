import type { AdminDriver } from '@cab/api-client'
import { radius, space } from '@cab/design-tokens'
import type { DocumentType } from '@cab/types'
import { Button, ChoiceChips, Field, Text, useTheme } from '@cab/ui'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { Empty, Figure, Panel } from '../../src/console/panel'
import { useFleet } from '../../src/console/use-console-data'
import { messageOf } from '../../src/lib/errors'
import { formatDay } from '../../src/lib/format'
import { useSignedIn } from '../../src/session/session'

type Filter = 'all' | 'duty' | 'review' | 'documents' | 'suspended'

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: 'all', label: 'Tous' },
  { value: 'duty', label: 'En service' },
  { value: 'review', label: 'Dossiers à valider' },
  { value: 'documents', label: 'Pièces à renouveler' },
  { value: 'suspended', label: 'Suspendus' },
]

const DOSSIER_LABELS: Record<AdminDriver['dossierStatus'], string> = {
  INCOMPLETE: 'Dossier incomplet',
  IN_REVIEW: 'À valider',
  APPROVED: 'Validé',
  SUSPENDED: 'Suspendu',
}

const AVAILABILITY_LABELS: Record<AdminDriver['availability'], string> = {
  AVAILABLE: 'Libre',
  BUSY: 'En course',
  PAUSED: 'En pause',
  OFFLINE: 'Hors service',
}

const DOCUMENT_LABELS: Record<DocumentType, string> = {
  IDENTITY: 'Pièce d’identité',
  DRIVING_LICENCE: 'Permis de conduire',
  TAXI_CARD: 'Carte professionnelle',
  PARKING_PERMIT: 'Autorisation de stationnement',
  INSURANCE: 'Assurance',
  REGISTRATION: 'Carte grise',
  COMPANY_PROOF: 'Justificatif d’entreprise',
}

function matches(driver: AdminDriver, filter: Filter) {
  switch (filter) {
    case 'duty':
      return driver.online && driver.availability !== 'OFFLINE'
    case 'review':
      return driver.dossierStatus === 'IN_REVIEW' || driver.dossierStatus === 'INCOMPLETE'
    case 'documents':
      return driver.expiringDocuments.length > 0
    case 'suspended':
      return driver.dossierStatus === 'SUSPENDED'
    default:
      return true
  }
}

function DriverRow({ driver, wide }: { driver: AdminDriver; wide: boolean }) {
  const { api, can, cooperative } = useSignedIn()
  const { colors } = useTheme()
  const queryClient = useQueryClient()
  const [suspending, setSuspending] = useState(false)
  const [reason, setReason] = useState('')

  const review = useMutation({
    mutationFn: (action: 'approve' | 'suspend') =>
      action === 'approve'
        ? api.admin.approve(driver.id)
        : api.admin.suspend(driver.id, reason.trim()),
    onSuccess: async () => {
      setSuspending(false)
      setReason('')
      await queryClient.invalidateQueries({ queryKey: ['admin', 'drivers'] })
    },
  })

  const onDuty = driver.online && driver.availability !== 'OFFLINE'
  const dossierTone =
    driver.dossierStatus === 'APPROVED'
      ? 'default'
      : driver.dossierStatus === 'SUSPENDED'
        ? 'danger'
        : 'accent'

  return (
    <View style={[styles.row, { borderColor: colors.border }]}>
      <View style={[styles.cells, wide && styles.cellsWide]}>
        <View style={styles.name}>
          <Text weight="medium">
            {driver.firstName} {driver.lastName}
          </Text>
          <Text variant="caption" tone="faint">
            {driver.plate ?? 'Aucun véhicule actif'}
            {driver.isSimulated ? ', simulé par la démo' : ''}
          </Text>
        </View>
        <Text tone={dossierTone} style={styles.cell}>
          {DOSSIER_LABELS[driver.dossierStatus]}
        </Text>
        <View style={[styles.cell, styles.availability]}>
          <View
            style={[styles.dot, { backgroundColor: onDuty ? colors.success : colors.textFaint }]}
          />
          <Text tone={onDuty ? 'default' : 'muted'}>
            {onDuty ? AVAILABILITY_LABELS[driver.availability] : 'Hors service'}
          </Text>
        </View>
        <View style={styles.documents}>
          {driver.expiringDocuments.length === 0 ? (
            <Text tone="faint">À jour</Text>
          ) : (
            driver.expiringDocuments.map((document) => (
              <Text
                key={document.type}
                variant="caption"
                tone={document.expired ? 'danger' : 'accent'}
              >
                {DOCUMENT_LABELS[document.type as DocumentType] ?? document.type}
                {document.expired ? ', expiré le ' : ', expire le '}
                {formatDay(document.expiresAt, cooperative.timeZone)}
              </Text>
            ))
          )}
        </View>
        {can('drivers:review') ? (
          <View style={styles.actions}>
            {driver.dossierStatus !== 'APPROVED' ? (
              <Button
                label="Valider"
                variant="secondary"
                busy={review.isPending && review.variables === 'approve'}
                onPress={() => review.mutate('approve')}
              />
            ) : !suspending ? (
              <Button label="Suspendre" variant="danger" onPress={() => setSuspending(true)} />
            ) : null}
          </View>
        ) : null}
      </View>
      {suspending ? (
        <View style={styles.suspend}>
          <View style={styles.grow}>
            <Field
              label={`Motif de la suspension de ${driver.firstName}`}
              value={reason}
              onChangeText={setReason}
              maxLength={280}
              autoFocus
            />
          </View>
          <Button
            label="Suspendre"
            variant="danger"
            busy={review.isPending}
            disabled={reason.trim().length < 3}
            onPress={() => review.mutate('suspend')}
          />
          <Button label="Annuler" variant="quiet" onPress={() => setSuspending(false)} />
        </View>
      ) : null}
      {review.isError ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {messageOf(review.error)}
        </Text>
      ) : null}
    </View>
  )
}

export default function Drivers() {
  const { width } = useWindowDimensions()
  const wide = width >= 900
  const fleet = useFleet()
  const [filter, setFilter] = useState<Filter>('all')
  const drivers = fleet.data ?? []
  const shown = drivers.filter((driver) => matches(driver, filter))

  const approved = drivers.filter((driver) => driver.dossierStatus === 'APPROVED').length
  const onDuty = drivers.filter((driver) => driver.online && driver.availability !== 'OFFLINE')
  const expiring = drivers.filter((driver) => driver.expiringDocuments.length > 0).length

  return (
    <ScrollView contentContainerStyle={[styles.page, wide && styles.pageWide]}>
      <Panel style={styles.figures}>
        <Figure
          label="Chauffeurs validés"
          value={String(approved)}
          detail={`sur ${drivers.length}`}
        />
        <Figure
          label="En service"
          value={String(onDuty.length)}
          detail={`${onDuty.filter((driver) => driver.availability === 'BUSY').length} en course`}
        />
        <Figure label="Pièces à renouveler" value={String(expiring)} detail="sous 30 jours" />
      </Panel>
      <Panel title="Chauffeurs">
        <ChoiceChips
          label="Filtrer les chauffeurs"
          options={FILTERS}
          value={filter}
          onChange={setFilter}
        />
        {fleet.isPending ? (
          <Empty>Chargement des chauffeurs…</Empty>
        ) : shown.length === 0 ? (
          <Empty>Aucun chauffeur pour ce filtre.</Empty>
        ) : (
          <View>
            {shown.map((driver) => (
              <DriverRow key={driver.id} driver={driver} wide={wide} />
            ))}
          </View>
        )}
      </Panel>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { padding: space.lg, gap: space.lg },
  pageWide: { padding: space.xl },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xl },
  row: { gap: space.md, paddingVertical: space.md, borderTopWidth: 1 },
  cells: { gap: space.sm },
  cellsWide: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  name: { flex: 1.6, gap: space.xxs },
  cell: { flex: 1 },
  availability: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  documents: { flex: 1.8, gap: space.xxs },
  actions: { minWidth: 120, alignItems: 'flex-end' },
  suspend: { flexDirection: 'row', alignItems: 'flex-end', flexWrap: 'wrap', gap: space.sm },
  grow: { flexGrow: 1, flexBasis: 240 },
})
