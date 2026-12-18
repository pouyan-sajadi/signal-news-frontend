export const indexes = { SP500: 'S&P 500', NASDAQCOM: 'Nasdaq', DJIA: 'Dow' }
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
export const periods = { day: '1D', week: '1W', month: '1M' }
export const indicators = { cpi: 'Inflation', jobs: 'Unemployment', treasury: '10Y Treasury' }

export type Period = keyof typeof periods
export type Indicator = keyof typeof indicators
export type SymbolId = keyof typeof indexes | keyof typeof sectors
type Reading = { date: string; value: number; previous?: number; previousDate?: string }
type Changes = Partial<Record<Period, number>>
export type MarketSnapshot = {
  date: string | null
  comparisons: Partial<Record<Period, string>>
  returns: Partial<Record<SymbolId, Changes>>
  macro: Partial<Record<Indicator, Reading>>
}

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
  const date = dateOnly(raw.as_of)
  const data: MarketSnapshot = { date, comparisons: {}, returns: {}, macro: {} }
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
  for (const period of keys(periods)) {
    const base = dateOnly(record(raw.comparisons)[period])
    if (!date || !base || base >= date) continue
    for (const symbol of keys({ ...indexes, ...sectors })) {
      const move = record(record(raw.returns)[symbol])[period]
      if (finite(move) && move >= -100) {
        data.returns[symbol] = { ...data.returns[symbol], [period]: move }
        data.comparisons[period] = base
      }
    }
  }
  return keys(data.returns).length || keys(data.macro).length ? data : null
}

export function breadth(data: MarketSnapshot, period: Period) {
  const moves = keys(sectors)
    .map((id) => data.returns[id]?.[period])
    .filter(finite)
  return {
    total: moves.length,
    up: moves.filter((n) => n > 0).length,
    down: moves.filter((n) => n < 0).length,
  }
}

export function takeaway(data: MarketSnapshot, period: Period) {
  const { up, down, total } = breadth(data, period)
  if (!total) return 'No sector readings for this period.'
  if (total < keys(sectors).length) return `Data available for ${total} of ${keys(sectors).length} sectors.`
  const month = breadth(data, 'month')
  if (period !== 'month' && month.total === total) {
    if (up > total / 2 && month.down > total / 2)
      return `${month.down} sectors are still down over the past month.`
    if (down > total / 2 && month.up > total / 2) return `${month.up} sectors are still up over the past month.`
  }
  const ranked = keys(sectors).sort(
    (a, b) => (data.returns[b]?.[period] ?? 0) - (data.returns[a]?.[period] ?? 0),
  )
  const best = ranked[0]
  const worst = ranked[ranked.length - 1]
  if (data.returns[best]?.[period] === data.returns[worst]?.[period]) return 'All sectors moved in line.'
  if (!up) return `${sectors[worst]} fell the most.`
  if (!down) return `${sectors[best]} gained the most.`
  return `${sectors[best]} led. ${sectors[worst]} fell the most.`
}
