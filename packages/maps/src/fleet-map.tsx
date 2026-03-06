import { palette } from '@cab/design-tokens'
import type { LatLng } from '@cab/utils'
import { taxiMapIcon } from '@cab/vehicle-assets'
import {
  Camera,
  Images,
  LineLayer,
  MapView,
  ShapeSource,
  SymbolLayer,
  CircleLayer,
} from '@maplibre/maplibre-react-native'
import { useMemo } from 'react'
import { StyleSheet } from 'react-native'
import { boundsOf, type FleetMapProps } from './types'

const position = (point: LatLng) => [point.lng, point.lat]

function line(points: readonly LatLng[]): GeoJSON.Feature<GeoJSON.LineString> {
  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: points.map(position) },
  }
}

export function FleetMap(props: FleetMapProps) {
  const vehicles = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(
    () => ({
      type: 'FeatureCollection',
      features: props.vehicles.map((vehicle) => ({
        type: 'Feature',
        id: vehicle.id,
        properties: { id: vehicle.id, heading: vehicle.heading, busy: vehicle.busy },
        geometry: { type: 'Point', coordinates: position(vehicle.position) },
      })),
    }),
    [props.vehicles],
  )
  const waiting = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(
    () => ({
      type: 'FeatureCollection',
      features: (props.waiting ?? []).map((spot) => ({
        type: 'Feature',
        properties: {},
        geometry: { type: 'Point', coordinates: position(spot.position) },
      })),
    }),
    [props.waiting],
  )
  const focus = props.focus
  const frame = boundsOf(
    focus ? [focus.pickup, focus.dropoff, ...focus.route] : [...(props.area ?? [])],
  )

  return (
    <MapView
      style={StyleSheet.absoluteFill}
      mapStyle={props.styleUrl}
      logoEnabled={false}
      compassEnabled={false}
    >
      {frame ? (
        <Camera
          bounds={{
            sw: position(frame.southWest),
            ne: position(frame.northEast),
            paddingTop: 64,
            paddingBottom: 64,
            paddingLeft: 64,
            paddingRight: 64,
          }}
          animationDuration={600}
        />
      ) : (
        <Camera centerCoordinate={position(props.center)} zoomLevel={13} />
      )}
      <Images images={{ taxi: taxiMapIcon }} />
      {focus ? (
        <ShapeSource id="focus-route" shape={line(focus.route)}>
          <LineLayer
            id="focus-route-line"
            style={{ lineColor: palette.anthracite, lineWidth: 4, lineJoin: 'round' }}
          />
        </ShapeSource>
      ) : null}
      <ShapeSource id="waiting" shape={waiting}>
        <CircleLayer
          id="waiting-pins"
          style={{
            circleRadius: 8,
            circleColor: palette.taxiDeep,
            circleStrokeColor: palette.white,
            circleStrokeWidth: 4,
          }}
        />
      </ShapeSource>
      <ShapeSource
        id="fleet"
        shape={vehicles}
        onPress={(event) => {
          const id = event.features[0]?.properties?.id
          if (typeof id === 'string') props.onSelectVehicle?.(id)
        }}
      >
        <CircleLayer
          id="fleet-busy"
          filter={['==', ['get', 'busy'], true]}
          style={{
            circleRadius: 16,
            circleColor: palette.anthracite,
            circleStrokeColor: palette.white,
            circleStrokeWidth: 2,
          }}
        />
        <SymbolLayer
          id="fleet-icons"
          style={{
            iconImage: 'taxi',
            iconRotate: ['get', 'heading'],
            iconRotationAlignment: 'map',
            iconAllowOverlap: true,
            iconSize: ['case', ['get', 'busy'], 0.45, 0.6],
          }}
        />
      </ShapeSource>
    </MapView>
  )
}
