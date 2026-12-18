import { createElement, useEffect, useState } from 'react'
import { benchmarks, indicators, keys, sectors, type Indicator, type MarketSnapshot } from '@/lib/marketMap'
import './MarketMap.css'

const widgetName = 'tv-ticker-tag'
const widgetScript = 'https://widgets.tradingview-widget.com/w/en/tv-ticker-tag.js'
const sources = {
  cpi: 'https://www.bls.gov/charts/consumer-price-index/consumer-price-index-by-category.htm',
  jobs: 'https://www.bls.gov/charts/employment-situation/civilian-unemployment-rate.htm',
  treasury:
    'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve',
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

type QuoteStatus = 'loading' | 'ready' | 'unavailable'

function useTickerWidget() {
  const [status, setStatus] = useState<QuoteStatus>(() =>
    customElements.get(widgetName) ? 'ready' : 'loading',
  )

  useEffect(() => {
    // A single loader serves every tag, including after a route change.
    let script = document.querySelector<HTMLScriptElement>(`script[src="${widgetScript}"]`)
    if (!script) {
      script = document.createElement('script')
      script.type = 'module'
      script.src = widgetScript
      document.head.appendChild(script)
    }

    let active = true
    const unavailable = () => {
      if (active) setStatus('unavailable')
    }
    script.addEventListener('error', unavailable)
    const timeout = window.setTimeout(unavailable, 15000)
    void customElements.whenDefined(widgetName).then(() => {
      window.clearTimeout(timeout)
      if (active) setStatus('ready')
    })
    return () => {
      active = false
      script.removeEventListener('error', unavailable)
      window.clearTimeout(timeout)
    }
  }, [])

  return status
}

function QuoteTile({ label, symbol, status }: { label: string; symbol: string; status: QuoteStatus }) {
  return (
    <div className="hm-quote">
      <span className="hm-quote-name">{label}</span>
      {status === 'ready' ? (
        // The widget supports a custom display name. Use an invisible label here
        // because our own sector label sits directly above the percentage.
        createElement(widgetName, { symbol, 'hide-background': '', 'preserve-text': '' }, '\u200b')
      ) : (
        <a
          href={`https://www.tradingview.com/symbols/${symbol.replace(':', '-')}/`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="sr-only">{label} quote</span>— ↗
        </a>
      )}
    </div>
  )
}

export function MarketMap({ data }: { data: MarketSnapshot | null }) {
  const [selected, setSelected] = useState<Indicator | null>(null)
  const status = useTickerWidget()
  const readings = keys(indicators).filter((id) => data?.macro[id])

  return (
    <section className="market-map scan-module" aria-label="Markets and economy">
      <div className="hm-board">
        <header className="module-head hm-title">
          <h3>Markets &amp; economy</h3>
          <span className="hm-status">Intraday · delayed</span>
        </header>
        <div className="hm-strip" role="group" aria-label="US benchmark ETFs">
          {benchmarks.map(({ symbol, label }) => (
            <QuoteTile key={symbol} symbol={symbol} label={label} status={status} />
          ))}
        </div>
        <div className="hm-quilt" role="group" aria-label="US sector ETFs">
          {keys(sectors).map((id) => (
            <QuoteTile
              key={id}
              symbol={`AMEX:${id}`}
              label={id === 'XLC' ? 'Comms' : sectors[id]}
              status={status}
            />
          ))}
        </div>
        <footer className="hm-foot">
          <span>
            Daily change ·{' '}
            {status === 'loading'
              ? 'Loading quotes…'
              : status === 'unavailable'
                ? 'Quotes unavailable'
                : 'Updates during trading'}
          </span>
          <a href="https://www.tradingview.com/markets/" target="_blank" rel="noopener noreferrer">
            Data by TradingView ↗
          </a>
        </footer>

        {readings.length > 0 && data && (
          <>
            <div
              className="hm-macro"
              role="group"
              aria-label="Latest US economic readings"
              style={{ gridTemplateColumns: `repeat(${readings.length}, minmax(0, 1fr))` }}
            >
              {readings.map((id) => {
                const reading = data.macro[id]!
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected === id}
                    onClick={() => setSelected(selected === id ? null : id)}
                  >
                    <span>{indicators[id]}</span>
                    <b>{reading.value.toFixed(id === 'treasury' ? 2 : 1)}%</b>
                    <small>
                      {when(reading.date, id !== 'treasury', id === 'jobs')}
                      {id === 'cpi' && ' · annual CPI'}
                    </small>
                  </button>
                )
              })}
            </div>
            {selected && (
              <div className="hm-caption" role="status">
                <ReadingDetail data={data} id={selected} />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
