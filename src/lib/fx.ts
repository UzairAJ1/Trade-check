// USDT -> PKR rate. Primary: USDT/PKR from the free currency-api; fallback: USD/PKR (USDT ≈ USD).
const KEY = 'tc.fx.pkr.v1'
const MAX_AGE = 3 * 3600_000

export interface FxRate {
  rate: number
  at: number // when fetched (ms)
}

export function cachedPkr(): FxRate | null {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? 'null') as FxRate | null
    return c && c.rate > 0 ? c : null
  } catch {
    return null
  }
}

async function fromCurrencyApi(): Promise<number> {
  const res = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usdt.json')
  if (!res.ok) throw new Error(String(res.status))
  const rate = Number((await res.json())?.usdt?.pkr)
  if (!(rate > 0)) throw new Error('no rate')
  return rate
}

async function fromErApi(): Promise<number> {
  const res = await fetch('https://open.er-api.com/v6/latest/USD')
  if (!res.ok) throw new Error(String(res.status))
  const rate = Number((await res.json())?.rates?.PKR)
  if (!(rate > 0)) throw new Error('no rate')
  return rate
}

/** Cached for 3 hours; falls back to the last known rate when offline. */
export async function fetchPkr(): Promise<FxRate | null> {
  const cached = cachedPkr()
  if (cached && Date.now() - cached.at < MAX_AGE) return cached
  for (const source of [fromCurrencyApi, fromErApi]) {
    try {
      const fx = { rate: await source(), at: Date.now() }
      localStorage.setItem(KEY, JSON.stringify(fx))
      return fx
    } catch {
      /* try next */
    }
  }
  return cached
}
