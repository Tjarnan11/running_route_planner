import { useEffect, useRef, useState } from 'react'
import { Map, Marker, NavigationControl } from 'maplibre-gl'

type StartingPoint = {
  latitude: number
  longitude: number
}

const STOCKHOLM: [number, number] = [18.0632, 59.3346]
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty'

function App() {
  const mapContainer = useRef<HTMLDivElement>(null)
  const [startingPoint, setStartingPoint] = useState<StartingPoint | null>(null)

  useEffect(() => {
    if (!mapContainer.current) return

    const map = new Map({
      container: mapContainer.current,
      style: MAP_STYLE,
      center: STOCKHOLM,
      zoom: 12,
    })
    let marker: Marker | null = null

    map.addControl(new NavigationControl(), 'top-right')
    map.on('click', (event) => {
      const { lng, lat } = event.lngLat
      marker?.remove()
      marker = new Marker({ color: '#e65f36' })
        .setLngLat([lng, lat])
        .addTo(map)
      setStartingPoint({ longitude: lng, latitude: lat })
    })

    return () => {
      marker?.remove()
      map.remove()
    }
  }, [])

  return (
    <main className="app">
      <div ref={mapContainer} className="map" aria-label="Interactive map" />
      <section className="panel" aria-live="polite">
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
      </section>
    </main>
  )
}

export default App
