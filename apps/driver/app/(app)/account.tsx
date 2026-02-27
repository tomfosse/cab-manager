import { radius, space } from '@cab/design-tokens'
import { Button, Text, useTheme } from '@cab/ui'
import { formatClock } from '@cab/utils'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSignedIn } from '../../src/session/session'
import { useShift } from '../../src/shift/use-shift'

export default function AccountScreen() {
  const { profile, cooperative, demoExpiresAt, signOut } = useSignedIn()
  const shift = useShift()
  const vehicle = shift.data?.vehicle
  const { colors } = useTheme()
  const [leaving, setLeaving] = useState(false)

  const rows = [
    ['Prénom', profile.user.displayName ?? 'Non renseigné'],
    ['E-mail', profile.user.email ?? 'Non renseigné'],
    ['Téléphone', profile.user.phone ?? 'Non renseigné'],
    ['Véhicule', vehicle ? `${vehicle.model}, ${vehicle.color}` : 'Aucun véhicule actif'],
    ['Plaque', vehicle?.plate ?? 'Non renseignée'],
    ['Coopérative', `${cooperative.name}, ${cooperative.city}`],
  ] as const

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text tone="muted">{label}</Text>
            <Text weight="medium" style={styles.value} numberOfLines={1}>
              {value}
            </Text>
          </View>
        ))}
      </View>
      {cooperative.supportPhone ? (
        <Text tone="muted">
          La régulation de la coopérative répond au {cooperative.supportPhone}.
        </Text>
      ) : null}
      {demoExpiresAt ? (
        <Text tone="muted">
          Cet espace de démonstration et ses données seront effacés à{' '}
          {formatClock(demoExpiresAt, cooperative.timeZone)}.
        </Text>
      ) : null}
      <Button
        label={demoExpiresAt ? 'Quitter la démo' : 'Se déconnecter'}
        variant="danger"
        wide
        busy={leaving}
        onPress={() => {
          setLeaving(true)
          void signOut()
        }}
      />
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
  card: { borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.sm },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.lg,
    minHeight: 44,
    alignItems: 'center',
  },
  value: { flexShrink: 1, textAlign: 'right' },
})
