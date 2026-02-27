import { afterEach, describe, expect, it, vi } from 'vitest'
import { GeoplateformeRouting } from './routing.provider'

const gare = { lat: 48.1035, lng: -1.6729 }
const thabor = { lat: 48.1145, lng: -1.6695 }
const beaulieu = { lat: 48.1185, lng: -1.6528 }

function answer(body: unknown, status = 200) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }))
}

describe('GeoplateformeRouting', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reads the fastest road route with its stops', async () => {
    const fetch = answer({
      distance: 3199.3,
      duration: 818.6,
      geometry: {
        coordinates: [
          [-1.6729, 48.1035],
          [-1.6701, 48.1102],
          [-1.6528, 48.1185],
        ],
      },
    })
    vi.stubGlobal('fetch', fetch)

    const route = await new GeoplateformeRouting('https://routing.test/itineraire').route([
      gare,
      thabor,
      beaulieu,
    ])

    expect(route).toEqual({
      distanceMeters: 3199,
      durationSeconds: 819,
      geometry: [gare, { lat: 48.1102, lng: -1.6701 }, { lat: 48.1185, lng: -1.6528 }],
    })
    const url = new URL(fetch.mock.calls[0]![0] as string)
    expect(url.searchParams.get('optimization')).toBe('fastest')
    expect(url.searchParams.get('start')).toBe('-1.672900,48.103500')
    expect(url.searchParams.get('intermediates')).toBe('-1.669500,48.114500')
    expect(url.searchParams.get('timeUnit')).toBe('second')
  })

  it('falls back to a straight estimate when the service is down', async () => {
    vi.stubGlobal('fetch', answer({ error: 'unavailable' }, 503))

    const route = await new GeoplateformeRouting('https://routing.test/itineraire').route([
      gare,
      beaulieu,
    ])

    expect(route.distanceMeters).toBeGreaterThan(0)
    expect(route.geometry[0]).toEqual(gare)
    expect(route.geometry.at(-1)).toEqual(beaulieu)
  })

  it('times every driver to the pickup', async () => {
    vi.stubGlobal(
      'fetch',
      answer({ distance: 900, duration: 140, geometry: { coordinates: [[-1.67, 48.1]] } }),
    )

    const durations = await new GeoplateformeRouting('https://routing.test/itineraire').durationsTo(
      [gare, thabor, beaulieu, gare, thabor],
      beaulieu,
    )

    expect(durations).toEqual([140, 140, 140, 140, 140])
  })
})
