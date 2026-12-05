import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assessRoute } from './routeQuality.ts'
import type { Point } from './routeQuality.ts'

const start: Point = [18, 59]
const metersPerLongitude = 111320 * Math.cos(start[1] * Math.PI / 180)
const east = (meters: number): Point => [start[0] + meters / metersPerLongitude, start[1]]
const north = (meters: number): Point => [start[0], start[1] + meters / 111320]
const northeast = (eastMeters: number, northMeters: number): Point => [
  start[0] + eastMeters / metersPerLongitude,
  start[1] + northMeters / 111320,
]

test('accepts a complete square walking loop', () => {
  const square = [start, east(1250), northeast(1250, 1250), north(1250), start]
  assert.ok(assessRoute(start, square, 5000))
})

test('rejects a substantial out-and-back stretch', () => {
  const route = [start, east(800), start, east(1100), northeast(1100, 1100), north(1100), start]
  assert.equal(assessRoute(start, route, 6000), null)
})

test('rejects an implausibly long straight segment', () => {
  const route = [start, east(2000), northeast(2000, 500), north(500), start]
  assert.equal(assessRoute(start, route, 5000), null)
})

test('rejects a very narrow loop with a parallel return', () => {
  const route = [start, east(2480), northeast(2480, 20), north(20), start]
  assert.equal(assessRoute(start, route, 5000), null)
})

test('rejects geometry that disagrees with the reported distance', () => {
  const square = [start, east(1250), northeast(1250, 1250), north(1250), start]
  assert.equal(assessRoute(start, square, 3500), null)
})
