import type { IncomingMessage, ServerResponse } from 'node:http'
import { assessRoute } from './routeQuality.ts'
import type { Point } from './routeQuality.ts'

const ORS_URL = 'https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson'
const MAX_BODY_BYTES = 1024
const CANDIDATES = [
  { seed: 0, points: 3 },
  { seed: 1, points: 4 },
  { seed: 2, points: 3 },
  { seed: 3, points: 4 },
  { seed: 6, points: 3 },
  { seed: 13, points: 4 },
] as const

function send(res: ServerResponse, status: number, body: object) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}

type OrsResponse = {
  features?: Array<{
    geometry?: { type?: string, coordinates?: unknown }
    properties?: {
      summary?: { distance?: number }
      extras?: { waytype?: { values?: number[][] } }
    }
  }>
}

async function requestCandidate(start: Point, distanceKm: number, apiKey: string, seed: number, points: number) {
  const response = await fetch(ORS_URL, {
    method: 'POST',
    headers: { Authorization: apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      coordinates: [start],
      instructions: false,
      extra_info: ['waytype'],
      options: {
        avoid_features: ['ferries'],
        round_trip: { length: distanceKm * 1000, points, seed },
      },
    }),
    signal: AbortSignal.timeout(20000),
  })

  if (response.status === 401 || response.status === 403) {
    throw new RouteError(503, 'Routing is unavailable. Check the server API key.')
  }
  if (response.status === 429) {
    throw new RouteError(503, 'The routing service is busy. Please try again later.')
  }
  if (response.status >= 500) throw new RouteError(502, 'The routing service is unavailable. Please try again.')
  if (!response.ok) return null

  const data = await response.json() as OrsResponse
  const feature = data.features?.[0]
  const rawCoordinates = feature?.geometry?.coordinates
  const distanceMeters = feature?.properties?.summary?.distance
  const waytypes = feature?.properties?.extras?.waytype?.values
  if (feature?.geometry?.type !== 'LineString' ||
      !Array.isArray(rawCoordinates) || rawCoordinates.length < 4 ||
      !rawCoordinates.every((point) => Array.isArray(point) && point.length >= 2 &&
        Number.isFinite(point[0]) && Math.abs(point[0]) <= 180 &&
        Number.isFinite(point[1]) && Math.abs(point[1]) <= 90) ||
      !Number.isFinite(distanceMeters) || !distanceMeters ||
      !Array.isArray(waytypes) || !waytypes.length) {
    return null
  }

  const coordinates = rawCoordinates as Point[]
  let coveredThrough = 0
  for (const entry of waytypes) {
    if (!Array.isArray(entry) || entry.length !== 3 ||
        !entry.every(Number.isInteger) || entry[0] !== coveredThrough ||
        entry[1] <= entry[0] || entry[2] === 9) return null
    coveredThrough = entry[1]
  }
  if (coveredThrough !== coordinates.length - 1) return null
  const quality = assessRoute(start, coordinates, distanceMeters)
  if (!quality) return null

  return { coordinates, distanceMeters, repeatedRatio: quality.repeatedRatio }
}

export async function requestLoop(start: Point, distanceKm: number, apiKey: string) {
  const targetMeters = distanceKm * 1000
  let best: { coordinates: Point[], distanceMeters: number } | null = null
  let bestScore = Infinity

  for (const { seed, points } of CANDIDATES) {
    let candidate
    try {
      candidate = await requestCandidate(start, distanceKm, apiKey, seed, points)
    } catch (error) {
      if (best) break
      throw error
    }
    if (!candidate) continue
    const deviation = Math.abs(candidate.distanceMeters - targetMeters) / targetMeters
    if (deviation > 0.1) continue
    const score = deviation + candidate.repeatedRatio / 2
    if (score < bestScore) {
      best = { coordinates: candidate.coordinates, distanceMeters: candidate.distanceMeters }
      bestScore = score
    }
    if (deviation <= 0.02 && candidate.repeatedRatio <= 0.03) break
  }

  if (!best) throw new RouteError(422, 'No suitable walking loop within 10% of your target was found. Try another start or distance.')
  return best
}

class RouteError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function routeMiddleware(apiKey: string | undefined) {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (req.url?.split('?')[0] !== '/api/route') return next()
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST to request a route.' })
    if (!apiKey) return send(res, 503, { error: 'Routing is not configured. Set ORS_API_KEY on the server.' })

    try {
      let body = ''
      for await (const chunk of req) {
        body += chunk
        if (body.length > MAX_BODY_BYTES) return send(res, 413, { error: 'Route request is too large.' })
      }
      let input: unknown
      try {
        input = JSON.parse(body)
      } catch {
        return send(res, 400, { error: 'Invalid route request.' })
      }
      if (!input || typeof input !== 'object') return send(res, 400, { error: 'Invalid route request.' })
      const { longitude, latitude, distanceKm } = input as Record<string, unknown>
      if (typeof longitude !== 'number' || !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
          typeof latitude !== 'number' || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
          typeof distanceKm !== 'number' || !Number.isFinite(distanceKm) || distanceKm < 1 || distanceKm > 30) {
        return send(res, 400, { error: 'Choose a valid start and a distance from 1 to 30 km.' })
      }
      const route = await requestLoop([longitude, latitude], distanceKm, apiKey)
      send(res, 200, route)
    } catch (error) {
      if (error instanceof RouteError) return send(res, error.status, { error: error.message })
      send(res, 502, { error: 'Could not reach the routing service. Please try again.' })
    }
  }
}
