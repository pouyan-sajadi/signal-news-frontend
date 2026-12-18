import { useState } from 'react'
import {
  breadth,
  indexes,
  indicators,
  keys,
  periods,
  sectors,
  takeaway,
  type Indicator,
  type MarketSnapshot,
  type Period,
  type SymbolId,
} from '@/lib/marketMap'
import './MarketMap.css'

const gains = ['#ddf0e9', '#c5e8dd', '#9edcc9', '#70cbb2', '#3fb194', '#0d7966', '#005849']
const losses = ['#f9e9e9', '#f8d7d6', '#f4baba', '#e99a9b', '#dd8187', '#ae4150', '#8a2a3a']
const labels = { ...indexes, ...sectors }
const sources = {
  cpi: 'https://www.bls.gov/charts/consumer-price-index/consumer-price-index-by-category.htm',
  jobs: 'https://www.bls.gov/charts/employment-situation/civilian-unemployment-rate.htm',
  treasury:
    'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve',
}

function heat(value: number | undefined) {
  if (!value) return { background: '#e3e9f1', color: '#435770' }
  const step = [0.5, 1, 1.5, 2, 3, 5].filter((limit) => Math.abs(value) >= limit).length
  return {
    background: (value < 0 ? losses : gains)[step],
    color: step >= 5 ? '#fff' : value < 0 ? '#501622' : '#063d35',
  }
}

function percent(value?: number) {
  if (value === undefined) return '—'
  return `${value < 0 ? '−' : value > 0 ? '+' : ''}${Math.abs(value).toFixed(2)}%`
}

function changeColor(value?: number) {
  return !value ? '' : value < 0 ? 'hm-down' : 'hm-up'
}

function when(date: string, monthly = false, year = false) {
  return new Date(date + 'T00:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: monthly ? undefined : 'numeric',
    year: year ? 'numeric' : undefined,
    timeZone: 'UTC',
  })
}

function ReadingDetail({ data, id }: { data: MarketSnapshot; id: Indicator }) {
  const reading = data.macro[id]
  if (!reading) return null
  const title = { cpi: 'Annual CPI inflation', jobs: 'US unemployment', treasury: '10-year yield' }[id]
  const monthly = id !== 'treasury'
  const rate = (n: number) => n.toFixed(monthly ? 1 : 2) + '%'
  return (
    <div className="hm-detail">
      <span>
        {title} · {when(reading.date, monthly, true)} · <b>{rate(reading.value)}</b>
        {reading.previousDate &&
          reading.previous !== undefined &&
          ` vs ${rate(reading.previous)} ${monthly ? 'in' : 'on'} ${when(reading.previousDate, monthly)}`}
      </span>
      <a href={sources[id]} target="_blank" rel="noopener noreferrer">
        {monthly ? 'BLS' : 'Treasury'} ↗
      </a>
    </div>
  )
}

function PriceDetail({ data, id }: { data: MarketSnapshot; id: SymbolId }) {
  const index = id in indexes
  const url = index
    ? 'https://fred.stlouisfed.org/series/' + id
    : `https://stockanalysis.com/etf/${id.toLowerCase()}/history/`
  return (
    <div className="hm-detail">
      <a href={url} target="_blank" rel="noopener noreferrer">
        {index ? labels[id] : id} ↗
      </a>
      {keys(periods).map((p) => {
        const value = data.returns[id]?.[p]
        return (
          <span key={p}>
            {periods[p]} <b className={changeColor(value)}>{percent(value)}</b>
          </span>
        )
      })}
    </div>
  )
}

export function MarketMap({ data }: { data: MarketSnapshot }) {
  const [selected, setSelected] = useState<SymbolId | Indicator | null>(null)
  const [range, setRange] = useState<Period>('day')
  const available = keys(periods).filter((p) => data.comparisons[p])
  const period = available.includes(range) ? range : (available[0] ?? 'day')
  const { up, total } = breadth(data, period)
  const hasPrices = available.length > 0
  const hasIndexes = keys(indexes).some((id) => data.returns[id]?.[period] !== undefined)
  const readings = keys(indicators).filter((id) => data.macro[id])

  function selection(id: SymbolId | Indicator) {
    return { 'aria-pressed': selected === id, onClick: () => setSelected(id === selected ? null : id) }
  }

  return (
    <section className="market-map scan-module" aria-label="Markets and economy">
      <div className="hm-board">
        <header className="hm-title">
          <h3>{hasPrices ? 'Markets & economy' : 'US economy'}</h3>
          {hasPrices && (
            <div role="group" aria-label="Price change period" className="hm-ranges">
              {keys(periods).map((p) => (
                <button
                  key={p}
                  type="button"
                  disabled={!data.comparisons[p]}
                  aria-pressed={period === p}
                  aria-label={`One ${p}`}
                  onClick={() => {
                    setRange(p)
                    setSelected(null)
                  }}
                >
                  {periods[p]}
                </button>
              ))}
            </div>
          )}
        </header>
        {hasIndexes && (
          <div className="hm-strip" role="group" aria-label="US market indexes">
            {keys(indexes).map((id) => {
              const value = data.returns[id]?.[period]
              return (
                <button type="button" key={id} {...selection(id)} disabled={value === undefined}>
                  <span>{indexes[id]}</span>
                  <b className={changeColor(value)}>{percent(value)}</b>
                </button>
              )
            })}
          </div>
        )}
        {total > 0 && (
          <div className="hm-quilt" role="group" aria-label="US sector ETF price changes">
            <div className="hm-count">
              <b>
                {up} of {total}
              </b>
              <span>sectors up</span>
            </div>
            {keys(sectors).map((id) => {
              const value = data.returns[id]?.[period]
              return (
                <button
                  type="button"
                  key={id}
                  {...selection(id)}
                  className="hm-patch"
                  style={heat(value)}
                  aria-label={`${sectors[id]} ETF ${id}, ${percent(value)} over one ${period}`}
                  disabled={value === undefined}
                >
                  {id === 'XLC' ? (
                    <span>
                      <span className="hm-wide">Communications</span>
                      <span className="hm-compact">Comms</span>
                    </span>
                  ) : (
                    <span>{sectors[id]}</span>
                  )}
                  <b>{percent(value)}</b>
                </button>
              )
            })}
          </div>
        )}
        <div className="hm-caption" role="status" aria-live="polite">
          {selected ? (
            selected in indicators ? (
              <ReadingDetail data={data} id={selected as Indicator} />
            ) : (
              <PriceDetail data={data} id={selected as SymbolId} />
            )
          ) : hasPrices ? (
            takeaway(data, period)
          ) : (
            'Select a reading for its source and details.'
          )}
        </div>
        {readings.length > 0 && (
          <div
            className="hm-macro"
            role="group"
            aria-label="Latest US economic readings"
            style={{ gridTemplateColumns: `repeat(${readings.length}, minmax(0, 1fr))` }}
          >
            {readings.map((id) => {
              const reading = data.macro[id]!
              return (
                <button key={id} type="button" {...selection(id)}>
                  <span>{indicators[id]}</span>
                  <b>{reading.value.toFixed(id === 'treasury' ? 2 : 1)}%</b>
                  <small>
                    {when(reading.date, id !== 'treasury', id !== 'treasury' && id !== 'cpi')}
                    {id === 'cpi' && ' · annual CPI'}
                  </small>
                </button>
              )
            })}
          </div>
        )}
        {hasPrices && data.date && (
          <footer className="hm-foot">
            <span>
              US close · <time dateTime={data.date}>{when(data.date, false, true)}</time>
            </span>
            <span>Sector ETFs · Price change</span>
            {import.meta.env.DEV ? (
              <span>Preview data</span>
            ) : (
              <a href="https://eulerpool.com" target="_blank" rel="noopener noreferrer">
                Data by Eulerpool
              </a>
            )}
          </footer>
        )}
      </div>
    </section>
  )
}
