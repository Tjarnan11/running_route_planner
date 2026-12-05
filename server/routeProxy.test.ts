import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { requestLoop } from './routeProxy.ts'
import type { Point } from './routeQuality.ts'

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })

function squareLoop(start: Point, distanceMeters: number): Point[] {
  const side = distanceMeters / 4
  const longitudeStep = side / (111320 * Math.cos(start[1] * Math.PI / 180))
  const latitudeStep = side / 111320
  return [
    start,
    [start[0] + longitudeStep, start[1]],
    [start[0] + longitudeStep, start[1] + latitudeStep],
    [start[0], start[1] + latitudeStep],
    start,
  ]
}

function providerRoute(start: Point, distanceMeters: number, waytype = 7) {
  const coordinates = squareLoop(start, distanceMeters)
  return Response.json({ features: [{
    geometry: { type: 'LineString', coordinates },
    properties: {
      summary: { distance: distanceMeters },
      extras: { waytype: { values: [[0, coordinates.length - 1, waytype]] } },
    },
  }] })
}

for (const [start, targetKm] of [
  [[18.0632, 59.3346], 5], // Central Stockholm
  [[18.0402, 59.3476], 6], // Hagaparken edge
  [[11.9467, 57.6859], 5], // Slottsskogen, Gothenburg
] as const) {
  test(`requests a ${targetKm} km ferry-free walking loop at ${start}`, async () => {
    let calls = 0
    globalThis.fetch = async (url, init) => {
      calls++
      assert.equal(url, 'https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson')
      const request = JSON.parse(String(init?.body))
      assert.deepEqual(request.coordinates, [start])
      assert.deepEqual(request.options.avoid_features, ['ferries'])
      assert.deepEqual(request.extra_info, ['waytype'])
      assert.equal(request.options.round_trip.length, targetKm * 1000)
      assert.equal(request.options.round_trip.seed, 0)
      assert.equal(init?.method, 'POST')
      return providerRoute([...start], targetKm * 1000)
    }
    const route = await requestLoop([...start], targetKm, 'test-key')
    assert.equal(route.distanceMeters, targetKm * 1000)
    assert.equal(calls, 1)
  })
}

test('tries another seed and chooses the closer suitable route', async () => {
  const start: Point = [18, 59]
  const distances = [4200, 5200, 5000]
  const requests: Array<{ seed: number, points: number }> = []
  globalThis.fetch = async (_url, init) => {
    const request = JSON.parse(String(init?.body))
    requests.push(request.options.round_trip)
    return providerRoute(start, distances[requests.length - 1])
  }
  const route = await requestLoop(start, 5, 'test-key')
  assert.equal(route.distanceMeters, 5000)
  assert.deepEqual(requests.map(({ seed, points }) => [seed, points]), [[0, 3], [1, 4], [2, 3]])
})

test('rejects a ferry even when the provider was asked to avoid it', async () => {
  const start: Point = [18, 59]
  let calls = 0
  globalThis.fetch = async () => providerRoute(start, 5000, ++calls === 1 ? 9 : 7)
  const route = await requestLoop(start, 5, 'test-key')
  assert.equal(route.distanceMeters, 5000)
  assert.equal(calls, 2)
})

test('rejects a route when waytype data does not cover the whole path', async () => {
  const start: Point = [18, 59]
  const coordinates = squareLoop(start, 5000)
  let calls = 0
  globalThis.fetch = async () => ++calls === 1
    ? Response.json({ features: [{
      geometry: { type: 'LineString', coordinates },
      properties: { summary: { distance: 5000 }, extras: { waytype: { values: [[0, 2, 7]] } } },
    }] })
    : providerRoute(start, 5000)
  const route = await requestLoop(start, 5, 'test-key')
  assert.equal(route.distanceMeters, 5000)
  assert.equal(calls, 2)
})

test('explains when no candidate meets the distance target', async () => {
  const start: Point = [18, 59]
  let calls = 0
  globalThis.fetch = async () => { calls++; return providerRoute(start, 6200) }
  await assert.rejects(requestLoop(start, 5, 'test-key'), /within 10%/)
  assert.equal(calls, 6)
})

test('finds a close loop after four unsuitable candidates', async () => {
  const start: Point = [18, 59]
  const distances = [4160, 13000, 10930, 13640, 5499.2, 5108.3]
  const seeds: number[] = []
  globalThis.fetch = async (_url, init) => {
    const request = JSON.parse(String(init?.body))
    seeds.push(request.options.round_trip.seed)
    return providerRoute(start, distances[seeds.length - 1])
  }
  const route = await requestLoop(start, 5, 'test-key')
  assert.equal(route.distanceMeters, 5108.3)
  assert.deepEqual(seeds, [0, 1, 2, 3, 6, 13])
})

test('does not retry an invalid API key', async () => {
  let calls = 0
  globalThis.fetch = async () => { calls++; return new Response(null, { status: 401 }) }
  await assert.rejects(requestLoop([18, 59], 5, 'test-key'), /API key/)
  assert.equal(calls, 1)
})

test('keeps a suitable route if a later candidate hits a service limit', async () => {
  const start: Point = [18, 59]
  let calls = 0
  globalThis.fetch = async () => ++calls === 1
    ? providerRoute(start, 5200)
    : new Response(null, { status: 429 })
  const route = await requestLoop(start, 5, 'test-key')
  assert.equal(route.distanceMeters, 5200)
  assert.equal(calls, 2)
})
