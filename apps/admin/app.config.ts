import type { ExpoConfig } from 'expo/config'

const config: ExpoConfig = {
  name: 'Cab Manager Régulation',
  slug: 'cab-manager-admin',
  scheme: 'cabmanageradmin',
  version: '0.1.0',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'fr.cabmanager.admin',
    supportsTablet: true,
  },
  android: {
    package: 'fr.cabmanager.admin',
  },
  web: {
    bundler: 'metro',
    output: 'single',
    name: 'Cab Manager Régulation',
    shortName: 'Régulation',
    themeColor: '#101114',
    backgroundColor: '#FFFFFF',
  },
  experiments: {
    baseUrl: process.env.EXPO_BASE_URL ?? '',
  },
  plugins: ['expo-router', 'expo-secure-store', '@maplibre/maplibre-react-native'],
}

export default config
