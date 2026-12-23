import { useState } from 'react'
import { ChevronLeft, ChevronRight, Info } from 'lucide-react'
import { useMarketQuotes } from '@/hooks/useMarketQuotes'
import {
  indicators, indices, keys, performanceFor, sectors, sessionDate,
  type Horizon, type Indicator, type MarketSnapshot, type Reading, type SymbolId,
} from '@/lib/marketMap'
import './MarketMap.css'

const sources = {
  cpi: 'https://www.bls.gov/charts/consumer-price-index/consumer-price-index-by-category.htm',
  jobs: 'https://www.bls.gov/charts/employment-situation/civilian-unemployment-rate.htm',
  treasury:
    'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve',
}
const periods = { open: 'Since open', week: '1W', month: '1M' } as const
const names = { ...indices, ...sectors }
const indexCharts = { '^GSPC': 'SPX', '^NDX': 'NASDAQ-NDX', '^DJI': 'DJ-DJI' }
const number = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const easternTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', hour12: true,
})

function when(day: string, monthly = false) {
  return new Date(day + 'T00:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: monthly ? undefined : 'numeric',
    year: monthly ? 'numeric' : undefined,
    timeZone: 'UTC',
  })
}

function signed(value: number, decimals: number) {
  const rounded = Number(value.toFixed(decimals))
  return (rounded > 0 ? '+' : rounded < 0 ? '−' : '') + Math.abs(rounded).toFixed(decimals)
}

type Row = {
  id: string
  name: string
  caption: string
  value: string
  change?: number
  changeText?: string
  history?: number[]
  detail: string
  href: string
  economic?: boolean
}

function economicRow(id: Indicator, reading: Reading): Row {
  const monthly = id !== 'treasury'
  const format = (v: number) => v.toFixed(monthly ? 1 : 2) + '%'
  const change = reading.previous === undefined ? undefined : reading.value - reading.previous
  const previous = reading.previousDate && reading.previous !== undefined
    ? 'Previous reading ' + format(reading.previous) + ' · ' + when(reading.previousDate, monthly)
    : 'No previous reading available for comparison.'
  return {
    id,
    name: indicators[id],
    caption: (id === 'cpi' ? 'YoY · ' : '') + when(reading.date, monthly),
    value: format(reading.value),
    change,
    changeText: change === undefined ? undefined :
      monthly ? signed(change, 1) + ' pp' : signed(change * 100, 0) + ' bp',
    history: reading.history?.map(point => point.value),
    detail: previous,
    href: sources[id],
    economic: true,
  }
}

function Sparkline({ values }: { values?: number[] }) {
  if (!values || values.length < 3) return <span className="hm-trend" aria-hidden="true" />
  const low = Math.min(...values)
  const span = Math.max(...values) - low
  const points = values.map((value, i) => [
    2 + i * 96 / (values.length - 1),
    span ? 26 - 22 * (value - low) / span : 15,
  ])
  const [x, y] = points[points.length - 1]
  return (
    <svg className="hm-trend" viewBox="0 0 100 30" aria-hidden="true">
      <path d={`M2 ${points[0][1]}H98`} stroke="currentColor" strokeDasharray="2 3" opacity=".32" />
      <polyline points={points.join(' ')} fill="none" stroke="currentColor" strokeWidth="1.8"
        strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={x} cy={y} r="2" fill="currentColor" />
    </svg>
  )
}

function MarketRow({ row }: { row: Row }) {
  const side = row.economic || !row.change || Math.abs(row.change) < 0.005
    ? 'neutral' : row.change > 0 ? 'up' : 'down'
  return (
    <li>
      <details className="hm-item" data-direction={side}>
        <summary className="hm-columns">
          <span className="hm-name">{row.name}<small>{row.caption}</small></span>
          <Sparkline values={row.history} />
          <span className="hm-level">{row.value}</span>
          <span className="hm-change">{row.changeText ?? '—'}</span>
        </summary>
        <div className="hm-detail">
          <span>{row.detail}</span>
          <a href={row.href} target="_blank" rel="noopener noreferrer">
            {row.economic ? 'Source' : 'View chart'} ↗
          </a>
        </div>
      </details>
    </li>
  )
}

export function MarketMap({ data }: { data: MarketSnapshot | null }) {
  const [horizon, setHorizon] = useState<Horizon>('open')
  const [allSectors, setAllSectors] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const { quotes, charts, loading } = useMarketQuotes(horizon)
  const latestDay = Object.values(quotes).map(q => sessionDate(q.time)).sort().pop()
  const today = sessionDate(Date.now())

  function quoteRow(id: SymbolId): Row {
    const isIndex = id in indices
    const q = quotes[id]
    const chart = id in indexCharts ? indexCharts[id as keyof typeof indexCharts] : 'AMEX-' + id
    const baseRow = { id, name: names[id], href: 'https://www.tradingview.com/symbols/' + chart + '/' }
    if (!q || sessionDate(q.time) !== latestDay) {
      return { ...baseRow, caption: loading ? 'Loading…' : 'Unavailable', value: '—', detail: 'No current quote.' }
    }
    const move = performanceFor(q, charts?.[id] ?? [], horizon)
    const time = easternTime.format(q.time) + ' ET'
    const stamp = latestDay === today ? time : when(sessionDate(q.time))
    const baseline = move && (horizon === 'open' ? 'Open' : when(move.baseDate) + ' close')
    return {
      ...baseRow,
      caption: isIndex ? stamp : 'ETF · ' + stamp,
      value: (isIndex ? '' : '$') + number.format(q.price),
      change: move?.change,
      changeText: move ? signed(move.change, 2) + '%' : undefined,
      history: move?.prices,
      detail: [
        isIndex ? 'Index points' : id + ' · USD per share',
        when(sessionDate(q.time)) + ', ' + time,
        move ? baseline + ' ' + number.format(move.base) : 'Comparison unavailable',
      ].join(' · '),
    }
  }

  const ranked = keys(sectors).map(quoteRow).sort((a, b) => {
    if (a.change === undefined) return b.change === undefined ? 0 : 1
    return b.change === undefined ? -1 : b.change - a.change
  })
  const complete = ranked.every(row => row.change !== undefined)
  const extremes = complete ? [
    { ...ranked[0], caption: 'Top sector ETF' },
    { ...ranked[ranked.length - 1], caption: 'Bottom sector ETF' },
  ] : []
  const overview = [
    ...keys(indices).map(quoteRow),
    ...keys(indicators).flatMap(id => {
      const reading = data?.macro[id]
      return reading ? [economicRow(id, reading)] : []
    }),
    ...extremes,
  ]

  return (
    <section className="market-map scan-module" aria-label="Markets and economy">
      <header className="module-head hm-title">
        <h3>Markets &amp; economy</h3>
        <div role="group" className="hm-period" aria-label="Index and sector performance">
          {keys(periods).map(id => (
            <button key={id} type="button" aria-pressed={horizon === id} onClick={() => setHorizon(id)}>
              {periods[id]}
            </button>
          ))}
        </div>
      </header>
      <div className="hm-columns hm-fields" aria-hidden="true">
        <span>{allSectors ? 'US sector ETFs' : 'US market'}</span>
        <span className="hm-trend">Trend</span><span>Latest</span><span>Change</span>
      </div>
      <ul className={allSectors ? 'hm-rows hm-sectors' : 'hm-rows'} aria-label={allSectors ? 'US sector ETFs' : 'Overview'}>
        {(allSectors ? ranked : overview).map(row => <MarketRow key={row.id} row={row} />)}
      </ul>
      <footer className="hm-footer">
        <button className="hm-more" type="button" onClick={() => setAllSectors(!allSectors)}>
          {allSectors
            ? <><ChevronLeft size={14} aria-hidden="true" /> Overview</>
            : <>All 11 sectors <ChevronRight size={14} aria-hidden="true" /></>}
        </button>
        <span className="hm-source">
          <button type="button" aria-expanded={showDetails} onClick={() => setShowDetails(!showDetails)}>
            {latestDay && latestDay !== today ? when(latestDay) : 'Delayed'} <Info size={13} aria-hidden="true" />
          </button>
          <a href="https://pricify.in/" target="_blank" rel="noopener noreferrer">Live price by Pricify</a>
        </span>
      </footer>
      {showDetails && (
        <p className="hm-notes">
          Index and sector moves compare with the session open or the closing price a week or month earlier.
          Economic readings compare with the previous release in percentage points (pp) or basis points (bp).
          Their charts cover up to 12 reports. Select any row for dates and sources.
        </p>
      )}
    </section>
  )
}
