import type { ExpoConfig } from 'expo/config'

const config: ExpoConfig = {
  name: 'Cab Manager',
  slug: 'cab-manager-passenger',
  scheme: 'cabmanager',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'fr.cabmanager.passenger',
    supportsTablet: false,
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        'Votre position sert à proposer le point de prise en charge et les taxis proches.',
    },
  },
  android: {
    package: 'fr.cabmanager.passenger',
    permissions: ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION'],
  },
  web: {
    bundler: 'metro',
    output: 'single',
    name: 'Cab Manager',
    shortName: 'Cab',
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
        locationWhenInUsePermission:
          'Votre position sert à proposer le point de prise en charge et les taxis proches.',
      },
    ],
  ],
}

export default config
