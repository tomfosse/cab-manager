import { space } from '@cab/design-tokens'
import { Button, Text, useTheme } from '@cab/ui'
import { router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { config } from '../src/config'
import { messageOf } from '../src/lib/errors'
import { useSession } from '../src/session/session'

export default function Welcome() {
  const { openDemo } = useSession()
  const { colors } = useTheme()
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function startDemo() {
    setOpening(true)
    setError(null)
    try {
      await openDemo()
    } catch (failure) {
      setError(messageOf(failure))
      setOpening(false)
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.copy}>
          <Text variant="caption" tone="muted" weight="medium">
            Régulation
          </Text>
          <Text variant="display" weight="semibold">
            La flotte, les courses et les chauffeurs de la coopérative sur un seul écran
          </Text>
          <Text variant="bodyLarge" tone="muted">
            Suivez les taxis en direct, prenez les réservations téléphoniques et attribuez une
            course à la main quand il le faut.
          </Text>
        </View>
        <View style={styles.actions}>
          {config.demo ? (
            <>
              <Button
                label="Ouvrir la régulation de démo"
                wide
                busy={opening}
                onPress={startDemo}
              />
              <Text variant="caption" tone="muted">
                Une coopérative fictive à Rennes, avec des taxis simulés. Tout est effacé au bout de
                deux heures.
              </Text>
              {error ? (
                <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
                  {error}
                </Text>
              ) : null}
            </>
          ) : (
            <Button label="Se connecter par e-mail" wide onPress={() => router.push('/sign-in')} />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    padding: space.xxl,
    gap: space.xxxl,
    justifyContent: 'center',
  },
  copy: { gap: space.md },
  actions: { gap: space.md },
})
