// ETF proxies give US benchmark exposure using the same delayed stock feed.
export const benchmarks = [
  { symbol: 'AMEX:SPY', label: 'S&P 500' },
  { symbol: 'NASDAQ:QQQ', label: 'Nasdaq-100' },
  { symbol: 'AMEX:DIA', label: 'Dow' },
] as const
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
export const indicators = { cpi: 'Inflation', jobs: 'Unemployment', treasury: '10Y Treasury' }

export type Indicator = keyof typeof indicators
type Reading = { date: string; value: number; previous?: number; previousDate?: string }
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

export function parseMarketMap(input: unknown): MarketSnapshot | null {
  const raw = record(input)
  const data: MarketSnapshot = { macro: {} }
  for (const id of keys(indicators)) {
    const { date: stamp, value, previous, previous_date } = record(record(raw.macro)[id])
    const readingDate = dateOnly(stamp)
    if (!readingDate || !finite(value)) continue
    const prior = dateOnly(previous_date)
    data.macro[id] = {
      date: readingDate,
      value,
      ...(prior && prior < readingDate && finite(previous) ? { previous, previousDate: prior } : {}),
    }
  }
  return keys(data.macro).length ? data : null
}
