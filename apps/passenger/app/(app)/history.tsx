import { radius, space } from '@cab/design-tokens'
import { StatusPill, Text, useTheme } from '@cab/ui'
import { formatCents, formatCentsRange, formatDayAndClock } from '@cab/utils'
import { useInfiniteQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native'
import { messageOf } from '../../src/lib/errors'
import { useSignedIn } from '../../src/session/session'

export default function HistoryScreen() {
  const { api, cooperative } = useSignedIn()
  const { colors } = useTheme()
  const bookings = useInfiniteQuery({
    queryKey: ['bookings', 'history'],
    queryFn: ({ pageParam }) => api.bookings.mine(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
  const items = bookings.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(booking) => booking.id}
      onEndReached={() => {
        if (bookings.hasNextPage && !bookings.isFetchingNextPage) void bookings.fetchNextPage()
      }}
      ListEmptyComponent={
        bookings.isPending ? (
          <ActivityIndicator style={styles.empty} />
        ) : (
          <Text tone="muted" style={styles.empty}>
            {bookings.isError
              ? messageOf(bookings.error)
              : 'Vos courses apparaîtront ici après votre première commande.'}
          </Text>
        )
      }
      ListFooterComponent={bookings.isFetchingNextPage ? <ActivityIndicator /> : null}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/ride/${item.id}`)}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: pressed ? colors.surface : colors.background },
          ]}
        >
          <View style={styles.top}>
            <Text variant="caption" tone="muted" tabular>
              {formatDayAndClock(item.scheduledAt ?? item.createdAt, cooperative.timeZone)}
            </Text>
            <Text weight="semibold" tabular>
              {item.finalFareCents !== null
                ? formatCents(item.finalFareCents)
                : formatCentsRange(item.fareMinCents, item.fareMaxCents)}
            </Text>
          </View>
          <Text weight="medium" numberOfLines={1}>
            {item.pickup.label} vers {item.dropoff.label}
          </Text>
          <StatusPill status={item.status} />
        </Pressable>
      )}
    />
  )
}

const styles = StyleSheet.create({
  list: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    padding: space.sm,
    gap: space.xxs,
  },
  row: { padding: space.md, borderRadius: radius.lg, gap: space.sm },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  empty: { padding: space.xl, textAlign: 'center' },
})
