import type maplibregl from 'maplibre-gl'

export function foldAttribution(map: maplibregl.Map) {
  map
    .getContainer()
    .querySelector('.maplibregl-ctrl-attrib.maplibregl-compact-show')
    ?.classList.remove('maplibregl-compact-show')
}
