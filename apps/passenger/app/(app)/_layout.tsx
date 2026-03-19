import { fontFamily } from '@cab/design-tokens'
import { useTheme } from '@cab/ui'
import { Stack } from 'expo-router'
import { Platform } from 'react-native'
import { TripProvider } from '../../src/trip/trip'

export default function SignedInLayout() {
  const { colors } = useTheme()
  return (
    <TripProvider>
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
        <Stack.Screen
          name="search"
          options={{ headerShown: true, title: 'Itinéraire', animation: 'fade' }}
        />
        <Stack.Screen name="estimate" />
        <Stack.Screen name="ride/[id]" />
        <Stack.Screen name="history" options={{ headerShown: true, title: 'Mes courses' }} />
        <Stack.Screen name="account" options={{ headerShown: true, title: 'Compte' }} />
      </Stack>
    </TripProvider>
  )
}
