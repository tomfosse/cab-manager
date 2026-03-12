import type { AdminBooking } from '@cab/api-client'
import { radius, space } from '@cab/design-tokens'
import type { RideStatus } from '@cab/types'
import { Button, ChoiceChips, StatusPill, Text, useTheme } from '@cab/ui'
import { formatCents, formatCentsRange } from '@cab/utils'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { BookingDetail } from '../../src/bookings/booking-detail'
import { CHANNEL_LABELS } from '../../src/bookings/labels'
import { Empty, Panel } from '../../src/console/panel'
import { formatDay } from '../../src/lib/format'
import { isHovered } from '../../src/lib/hover'
import { useSignedIn } from '../../src/session/session'

type Filter = 'all' | RideStatus

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: 'all', label: 'Toutes' },
  { value: 'SEARCHING', label: 'Recherche' },
  { value: 'SCHEDULED', label: 'Programmées' },
  { value: 'DRIVER_EN_ROUTE', label: 'Taxi en route' },
  { value: 'IN_PROGRESS', label: 'En course' },
  { value: 'COMPLETED', label: 'Terminées' },
  { value: 'CANCELLED', label: 'Annulées' },
  { value: 'NO_DRIVER', label: 'Sans taxi' },
]

const COLUMNS = [
  { label: 'Créée', flex: 1.1 },
  { label: 'Trajet', flex: 2.6 },
  { label: 'Client', flex: 1.4 },
  { label: 'Chauffeur', flex: 1.4 },
  { label: 'Statut', flex: 1.4 },
  { label: 'Prix', flex: 1, end: true },
] as const

function priceOf(booking: AdminBooking) {
  return booking.finalFareCents !== null
    ? formatCents(booking.finalFareCents)
    : formatCentsRange(booking.fareMinCents, booking.fareMaxCents)
}

function Row({
  booking,
  selected,
  onPress,
}: {
  booking: AdminBooking
  selected: boolean
  onPress: () => void
}) {
  const { colors } = useTheme()
  const { cooperative } = useSignedIn()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={(state) => [
        styles.row,
        { backgroundColor: selected || isHovered(state) ? colors.surface : 'transparent' },
      ]}
    >
      <View style={{ flex: COLUMNS[0].flex }}>
        <Text tabular>{formatDay(booking.createdAt, cooperative.timeZone)}</Text>
        <Text variant="caption" tone="faint">
          {booking.reference}
        </Text>
      </View>
      <View style={{ flex: COLUMNS[1].flex }}>
        <Text numberOfLines={1}>{booking.pickup.label}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          vers {booking.dropoff.label}
        </Text>
      </View>
      <View style={{ flex: COLUMNS[2].flex }}>
        <Text numberOfLines={1}>{booking.customerName ?? 'Compte passager'}</Text>
        <Text variant="caption" tone="faint">
          {CHANNEL_LABELS[booking.channel]}
        </Text>
      </View>
      <Text
        numberOfLines={1}
        tone={booking.driver ? 'default' : 'faint'}
        style={{ flex: COLUMNS[3].flex }}
      >
        {booking.driver ? `${booking.driver.firstName}, ${booking.driver.vehicle.plate}` : 'Aucun'}
      </Text>
      <View style={{ flex: COLUMNS[4].flex }}>
        <StatusPill status={booking.status} />
      </View>
      <Text tabular style={[styles.end, { flex: COLUMNS[5].flex }]}>
        {priceOf(booking)}
      </Text>
    </Pressable>
  )
}

function Card({
  booking,
  selected,
  onPress,
}: {
  booking: AdminBooking
  selected: boolean
  onPress: () => void
}) {
  const { colors } = useTheme()
  const { cooperative } = useSignedIn()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.card, { backgroundColor: selected ? colors.surface : 'transparent' }]}
    >
      <View style={styles.cardLine}>
        <Text weight="medium" numberOfLines={1} style={styles.grow}>
          {booking.pickup.label}
        </Text>
        <Text tabular>{priceOf(booking)}</Text>
      </View>
      <Text variant="caption" tone="muted" numberOfLines={1}>
        vers {booking.dropoff.label}, {formatDay(booking.createdAt, cooperative.timeZone)}
      </Text>
      <StatusPill status={booking.status} />
    </Pressable>
  )
}

export default function Bookings() {
  const { api } = useSignedIn()
  const { colors } = useTheme()
  const { width } = useWindowDimensions()
  const wide = width >= 1100
  const table = width >= 820
  const [filter, setFilter] = useState<Filter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const pages = useInfiniteQuery({
    queryKey: ['admin', 'bookings', 'history', filter],
    queryFn: ({ pageParam }) =>
      api.admin.bookings(filter === 'all' ? undefined : filter, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })

  const bookings = pages.data?.pages.flatMap((page) => page.items) ?? []
  const selected = bookings.find((booking) => booking.id === selectedId) ?? null

  const list = (
    <Panel title="Courses" style={styles.listPanel}>
      <ChoiceChips
        label="Filtrer par statut"
        options={FILTERS}
        value={filter}
        onChange={(value) => {
          setFilter(value)
          setSelectedId(null)
        }}
      />
      {table ? (
        <View style={[styles.head, { borderColor: colors.border }]}>
          {COLUMNS.map((column) => (
            <Text
              key={column.label}
              variant="caption"
              tone="muted"
              style={[{ flex: column.flex }, 'end' in column ? styles.end : null]}
            >
              {column.label}
            </Text>
          ))}
        </View>
      ) : null}
      {pages.isPending ? (
        <Empty>Chargement des courses…</Empty>
      ) : bookings.length === 0 ? (
        <Empty>Aucune course pour ce filtre.</Empty>
      ) : (
        <View style={styles.rows}>
          {bookings.map((booking) =>
            table ? (
              <Row
                key={booking.id}
                booking={booking}
                selected={booking.id === selectedId}
                onPress={() => setSelectedId(booking.id)}
              />
            ) : (
              <Card
                key={booking.id}
                booking={booking}
                selected={booking.id === selectedId}
                onPress={() => setSelectedId(booking.id)}
              />
            ),
          )}
        </View>
      )}
      {pages.hasNextPage ? (
        <Button
          label="Afficher plus de courses"
          variant="secondary"
          busy={pages.isFetchingNextPage}
          onPress={() => void pages.fetchNextPage()}
        />
      ) : null}
    </Panel>
  )

  return (
    <ScrollView contentContainerStyle={[styles.page, wide && styles.pageWide]}>
      <View style={styles.grow}>{list}</View>
      {selected ? (
        <View style={wide ? styles.sideWide : undefined}>
          <Panel>
            <BookingDetail booking={selected} onClose={() => setSelectedId(null)} />
          </Panel>
        </View>
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { padding: space.lg, gap: space.lg },
  pageWide: { padding: space.xl, flexDirection: 'row', alignItems: 'flex-start' },
  grow: { flex: 1 },
  sideWide: { width: 400 },
  listPanel: { gap: space.md },
  head: {
    flexDirection: 'row',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingBottom: space.sm,
    borderBottomWidth: 1,
  },
  rows: { gap: space.xxs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    borderRadius: radius.md,
  },
  end: { textAlign: 'right' },
  card: { gap: space.xs, padding: space.md, borderRadius: radius.md },
  cardLine: { flexDirection: 'row', alignItems: 'center', gap: space.md },
})
