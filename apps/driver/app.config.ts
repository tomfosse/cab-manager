import type { ExpoConfig } from 'expo/config'

const locationReason =
  'Votre position est transmise à la coopérative pendant votre service pour vous proposer les courses proches.'

const config: ExpoConfig = {
  name: 'Cab Manager Chauffeur',
  slug: 'cab-manager-driver',
  scheme: 'cabmanagerdriver',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'fr.cabmanager.driver',
    supportsTablet: false,
    infoPlist: {
      NSLocationWhenInUseUsageDescription: locationReason,
      NSLocationAlwaysAndWhenInUseUsageDescription: locationReason,
      UIBackgroundModes: ['location'],
    },
  },
  android: {
    package: 'fr.cabmanager.driver',
    permissions: [
      'ACCESS_COARSE_LOCATION',
      'ACCESS_FINE_LOCATION',
      'FOREGROUND_SERVICE',
      'FOREGROUND_SERVICE_LOCATION',
    ],
  },
  web: {
    bundler: 'metro',
    output: 'single',
    name: 'Cab Manager Chauffeur',
    shortName: 'Chauffeur',
    themeColor: '#101114',
    backgroundColor: '#FFFFFF',
  },
  experiments: {
    baseUrl: process.env.EXPO_BASE_URL ?? '',
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    '@maplibre/maplibre-react-native',
    [
      'expo-location',
      {
        locationWhenInUsePermission: locationReason,
        locationAlwaysAndWhenInUsePermission: locationReason,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
  ],
}

export default config
