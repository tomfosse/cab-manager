import { useTheme } from '@cab/ui'
import { Slot } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { TopBar } from '../../src/console/top-bar'
import { useOperationsFeed } from '../../src/console/use-operations-feed'

export default function ConsoleLayout() {
  const { colors } = useTheme()
  useOperationsFeed()
  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.surface }]}>
      <TopBar />
      <View style={styles.body}>
        <Slot />
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { flex: 1 },
})
