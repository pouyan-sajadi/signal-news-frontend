import { useEffect, useState } from 'react'
import {
  indices, keys, parseChart, parseQuote, sectors,
  type Horizon, type Quote, type Sample, type SymbolId,
} from '@/lib/marketMap'

const benchmarks = keys(indices)
const funds = keys(sectors)
const refreshMs = 5 * 60_000
const endpoint = 'https://pricify.in/api/proxy.php'

type Quotes = Partial<Record<SymbolId, Quote>>
type Charts = Partial<Record<SymbolId, Sample[]>>

async function request(symbol: SymbolId, signal: AbortSignal, range?: string) {
  const params = new URLSearchParams({ action: range ? 'stocks-chart' : 'stocks-detail', symbol })
  if (range) params.set('range', range)
  const response = await fetch(endpoint + '?' + params, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    credentials: 'omit',
  })
  if (!response.ok) throw new Error('Market data unavailable')
  return response.json()
}

// Bound concurrent work. A missing chart should never suppress a valid quote.
async function loadBatch(ids: SymbolId[], signal: AbortSignal, read: (id: SymbolId) => Promise<void>) {
  const queue = [...ids]
  const worker = async () => {
    while (!signal.aborted && queue.length) {
      const symbol = queue.shift()!
      try {
        await read(symbol)
      } catch {
        // Unavailable instruments are left blank. The next refresh will retry.
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
}

export function useMarketQuotes(horizon: Horizon) {
  const [quotes, setQuotes] = useState<Quotes>({})
  const [charts, setCharts] = useState<{ range: string; data: Charts }>()
  const [loading, setLoading] = useState(true)
  const [cycle, setCycle] = useState(0)
  const range = horizon === 'open' ? '1d' : '3mo'

  useEffect(() => {
    let last = Date.now()
    function refresh() {
      if (document.hidden || Date.now() - last < refreshMs) return
      last = Date.now()
      setCycle(n => n + 1)
    }
    const timer = window.setInterval(refresh, refreshMs)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    // Show the benchmarks as soon as they arrive. A slow sector should
    // never hold up the first three rows, or mix two batches in a ranking.
    async function load() {
      const next: Quotes = {}
      for (const group of [benchmarks, funds]) {
        await loadBatch(group, signal, async id => {
          const q = parseQuote(await request(id, signal), id, Date.now())
          if (q) next[id] = q
        })
        if (signal.aborted) return
        if (group === benchmarks && cycle === 0) setQuotes({ ...next })
      }
      setQuotes(next)
      setLoading(false)
    }
    void load()
    return () => controller.abort()
  }, [cycle])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const next: Charts = {}
    void loadBatch([...benchmarks, ...funds], signal, async id => {
      next[id] = parseChart(await request(id, signal, range), id, range)
    }).then(() => {
      if (!signal.aborted) setCharts({ range, data: next })
    })
    return () => controller.abort()
  }, [range, cycle])

  return { quotes, charts: charts?.range === range ? charts.data : undefined, loading }
}
