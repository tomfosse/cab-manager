import { fontFamily } from '@cab/design-tokens'
import { useTheme } from '@cab/ui'
import { Stack } from 'expo-router'
import { Platform } from 'react-native'

export default function SignedInLayout() {
  const { colors } = useTheme()
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        headerTintColor: colors.text,
        headerStyle: { backgroundColor: colors.background },
        headerTitleStyle: {
          fontFamily: Platform.OS === 'web' ? fontFamily.web : fontFamily.semibold,
          fontWeight: '600',
        },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="earnings" options={{ headerShown: true, title: 'Mes gains' }} />
      <Stack.Screen name="account" options={{ headerShown: true, title: 'Compte' }} />
    </Stack>
  )
}
