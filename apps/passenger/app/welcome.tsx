import { space } from '@cab/design-tokens'
import { Button, Text, useTheme } from '@cab/ui'
import { vehicleImage } from '@cab/vehicle-assets'
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { Image, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { config } from '../src/config'
import { messageOf } from '../src/lib/errors'
import { useSession } from '../src/session/session'

const hero = vehicleImage('standard', 'large')

export default function Welcome() {
  const { api, openDemo } = useSession()
  const { colors } = useTheme()
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cooperative = useQuery({
    queryKey: ['cooperative', config.cooperative],
    queryFn: () => api.cooperatives.describe(config.cooperative),
    enabled: !config.demo,
  })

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
        <View style={styles.tile}>
          <Image source={hero.source} accessibilityLabel={hero.alt} style={styles.image} />
        </View>
        <View style={styles.copy}>
          <Text variant="caption" tone="muted" weight="medium">
            {cooperative.data
              ? `${cooperative.data.name}, ${cooperative.data.city}`
              : 'Cab Manager'}
          </Text>
          <Text variant="display" weight="semibold">
            Votre taxi, sans attendre au bord du trottoir
          </Text>
          <Text variant="bodyLarge" tone="muted">
            Commandez un taxi de la coopérative, suivez-le jusqu’à vous et payez le prix du
            compteur.
          </Text>
        </View>
        <View style={styles.actions}>
          {config.demo ? (
            <>
              <Button label="Découvrir la démo" wide busy={opening} onPress={startDemo} />
              <Text variant="caption" tone="muted">
                La démo ouvre un espace fictif avec ses chauffeurs, effacé au bout de deux heures.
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
    maxWidth: 480,
    alignSelf: 'center',
    padding: space.xxl,
    gap: space.xxxl,
    justifyContent: 'center',
  },
  tile: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    aspectRatio: 960 / 600,
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  copy: { gap: space.md },
  actions: { gap: space.md },
})
