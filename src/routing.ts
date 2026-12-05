export type RunningRoute = {
  coordinates: [number, number][]
  distanceMeters: number
}

export async function generateLoop(
  longitude: number,
  latitude: number,
  distanceKm: number,
  signal: AbortSignal,
): Promise<RunningRoute> {
  const response = await fetch('/api/route', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ longitude, latitude, distanceKm }),
    signal,
  })
  const result = await response.json() as RunningRoute & { error?: string }
  if (!response.ok) throw new Error(result.error || 'Could not generate a route. Please try again.')
  return result
}
