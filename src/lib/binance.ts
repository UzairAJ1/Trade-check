// Binance public market data (no API key). Everything is quoted in USDT.
import { fetchCommodityPrices, isCommodity } from './commodities'
const BASE = 'https://data-api.binance.vision/api/v3'

export type Interval = '1d' | '1w'

export interface Candle {
  time: number // seconds, candle open (UTC)
  open: number
  high: number
  low: number
  close: number
}

export interface Ticker {
  price: number
  changePct: number // 24h
}

const pair = (symbol: string) => `${symbol.toUpperCase()}USDT`

async function get<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path)
  if (!res.ok) throw new Error(`Market data error ${res.status}`)
  return res.json() as Promise<T>
}

export async function fetchTickers(symbols: string[]): Promise<Record<string, Ticker>> {
  const all = [...new Set(symbols.map((s) => s.toUpperCase()))].filter((s) => s !== 'USDT')
  const list = all.filter((s) => !isCommodity(s))
  const out: Record<string, Ticker> = { USDT: { price: 1, changePct: 0 } }
  const metals = all.filter(isCommodity)
  const metalsDone = metals.length
    ? fetchCommodityPrices(metals).then((m) => {
        for (const [s, price] of Object.entries(m)) out[s] = { price, changePct: 0 }
      })
    : Promise.resolve()
  if (!list.length) {
    await metalsDone
    return out
  }
  // Ask for all at once; if one symbol is unknown Binance rejects the whole call, so fall back to one by one.
  type Row = { symbol: string; openPrice: string; lastPrice: string }
  const toTicker = (r: Row): Ticker => {
    const open = +r.openPrice, last = +r.lastPrice
    return { price: last, changePct: open > 0 ? ((last - open) / open) * 100 : 0 }
  }
  try {
    const rows = await get<Row[]>(`/ticker/24hr?type=MINI&symbols=${encodeURIComponent(JSON.stringify(list.map(pair)))}`)
    for (const r of rows) out[r.symbol.replace(/USDT$/, '')] = toTicker(r)
  } catch {
    await Promise.all(
      list.map(async (s) => {
        try {
          out[s] = toTicker(await get<Row>(`/ticker/24hr?type=MINI&symbol=${pair(s)}`))
        } catch {
          /* unknown on Binance: no live price */
        }
      }),
    )
  }
  await metalsDone
  return out
}

export async function fetchCandles(symbol: string, interval: Interval): Promise<Candle[]> {
  const limit = interval === '1d' ? 1000 : 500
  const rows = await get<(string | number)[][]>(`/klines?symbol=${pair(symbol)}&interval=${interval}&limit=${limit}`)
  return rows.map((r) => ({ time: Number(r[0]) / 1000, open: +r[1], high: +r[2], low: +r[3], close: +r[4] }))
}

const LEVERAGED = /(UP|DOWN|BULL|BEAR)$/
const SYMBOLS_KEY = 'tc.symbols.v1'

/** Coins tradable against USDT, cached for a day. */
export async function fetchSymbols(): Promise<string[]> {
  try {
    const cached = JSON.parse(localStorage.getItem(SYMBOLS_KEY) ?? 'null') as { at: number; list: string[] } | null
    if (cached && Date.now() - cached.at < 86400_000) return cached.list
  } catch {
    /* ignore */
  }
  const rows = await get<{ symbol: string }[]>('/ticker/price')
  const list = rows
    .map((r) => r.symbol)
    .filter((s) => s.endsWith('USDT'))
    .map((s) => s.slice(0, -4))
    .filter((s) => s && !LEVERAGED.test(s))
    .sort()
  localStorage.setItem(SYMBOLS_KEY, JSON.stringify({ at: Date.now(), list }))
  return list
}

/** Candle open time (seconds) that contains the given date, matching Binance's UTC buckets (weeks start Monday). */
export function bucketTime(iso: string, interval: Interval): number {
  const d = new Date(iso)
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  if (interval === '1d') return day / 1000
  const dow = (d.getUTCDay() + 6) % 7 // Monday = 0
  return (day - dow * 86400_000) / 1000
}

export const iconUrl = (symbol: string) =>
  `https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons@master/svg/color/${symbol.toLowerCase()}.svg`
