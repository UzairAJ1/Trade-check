// Physical commodities (silver, gold, ...). Priced per troy ounce in USD (treated as 1:1 with USDT).
// Trades are stored in ounces, so the P&L engine needs no changes; the trade form converts from
// grams / tola / kg for you.
export interface Commodity {
  symbol: string
  name: string
  color: string
}

export const COMMODITIES: Commodity[] = [
  { symbol: 'XAG', name: 'Silver', color: '#c0c7d1' },
  { symbol: 'XAU', name: 'Gold', color: '#f5c542' },
  { symbol: 'XPT', name: 'Platinum', color: '#9fb6c9' },
  { symbol: 'XPD', name: 'Palladium', color: '#b8a58c' },
]

export const isCommodity = (symbol: string) => COMMODITIES.some((c) => c.symbol === symbol.toUpperCase())
export const commodity = (symbol: string) => COMMODITIES.find((c) => c.symbol === symbol.toUpperCase())

const GRAMS_PER_OZ = 31.1034768

/** Units you can buy by. `oz` = troy ounces each unit is worth. */
export const UNITS = [
  { id: 'oz', label: 'oz', oz: 1 },
  { id: 'g', label: 'gram', oz: 1 / GRAMS_PER_OZ },
  { id: 'tola', label: 'tola', oz: 11.6638038 / GRAMS_PER_OZ },
  { id: 'kg', label: 'kg', oz: 1000 / GRAMS_PER_OZ },
] as const
export type UnitId = (typeof UNITS)[number]['id']

/** Live spot price per troy ounce (USD) for each commodity symbol. Unknown / failed ones are left out. */
export async function fetchCommodityPrices(symbols: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {}
  await Promise.all(
    symbols.filter(isCommodity).map(async (s) => {
      try {
        const res = await fetch(`https://api.gold-api.com/price/${s}`)
        if (!res.ok) return
        const j = (await res.json()) as { price?: number }
        if (typeof j.price === 'number' && j.price > 0) out[s] = j.price
      } catch {
        /* no live price */
      }
    }),
  )
  return out
}
