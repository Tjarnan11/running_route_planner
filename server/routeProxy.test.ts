import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { requestLoop } from './routeProxy.ts'

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })

for (const [start, targetKm] of [
  [[18.0632, 59.3346], 5], // Central Stockholm
  [[18.0402, 59.3476], 6], // Hagaparken edge
  [[18.1273, 59.3261], 5], // Djurgården
] as const) {
  test(`requests a ${targetKm} km ferry-free walking loop at ${start}`, async () => {
    globalThis.fetch = async (url, init) => {
      assert.equal(url, 'https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson')
      const request = JSON.parse(String(init?.body))
      assert.deepEqual(request.coordinates, [start])
      assert.deepEqual(request.options.avoid_features, ['ferries'])
      assert.equal(request.options.round_trip.length, targetKm * 1000)
      assert.equal(init?.method, 'POST')
      return Response.json({
        features: [{
          geometry: { type: 'LineString', coordinates: [start, [start[0] + 0.01, start[1] + 0.01], start] },
          properties: { summary: { distance: targetKm * 1000 } },
        }],
      })
    }
    const route = await requestLoop([...start], targetKm, 'test-key')
    assert.equal(route.distanceMeters, targetKm * 1000)
    assert.deepEqual(route.coordinates[0], start)
  })
}

test('rejects a route outside the distance target', async () => {
  globalThis.fetch = async () => Response.json({
    features: [{
      geometry: { type: 'LineString', coordinates: [[18, 59], [18.01, 59.01], [18, 59]] },
      properties: { summary: { distance: 6200 } },
    }],
  })
  await assert.rejects(requestLoop([18, 59], 5, 'test-key'), /more than 10%/)
})

test('rejects a route that does not return to its start', async () => {
  globalThis.fetch = async () => Response.json({
    features: [{
      geometry: { type: 'LineString', coordinates: [[18, 59], [18.01, 59.01]] },
      properties: { summary: { distance: 5000 } },
    }],
  })
  await assert.rejects(requestLoop([18, 59], 5, 'test-key'), /returning to this start/)
})
