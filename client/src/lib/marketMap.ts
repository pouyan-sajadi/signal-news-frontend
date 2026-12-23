export const indices = {
  '^GSPC': 'S&P 500',
  '^NDX': 'Nasdaq-100',
  '^DJI': 'Dow Jones',
}
export const sectors = {
  XLK: 'Technology',
  XLE: 'Energy',
  XLI: 'Industrials',
  XLC: 'Communications',
  XLF: 'Financials',
  XLU: 'Utilities',
  XLY: 'Discretionary',
  XLB: 'Materials',
  XLRE: 'Real estate',
  XLV: 'Health care',
  XLP: 'Staples',
}
export const indicators = { treasury: '10Y Treasury', cpi: 'Inflation', jobs: 'Unemployment' }

export type Indicator = keyof typeof indicators
type Observation = { date: string; value: number }
export type Reading = Observation & { previous?: number; previousDate?: string; history?: Observation[] }
export type MarketSnapshot = { macro: Partial<Record<Indicator, Reading>> }

export function keys<T extends object>(object: T) {
  return Object.keys(object) as (keyof T)[]
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function dateOnly(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null
}

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

function trend(history: unknown, date: string, value: number) {
  if (!Array.isArray(history)) return
  const points: Observation[] = []
  for (const entry of history.slice(-12)) {
    const row = record(entry)
    const stamp = dateOnly(row.date)
    if (!stamp || !finite(row.value) || stamp <= (points.at(-1)?.date ?? '')) return
    points.push({ date: stamp, value: row.value })
  }
  const last = points.at(-1)
  if (last?.date === date && last.value === value) return points
}

export function parseMarketMap(input: unknown): MarketSnapshot | null {
  const raw = record(input)
  const data: MarketSnapshot = { macro: {} }
  for (const id of keys(indicators)) {
    const { date: stamp, value, previous, previous_date, history } = record(record(raw.macro)[id])
    const readingDate = dateOnly(stamp)
    if (!readingDate || !finite(value)) continue
    const prior = dateOnly(previous_date)
    data.macro[id] = {
      date: readingDate,
      value,
      history: trend(history, readingDate, value),
      ...(prior && prior < readingDate && finite(previous) ? { previous, previousDate: prior } : {}),
    }
  }
  return keys(data.macro).length ? data : null
}

export type SymbolId = keyof typeof indices | keyof typeof sectors
export type Horizon = 'open' | 'week' | 'month'
export type Quote = { price: number; time: number; open?: number }
export type Sample = { time: number; price: number }

const nyDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
})
export const sessionDate = (time: number) => nyDate.format(time)
const day = 86_400_000
const positive = (value: unknown): value is number => finite(value) && value > 0

export function parseQuote(input: unknown, symbol: SymbolId, now: number): Quote | null {
  const { success, data } = record(input)
  const q = record(data)
  if (success !== true || q.symbol !== symbol || q.currency !== 'USD' ||
      q.instrumentType !== (symbol in indices ? 'INDEX' : 'ETF') ||
      !positive(q.price) || !positive(q.marketTime)) return null
  const time = q.marketTime * 1000
  if (time > now + 60_000 || now - time > 5 * day) return null
  return { price: q.price, time, open: positive(q.open) ? q.open : undefined }
}

export function parseChart(input: unknown, symbol: SymbolId, range: string): Sample[] {
  const payload = record(input)
  if (payload.success !== true || payload.symbol !== symbol || payload.range !== range ||
      !Array.isArray(payload.data)) return []
  const samples: Sample[] = []
  for (const entry of payload.data) {
    const { timestamp, price } = record(entry)
    if (positive(timestamp) && timestamp < 10_000_000_000 && positive(price)) {
      samples.push({ time: timestamp * 1000, price })
    }
  }
  return samples.sort((a, b) => a.time - b.time)
}

// The provider's undated previousClose can skip a session. Compare to the
// actual open or a dated close on or before the requested calendar boundary.
export function performanceFor(quote: Quote, samples: Sample[], horizon: Horizon) {
  const today = sessionDate(quote.time)
  const earlier = samples.filter(sample => sample.time < quote.time)
  let base = quote.open
  let baseDate = today
  let prices: number[]
  if (horizon === 'open') {
    prices = earlier.filter(sample => sessionDate(sample.time) === today).map(sample => sample.price)
  } else {
    const target = new Date(today + 'T00:00:00Z')
    if (horizon === 'week') {
      target.setUTCDate(target.getUTCDate() - 7)
    } else {
      const currentDay = target.getUTCDate()
      target.setUTCDate(0)
      target.setUTCDate(Math.min(currentDay, target.getUTCDate()))
    }
    const cutoff = target.toISOString().slice(0, 10)
    const history = earlier.filter(sample => sessionDate(sample.time) < today)
    const anchor = history.filter(sample => sessionDate(sample.time) <= cutoff).at(-1)
    if (!anchor || target.getTime() - Date.parse(sessionDate(anchor.time)) > 4 * day) return null
    base = anchor.price
    baseDate = sessionDate(anchor.time)
    prices = history.filter(sample => sample.time > anchor.time).map(sample => sample.price)
  }
  if (!base) return null
  return { base, baseDate, change: 100 * (quote.price / base - 1), prices: [base, ...prices, quote.price] }
}
