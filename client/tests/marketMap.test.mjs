import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { benchmarks, parseMarketMap, sectors } from '../src/lib/marketMap.ts'

const fixture = JSON.parse(readFileSync(new URL('../src/data/market-map-fixture-2026-12-17.json', import.meta.url)))

test('the widget covers each of the eleven US sectors and three benchmark ETFs', () => {
  assert.equal(Object.keys(sectors).length, 11)
  assert.equal(new Set(benchmarks.map(item => item.symbol)).size, 3)
})

test('older snapshots ignore stored equity returns, while dated macro readings still parse', () => {
  const map = parseMarketMap({ ...fixture, returns: { XLK: { day: 42 } }, as_of: '2026-12-17' })
  assert.deepEqual(Object.keys(map), ['macro'])
  assert.equal(map.macro.cpi.value, 3.7)
  assert.equal(map.macro.treasury.previous, 4.9)
  assert.equal(parseMarketMap({ returns: { XLK: { day: 42 } } }), null)
})

test('unavailable or malformed readings do not render stale prices', () => {
  for (const value of [null, undefined, [], {}, { macro: { jobs: { date: '2026-01-01', value: NaN } } }]) {
    assert.equal(parseMarketMap(value), null)
  }
})
