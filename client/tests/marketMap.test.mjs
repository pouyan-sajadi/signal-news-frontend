import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { breadth, parseMarketMap, takeaway } from '../src/lib/marketMap.ts'

const fixture = JSON.parse(readFileSync(new URL('../src/data/market-map-fixture-2026-12-17.json', import.meta.url)))

test('the preview reflects all eleven sectors, not indexes or editorial scores', () => {
  const map = parseMarketMap(fixture)
  assert.deepEqual(breadth(map, 'day'), { up: 11, down: 0, total: 11 })
  assert.equal(breadth(map, 'month').down, 8)
  assert.equal(takeaway(map, 'day'), '8 sectors are still down over the past month.')
  assert.equal(map.returns.XLE.week, -5.02)
  assert.equal(map.macro.treasury.previous, 4.9)
})

test('missing, invalid and flat readings do not count as declines', () => {
  const map = parseMarketMap({
    ...fixture, returns: {
      XLK: { day: 0, week: 1 }, XLE: { day: -1 }, XLI: { day: Infinity },
      XLC: { day: null }, XLP: { day: '-2' }, XLV: { day: -200 }, SP500: { day: 2 }, EXTRA: { day: 30 },
    },
  })
  assert.deepEqual(breadth(map, 'day'), { up: 0, down: 1, total: 2 })
  assert.equal(takeaway(map, 'day'), 'Data available for 2 of 11 sectors.')
  assert.equal(map.comparisons.month, undefined)
})

test('older snapshots render without the map and economic readings work independently', () => {
  for (const input of [null, undefined, [], {}, { keywords: [{ value: 40 }] }])
    assert.equal(parseMarketMap(input), null)
  const map = parseMarketMap({ ...fixture, as_of: '2026-02-31' })
  assert.deepEqual(map.returns, {})
  assert.equal(map.macro.cpi.value, 3.7)
  assert.equal(parseMarketMap({ ...fixture, macro: null, comparisons: { day: fixture.as_of } }), null)
  assert.equal(parseMarketMap({ macro: { jobs: { date: '2026-01-01', value: NaN } } }), null)
})
