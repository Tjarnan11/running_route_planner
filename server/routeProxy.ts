import type { IncomingMessage, ServerResponse } from 'node:http'

const ORS_URL = 'https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson'
const MAX_BODY_BYTES = 1024

type Point = [number, number]

function send(res: ServerResponse, status: number, body: object) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}

function distanceBetween(a: Point, b: Point) {
  const radians = Math.PI / 180
  const latitudeDifference = (b[1] - a[1]) * radians
  const longitudeDifference = (b[0] - a[0]) * radians
  const h = Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(a[1] * radians) * Math.cos(b[1] * radians) *
    Math.sin(longitudeDifference / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}

export async function requestLoop(start: Point, distanceKm: number, apiKey: string) {
  const response = await fetch(ORS_URL, {
    method: 'POST',
    headers: { Authorization: apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      coordinates: [start],
      instructions: false,
      options: {
        avoid_features: ['ferries'],
        round_trip: { length: distanceKm * 1000, points: 3 },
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
  if (!response.ok) {
    throw new RouteError(502, 'No walking loop was found from this start. Try another point or distance.')
  }

  const data = await response.json() as {
    features?: Array<{
      geometry?: { type?: string, coordinates?: unknown }
      properties?: { summary?: { distance?: number } }
    }>
  }
  const feature = data.features?.[0]
  const rawCoordinates = feature?.geometry?.coordinates
  const distanceMeters = feature?.properties?.summary?.distance
  if (feature?.geometry?.type !== 'LineString' ||
      !Array.isArray(rawCoordinates) || rawCoordinates.length < 2 ||
      !rawCoordinates.every((point) => Array.isArray(point) && point.length >= 2 &&
        Number.isFinite(point[0]) && Number.isFinite(point[1])) ||
      !Number.isFinite(distanceMeters) || !distanceMeters) {
    throw new RouteError(502, 'The routing service returned an unusable loop. Try again.')
  }

  const coordinates = rawCoordinates as Point[]
  if (distanceBetween(start, coordinates[0]) > 100 ||
      distanceBetween(coordinates[0], coordinates.at(-1)!) > 30) {
    throw new RouteError(502, 'No loop returning to this start was found. Try another point.')
  }
  if (Math.abs(distanceMeters - distanceKm * 1000) > distanceKm * 100) {
    throw new RouteError(422, 'The available loop differs from your target by more than 10%. Try another start or distance.')
  }

  return { coordinates, distanceMeters }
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
      const input = JSON.parse(body) as { longitude?: unknown, latitude?: unknown, distanceKm?: unknown }
      const { longitude, latitude, distanceKm } = input
      if (typeof longitude !== 'number' || !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
          typeof latitude !== 'number' || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
          typeof distanceKm !== 'number' || !Number.isFinite(distanceKm) || distanceKm < 1 || distanceKm > 30) {
        return send(res, 400, { error: 'Choose a valid start and a distance from 1 to 30 km.' })
      }
      const route = await requestLoop([longitude, latitude], distanceKm, apiKey)
      send(res, 200, route)
    } catch (error) {
      if (error instanceof SyntaxError) return send(res, 400, { error: 'Invalid route request.' })
      if (error instanceof RouteError) return send(res, error.status, { error: error.message })
      send(res, 502, { error: 'Could not reach the routing service. Please try again.' })
    }
  }
}
