import { describe, expect, it } from 'vitest'
import {
  bearingDegrees,
  blurPosition,
  distanceMeters,
  isInsidePolygon,
  metersAlong,
  pointAlong,
} from './geo'

const bellecour = { lat: 45.7578, lng: 4.832 }
const partDieu = { lat: 45.7606, lng: 4.8592 }

describe('geo', () => {
  it('measures distances on the sphere', () => {
    expect(distanceMeters(bellecour, partDieu)).toBeGreaterThan(2_100)
    expect(distanceMeters(bellecour, partDieu)).toBeLessThan(2_200)
  })

  it('heads east from Bellecour to Part-Dieu', () => {
    expect(bearingDegrees(bellecour, partDieu)).toBeGreaterThan(75)
    expect(bearingDegrees(bellecour, partDieu)).toBeLessThan(90)
  })

  it('walks along a line and reports the heading', () => {
    const halfway = pointAlong([bellecour, partDieu], distanceMeters(bellecour, partDieu) / 2)
    expect(halfway.done).toBe(false)
    expect(halfway.position.lng).toBeCloseTo(4.8456, 3)
    expect(pointAlong([bellecour, partDieu], 10_000).done).toBe(true)
  })

  it('finds how far a point already went along a line', () => {
    const corner = { lat: bellecour.lat, lng: partDieu.lng }
    const line = [bellecour, corner, partDieu]
    expect(metersAlong(line, bellecour)).toBe(0)
    expect(metersAlong(line, { lat: corner.lat + 0.0001, lng: corner.lng })).toBeCloseTo(
      distanceMeters(bellecour, corner),
    )
    expect(metersAlong(line, partDieu)).toBeCloseTo(
      distanceMeters(bellecour, corner) + distanceMeters(corner, partDieu),
    )
  })

  it('blurs positions onto a grid', () => {
    const blurred = blurPosition(bellecour)
    expect(distanceMeters(blurred, bellecour)).toBeLessThan(200)
    expect(blurPosition({ lat: bellecour.lat + 0.00002, lng: bellecour.lng + 0.00002 })).toEqual(
      blurred,
    )
  })

  it('tells whether a point is inside a zone', () => {
    const zone = [
      { lat: 45.7, lng: 4.78 },
      { lat: 45.7, lng: 4.9 },
      { lat: 45.8, lng: 4.9 },
      { lat: 45.8, lng: 4.78 },
    ]
    expect(isInsidePolygon(bellecour, zone)).toBe(true)
    expect(isInsidePolygon({ lat: 45.9, lng: 4.83 }, zone)).toBe(false)
  })
})
