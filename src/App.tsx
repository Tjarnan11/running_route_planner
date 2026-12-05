import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { GeoJSONSource, LngLatBounds, Map, Marker, NavigationControl } from 'maplibre-gl'
import { generateLoop } from './routing'
import type { RunningRoute } from './routing'

type StartingPoint = {
  latitude: number
  longitude: number
}

const STOCKHOLM: [number, number] = [18.0632, 59.3346]
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty'

function App() {
  const mapContainer = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const mapRef = useRef<Map | null>(null)
  const routeRequest = useRef<AbortController | null>(null)
  const [startingPoint, setStartingPoint] = useState<StartingPoint | null>(null)
  const [distanceKm, setDistanceKm] = useState('5')
  const [route, setRoute] = useState<RunningRoute | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!mapContainer.current) return

    const map = new Map({
      container: mapContainer.current,
      style: MAP_STYLE,
      center: STOCKHOLM,
      zoom: 12,
    })
    mapRef.current = map
    let marker: Marker | null = null

    map.addControl(new NavigationControl(), 'top-right')
    map.on('load', () => {
      map.addSource('running-route', {
        type: 'geojson',
        data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } },
      })
      map.addLayer({
        id: 'running-route-line',
        type: 'line',
        source: 'running-route',
        paint: { 'line-color': '#087c63', 'line-width': 5, 'line-opacity': 0.9 },
      })
      setMapReady(true)
    })
    map.on('click', (event) => {
      const { lng, lat } = event.lngLat
      routeRequest.current?.abort()
      setLoading(false)
      setError('')
      setRoute(null)
      marker?.remove()
      marker = new Marker({ color: '#e65f36' })
        .setLngLat([lng, lat])
        .addTo(map)
      setStartingPoint({ longitude: lng, latitude: lat })
    })

    return () => {
      routeRequest.current?.abort()
      marker?.remove()
      mapRef.current = null
      map.remove()
    }
  }, [])

  useEffect(() => {
    if (!mapReady || !mapRef.current) return
    const map = mapRef.current
    const source = map.getSource('running-route') as GeoJSONSource
    source.setData({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: route?.coordinates ?? [] },
    })
    if (route) {
      const bounds = route.coordinates.reduce(
        (current, coordinate) => current.extend(coordinate),
        new LngLatBounds(route.coordinates[0], route.coordinates[0]),
      )
      const mobile = window.matchMedia('(max-width: 600px)').matches
      map.fitBounds(bounds, {
        padding: mobile
          ? { top: 40, right: 40, bottom: (panelRef.current?.offsetHeight ?? 0) + 24, left: 40 }
          : { top: 60, right: 60, bottom: 60, left: 350 },
        maxZoom: 15,
      })
    }
  }, [route, mapReady])

  async function handleGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const targetKm = Number(distanceKm)
    if (!startingPoint || !Number.isFinite(targetKm) || targetKm < 1 || targetKm > 30) {
      setError('Choose a starting point and a distance from 1 to 30 km.')
      return
    }

    routeRequest.current?.abort()
    const controller = new AbortController()
    routeRequest.current = controller
    setRoute(null)
    setError('')
    setLoading(true)
    try {
      const nextRoute = await generateLoop(
        startingPoint.longitude, startingPoint.latitude, targetKm, controller.signal,
      )
      if (!controller.signal.aborted) setRoute(nextRoute)
    } catch (reason) {
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : 'Could not generate a route. Please try again.')
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  return (
    <main className="app">
      <div ref={mapContainer} className="map" aria-label="Interactive map" />
      <section ref={panelRef} className="panel">
        <h1>Running Route Planner</h1>
        {startingPoint ? (
          <p>
            Starting point: {startingPoint.latitude.toFixed(5)},{' '}
            {startingPoint.longitude.toFixed(5)}
            <span className="hint">Click elsewhere to move it.</span>
          </p>
        ) : (
          <p>Click the map to choose a starting point.</p>
        )}
        <form onSubmit={handleGenerate}>
          <label htmlFor="distance">Target distance (km)</label>
          <input
            id="distance"
            type="number"
            min="1"
            max="30"
            step="0.1"
            value={distanceKm}
            onChange={(event) => setDistanceKm(event.target.value)}
            required
          />
          <button type="submit" disabled={!startingPoint || loading}>
            {loading ? 'Generating…' : 'Generate loop'}
          </button>
        </form>
        <div className="route-status" role="status" aria-live="polite">
          {loading && <p>Finding a walking loop…</p>}
          {route && <p>Route distance: {(route.distanceMeters / 1000).toFixed(2)} km</p>}
          {error && <p className="error">{error}</p>}
        </div>
      </section>
    </main>
  )
}

export default App
