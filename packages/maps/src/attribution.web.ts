import type maplibregl from 'maplibre-gl'

export function foldAttribution(map: maplibregl.Map) {
  map
    .getContainer()
    .querySelector('.maplibregl-ctrl-attrib.maplibregl-compact-show')
    ?.classList.remove('maplibregl-compact-show')
}

export function liftAttribution(map: maplibregl.Map, bottom: number) {
  const corner = map.getContainer().querySelector<HTMLElement>('.maplibregl-ctrl-bottom-right')
  if (corner) corner.style.bottom = `${bottom}px`
}
