import { radius, space } from '@cab/design-tokens'
import type { Permission } from '@cab/types'
import { Text, useTheme } from '@cab/ui'
import { Link, usePathname } from 'expo-router'
import { LogOut } from 'lucide-react-native'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { formatClock } from '../lib/format'
import { isHovered } from '../lib/hover'
import { useSignedIn } from '../session/session'

const SECTIONS = [
  { href: '/', label: 'Régulation', permission: 'bookings:read-all' },
  { href: '/bookings', label: 'Courses', permission: 'bookings:read-all' },
  { href: '/drivers', label: 'Chauffeurs', permission: 'bookings:read-all' },
  { href: '/support', label: 'Support', permission: 'support:handle' },
  { href: '/reports', label: 'Rapports', permission: 'analytics:read' },
] as const satisfies readonly { href: string; label: string; permission: Permission }[]

export function TopBar() {
  const { colors } = useTheme()
  const { cooperative, profile, demoExpiresAt, can, signOut } = useSignedIn()
  const pathname = usePathname()
  const sections = SECTIONS.filter((section) => can(section.permission))

  return (
    <View style={[styles.bar, { backgroundColor: colors.background, borderColor: colors.border }]}>
      <View style={styles.brand}>
        <View style={[styles.mark, { backgroundColor: colors.primary }]}>
          <View style={[styles.sign, { backgroundColor: colors.accent }]} />
        </View>
        <View>
          <Text weight="semibold">{cooperative.name}</Text>
          <Text variant="caption" tone="muted">
            Régulation
          </Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.navScroll}
        contentContainerStyle={styles.nav}
      >
        {sections.map((section) => {
          const current =
            section.href === '/' ? pathname === '/' : pathname.startsWith(section.href)
          return (
            <Link key={section.href} href={section.href} asChild>
              <Pressable
                accessibilityRole="link"
                accessibilityState={{ selected: current }}
                style={(state) => [
                  styles.tab,
                  {
                    backgroundColor: current || isHovered(state) ? colors.surface : 'transparent',
                  },
                ]}
              >
                <Text weight={current ? 'semibold' : 'medium'} tone={current ? 'default' : 'muted'}>
                  {section.label}
                </Text>
              </Pressable>
            </Link>
          )
        })}
      </ScrollView>

      <View style={styles.account}>
        {demoExpiresAt ? (
          <Text variant="caption" tone="muted" tabular>
            Démo effacée à {formatClock(demoExpiresAt, cooperative.timeZone)}
          </Text>
        ) : (
          <Text variant="caption" tone="muted">
            {profile.user.displayName ?? profile.user.email}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Se déconnecter"
          onPress={() => void signOut()}
          style={(state) => [
            styles.quit,
            { backgroundColor: isHovered(state) ? colors.surface : 'transparent' },
          ]}
        >
          <LogOut size={18} color={colors.textMuted} />
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xxl,
    paddingHorizontal: space.xxl,
    paddingVertical: space.md,
    borderBottomWidth: 1,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  mark: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sign: { width: 18, height: 8, borderRadius: 2 },
  navScroll: { flexGrow: 1, flexShrink: 1 },
  nav: { gap: space.xs, alignItems: 'center' },
  tab: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.sm,
  },
  account: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  quit: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
