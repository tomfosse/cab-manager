export const config = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000',
  cooperative: process.env.EXPO_PUBLIC_COOPERATIVE ?? 'taxis-rennes',
  demo: process.env.EXPO_PUBLIC_DEMO === '1',
  mapStyleUrl:
    process.env.EXPO_PUBLIC_MAP_STYLE_URL ?? 'https://tiles.openfreemap.org/styles/positron',
}
