export type Point = [number, number]

function metersBetween(a: Point, b: Point) {
  const radians = Math.PI / 180
  const latitudeDifference = (b[1] - a[1]) * radians
  const longitudeDifference = (b[0] - a[0]) * radians
  const h = Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(a[1] * radians) * Math.cos(b[1] * radians) *
    Math.sin(longitudeDifference / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}

function pointKey(point: Point) {
  return `${Math.round(point[0] * 100000)},${Math.round(point[1] * 100000)}`
}

// Reject clear geometry defects and loops that reuse a substantial part of their path.
export function assessRoute(start: Point, coordinates: Point[], reportedMeters: number) {
  if (coordinates.length < 4 ||
      metersBetween(start, coordinates[0]) > 100 ||
      metersBetween(coordinates[0], coordinates.at(-1)!) > 30) return null

  const metersPerLongitude = 111320 * Math.cos(start[1] * Math.PI / 180)
  const metersPerLatitude = 111320
  const seenEdges = new Set<string>()
  let geometryMeters = 0
  let repeatedMeters = 0
  let longestSegment = 0
  let doubleArea = 0

  for (let index = 1; index < coordinates.length; index++) {
    const previous = coordinates[index - 1]
    const current = coordinates[index]
    const segmentMeters = metersBetween(previous, current)
    geometryMeters += segmentMeters
    longestSegment = Math.max(longestSegment, segmentMeters)

    const from = pointKey(previous)
    const to = pointKey(current)
    if (from !== to) {
      const edge = from < to ? `${from}|${to}` : `${to}|${from}`
      if (seenEdges.has(edge)) repeatedMeters += segmentMeters
      else seenEdges.add(edge)
    }

    const x1 = (previous[0] - start[0]) * metersPerLongitude
    const y1 = (previous[1] - start[1]) * metersPerLatitude
    const x2 = (current[0] - start[0]) * metersPerLongitude
    const y2 = (current[1] - start[1]) * metersPerLatitude
    doubleArea += x1 * y2 - x2 * y1
  }

  const repeatedRatio = repeatedMeters / geometryMeters
  const compactness = 2 * Math.PI * Math.abs(doubleArea) / geometryMeters ** 2
  if (Math.abs(geometryMeters - reportedMeters) > reportedMeters * 0.05 ||
      longestSegment > Math.max(1500, reportedMeters * 0.1) ||
      repeatedRatio > 0.1 || compactness < 0.05) return null

  return { repeatedRatio }
}
