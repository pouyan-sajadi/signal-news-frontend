import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  indices, parseChart, parseMarketMap, parseQuote, performanceFor, sectors, sessionDate,
} from '../src/lib/marketMap.ts'

const fixture = JSON.parse(readFileSync(new URL('../src/data/market-map-fixture-2026-12-17.json', import.meta.url)))

test('ETF quotes are limited to the eleven US sectors', () => {
  assert.deepEqual(Object.keys(sectors).sort(), [
    'XLB', 'XLC', 'XLE', 'XLF', 'XLI', 'XLK', 'XLP', 'XLRE', 'XLU', 'XLV', 'XLY',
  ])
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

test('trends require an ordered history matching the reported figure', () => {
  const fixture = JSON.parse(readFileSync(new URL('../src/data/market-map-fixture-2026-12-23.json', import.meta.url)))
  const macro = parseMarketMap(fixture).macro
  assert.equal(macro.jobs.history.length, 12)
  assert.equal(macro.cpi.previous, undefined)
  fixture.macro.jobs.history.reverse()
  fixture.macro.cpi.history.at(-1).value = 99
  const changed = parseMarketMap(fixture).macro
  assert.equal(changed.cpi.history, undefined)
  assert.equal(changed.jobs.history, undefined)
  assert.equal(changed.jobs.value, macro.jobs.value)
})

const time = day => Date.parse(day + 'T16:00:00Z')
const now = time('2026-12-23')
const quote = {
  symbol: '^GSPC', instrumentType: 'INDEX', currency: 'USD',
  marketTime: now / 1000, price: 101, open: 100, previousClose: 105,
}

test('benchmarks require actual index prices, valid timestamps and matching symbols', () => {
  assert.deepEqual(Object.keys(indices), ['^GSPC', '^NDX', '^DJI'])
  for (const bad of [
    { symbol: 'SPY' }, { instrumentType: 'ETF' }, { price: 0 }, { currency: 'CAD' },
    { marketTime: time('2026-12-01') / 1000 }, { marketTime: now / 1000 + 120 },
  ]) {
    assert.equal(parseQuote({ success: true, data: { ...quote, ...bad } }, '^GSPC', now), null)
  }
  assert.equal(sessionDate(Date.parse('2026-12-24T01:00:00Z')), '2026-12-23')
})

test('intraday moves start at the open, even with an unrelated previous close', () => {
  const q = parseQuote({ success: true, data: quote }, '^GSPC', now)
  const points = [{ time: now - 60_000, price: 102 }, { time: now - 86_400_000, price: 80 }]
  const move = performanceFor(q, points, 'open')
  assert.deepEqual(move.prices, [100, 102, 101])
  assert.equal(move.change.toFixed(2), '1.00')
  assert.equal(performanceFor({ ...q, open: undefined }, points, 'open'), null)
})

test('longer horizons use dated closes and reject missing or unrelated history', () => {
  const payload = {
    success: true, symbol: '^GSPC', range: '3mo',
    data: [['2026-12-23', 110], ['2026-12-16', 90], ['2026-11-23', 85]]
      .map(([day, price]) => ({ timestamp: time(day) / 1000, price })),
  }
  assert.deepEqual(parseChart(payload, '^NDX', '3mo'), [])
  assert.deepEqual(parseChart(payload, '^GSPC', '1d'), [])
  const points = parseChart(payload, '^GSPC', '3mo')
  const q = { time: now, price: 100 }
  assert.deepEqual(performanceFor(q, points, 'week').prices, [90, 100])
  assert.deepEqual(performanceFor(q, points, 'month').prices, [85, 90, 100])
  assert.equal(performanceFor(q, points.slice(0, 1), 'week'), null)
  const monthEnd = performanceFor(
    { time: time('2026-03-31'), price: 101 },
    [{ time: time('2026-02-27'), price: 100 }, { time: time('2026-03-02'), price: 99 }], 'month',
  )
  assert.equal(monthEnd.baseDate, '2026-02-27')
})
