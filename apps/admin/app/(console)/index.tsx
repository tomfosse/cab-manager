import type { AdminBooking, AdminDriver } from '@cab/api-client'
import { palette, radius, space } from '@cab/design-tokens'
import { FleetMap, type FleetVehicle } from '@cab/maps'
import { Button, Text, useTheme } from '@cab/ui'
import { formatCents } from '@cab/utils'
import { Phone } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { BookingDetail } from '../../src/bookings/booking-detail'
import { BookingRow } from '../../src/bookings/booking-row'
import { Empty, Figure, Panel } from '../../src/console/panel'
import { useAnalytics, useFleet, useLiveBookings } from '../../src/console/use-console-data'
import { config } from '../../src/config'
import { formatMinutes } from '../../src/lib/format'
import { PhoneBooking } from '../../src/phone/phone-booking'
import { useSignedIn } from '../../src/session/session'

type Side =
  | { kind: 'queue' }
  | { kind: 'booking'; id: string }
  | { kind: 'driver'; id: string }
  | { kind: 'phone' }

const AVAILABILITY_LABELS = {
  AVAILABLE: 'Libre',
  BUSY: 'En course',
  PAUSED: 'En pause',
  OFFLINE: 'Hors service',
} as const

function vehiclesOf(drivers: readonly AdminDriver[]): FleetVehicle[] {
  return drivers.flatMap((driver) =>
    driver.position && driver.online && driver.availability !== 'OFFLINE'
      ? [
          {
            id: driver.id,
            position: driver.position,
            heading: driver.position.heading,
            busy: driver.availability === 'BUSY',
          },
        ]
      : [],
  )
}

function Legend() {
  const { colors } = useTheme()
  return (
    <View style={[styles.legend, { backgroundColor: colors.background }]}>
      <View style={styles.legendItem}>
        <View style={[styles.swatch, { backgroundColor: palette.taxi }]} />
        <Text variant="caption">Libre</Text>
      </View>
      <View style={styles.legendItem}>
        <View
          style={[
            styles.swatch,
            styles.round,
            { backgroundColor: palette.anthracite, borderColor: colors.text, borderWidth: 1 },
          ]}
        />
        <Text variant="caption">En course</Text>
      </View>
      <View style={styles.legendItem}>
        <View style={[styles.swatch, styles.round, { backgroundColor: palette.taxiDeep }]} />
        <Text variant="caption">Client en attente</Text>
      </View>
    </View>
  )
}

function DriverCard({ driver, onClose }: { driver: AdminDriver; onClose: () => void }) {
  return (
    <View style={styles.stack}>
      <View style={styles.row}>
        <View style={styles.grow}>
          <Text variant="title" weight="semibold">
            {driver.firstName} {driver.lastName}
          </Text>
          <Text variant="caption" tone="muted">
            {driver.plate ?? 'Aucun véhicule actif'}
          </Text>
        </View>
        <Button label="Fermer" variant="quiet" onPress={onClose} />
      </View>
      <Text>{AVAILABILITY_LABELS[driver.availability]}</Text>
      {driver.isSimulated ? (
        <Text variant="caption" tone="faint">
          Chauffeur simulé par la démo
        </Text>
      ) : null}
    </View>
  )
}

export default function Regulation() {
  const { can, cooperative } = useSignedIn()
  const { colors } = useTheme()
  const { width } = useWindowDimensions()
  const wide = width >= 1100
  const fleet = useFleet()
  const live = useLiveBookings()
  const today = useAnalytics(1)
  const [side, setSide] = useState<Side>({ kind: 'queue' })

  const drivers = useMemo(() => fleet.data ?? [], [fleet.data])
  const vehicles = useMemo(() => vehiclesOf(drivers), [drivers])
  const waiting = live.data?.waiting ?? []
  const moving = live.data?.moving ?? []
  const waitingSpots = useMemo(
    () =>
      (live.data?.waiting ?? [])
        .filter((booking) => booking.status !== 'NO_DRIVER')
        .map((booking) => ({ id: booking.id, position: booking.pickup.position })),
    [live.data],
  )

  const selected: AdminBooking | null =
    side.kind === 'booking'
      ? (live.data?.all.find((booking) => booking.id === side.id) ?? null)
      : null
  const selectedDriver =
    side.kind === 'driver' ? (drivers.find((driver) => driver.id === side.id) ?? null) : null
  const focus = selected
    ? {
        id: selected.id,
        pickup: selected.pickup.position,
        dropoff: selected.dropoff.position,
        route: selected.approach ?? selected.route,
      }
    : null

  const onDuty = vehicles.length
  const busy = vehicles.filter((vehicle) => vehicle.busy).length
  const stats = today.data

  function selectVehicle(driverId: string) {
    const ride = moving.find((booking) => booking.driverId === driverId)
    setSide(ride ? { kind: 'booking', id: ride.id } : { kind: 'driver', id: driverId })
  }

  const queue = (
    <>
      <Panel
        title="À attribuer"
        aside={
          <Text variant="caption" tone="muted" tabular>
            {waiting.length}
          </Text>
        }
      >
        {waiting.length === 0 ? (
          <Empty>Aucune course en attente d’un taxi.</Empty>
        ) : (
          <View style={styles.list}>
            {waiting.map((booking) => (
              <BookingRow
                key={booking.id}
                booking={booking}
                selected={false}
                onPress={() => setSide({ kind: 'booking', id: booking.id })}
              />
            ))}
          </View>
        )}
      </Panel>
      <Panel
        title="En cours"
        aside={
          <Text variant="caption" tone="muted" tabular>
            {moving.length}
          </Text>
        }
      >
        {moving.length === 0 ? (
          <Empty>Aucun taxi en course en ce moment.</Empty>
        ) : (
          <View style={styles.list}>
            {moving.map((booking) => (
              <BookingRow
                key={booking.id}
                booking={booking}
                selected={false}
                onPress={() => setSide({ kind: 'booking', id: booking.id })}
              />
            ))}
          </View>
        )}
      </Panel>
    </>
  )

  const close = () => setSide({ kind: 'queue' })

  const Page = wide ? View : ScrollView
  return (
    <Page
      style={[styles.screen, wide && styles.page, wide && styles.pageWide]}
      contentContainerStyle={wide ? undefined : styles.page}
    >
      <Panel style={styles.figures}>
        <Figure
          label="Courses sur 24 h"
          value={stats ? String(stats.bookings) : '–'}
          detail={stats ? `${stats.byStatus.COMPLETED ?? 0} terminées` : undefined}
        />
        <Figure label="En attente d’un taxi" value={String(waitingSpots.length)} />
        <Figure label="Taxis en service" value={String(onDuty)} detail={`${busy} en course`} />
        <Figure label="Encaissé sur 24 h" value={stats ? formatCents(stats.capturedCents) : '–'} />
        <Figure
          label="Approche médiane"
          value={stats ? formatMinutes(stats.approachSeconds.p50) : '–'}
          detail="de l’acceptation à l’arrivée"
        />
      </Panel>

      <View style={[styles.columns, wide && styles.columnsWide]}>
        <View style={[styles.map, wide ? styles.mapWide : styles.mapNarrow]}>
          <FleetMap
            styleUrl={config.mapStyleUrl}
            center={cooperative.center}
            area={cooperative.serviceArea}
            vehicles={vehicles}
            waiting={waitingSpots}
            focus={focus}
            onSelectVehicle={selectVehicle}
          />
          <Legend />
        </View>

        <View style={[styles.side, wide && styles.sideWide]}>
          {can('bookings:assign') && side.kind !== 'phone' ? (
            <Button
              label="Nouvelle réservation téléphonique"
              wide
              icon={<Phone size={18} color={colors.onPrimary} />}
              onPress={() => setSide({ kind: 'phone' })}
            />
          ) : null}
          <ScrollView style={styles.sideScroll} contentContainerStyle={styles.sideContent}>
            {side.kind === 'phone' ? (
              <Panel>
                <PhoneBooking
                  onCreated={(booking) => setSide({ kind: 'booking', id: booking.id })}
                  onCancel={close}
                />
              </Panel>
            ) : selected ? (
              <Panel>
                <BookingDetail booking={selected} onClose={close} />
              </Panel>
            ) : selectedDriver ? (
              <Panel>
                <DriverCard driver={selectedDriver} onClose={close} />
              </Panel>
            ) : (
              queue
            )}
          </ScrollView>
        </View>
      </View>
    </Page>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  page: { padding: space.lg, gap: space.lg },
  pageWide: { padding: space.xl },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xl },
  columns: { gap: space.lg },
  columnsWide: { flex: 1, flexDirection: 'row', minHeight: 0 },
  map: { borderRadius: radius.lg, overflow: 'hidden' },
  mapWide: { flex: 1 },
  mapNarrow: { height: 360 },
  legend: {
    position: 'absolute',
    left: space.md,
    bottom: space.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  round: { borderRadius: 5 },
  side: { gap: space.md },
  sideWide: { width: 400 },
  sideScroll: { flex: 1 },
  sideContent: { gap: space.lg },
  list: { gap: space.xxs },
  stack: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  grow: { flex: 1, gap: space.xxs },
})
