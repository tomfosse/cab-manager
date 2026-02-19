import { palette } from '@cab/design-tokens'
import type { LatLng } from '@cab/utils'
import { taxiMapIcon } from '@cab/vehicle-assets'
import {
  Camera,
  Images,
  LineLayer,
  MapView,
  MarkerView,
  ShapeSource,
  SymbolLayer,
} from '@maplibre/maplibre-react-native'
import { useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import { config } from '../config'
import { framing, type RideMapProps } from './types'

const position = (point: LatLng) => [point.lng, point.lat]

export function RideMap(props: RideMapProps) {
  const frame = framing(props)
  const padding = {
    paddingTop: (props.inset?.top ?? 0) + 48,
    paddingBottom: (props.inset?.bottom ?? 0) + 48,
    paddingLeft: 48,
    paddingRight: 48,
  }
  const vehicles = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(
    () => ({
      type: 'FeatureCollection',
      features: [...(props.taxis ?? []), ...(props.driver ? [props.driver] : [])].map((taxi) => ({
        type: 'Feature',
        properties: { heading: taxi.heading ?? 0 },
        geometry: { type: 'Point', coordinates: position(taxi.position) },
      })),
    }),
    [props.taxis, props.driver],
  )
  const route = useMemo<GeoJSON.Feature<GeoJSON.LineString>>(
    () => ({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: (props.route ?? []).map(position) },
    }),
    [props.route],
  )

  return (
    <MapView
      style={StyleSheet.absoluteFill}
      mapStyle={config.mapStyleUrl}
      logoEnabled={false}
      compassEnabled={false}
      attributionPosition={{ bottom: (props.inset?.bottom ?? 0) + 8, right: 8 }}
    >
      {frame.kind === 'center' ? (
        <Camera
          centerCoordinate={position(frame.center)}
          zoomLevel={frame.zoom}
          padding={padding}
          animationDuration={600}
        />
      ) : (
        <Camera
          bounds={{ sw: position(frame.southWest), ne: position(frame.northEast), ...padding }}
          animationDuration={600}
        />
      )}
      <Images images={{ taxi: taxiMapIcon }} />
      {props.route?.length ? (
        <ShapeSource id="route" shape={route}>
          <LineLayer
            id="route-line"
            style={{
              lineColor: palette.anthracite,
              lineWidth: 4,
              lineJoin: 'round',
              lineCap: 'round',
            }}
          />
        </ShapeSource>
      ) : null}
      <ShapeSource id="vehicles" shape={vehicles}>
        <SymbolLayer
          id="vehicle-icons"
          style={{
            iconImage: 'taxi',
            iconRotate: ['get', 'heading'],
            iconRotationAlignment: 'map',
            iconAllowOverlap: true,
            iconSize: 0.6,
          }}
        />
      </ShapeSource>
      {props.pickup ? (
        <MarkerView coordinate={position(props.pickup)}>
          <View style={[styles.pin, styles.pickup]} />
        </MarkerView>
      ) : null}
      {props.dropoff ? (
        <MarkerView coordinate={position(props.dropoff)}>
          <View style={styles.pin} />
        </MarkerView>
      ) : null}
    </MapView>
  )
}

const styles = StyleSheet.create({
  pin: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 5,
    borderColor: '#FFFFFF',
    backgroundColor: palette.anthracite,
  },
  pickup: { borderRadius: 9 },
})
