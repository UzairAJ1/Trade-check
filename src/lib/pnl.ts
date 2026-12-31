// Average-cost P&L engine. All money values are in USDT.
//
// Buy:  cost basis grows by qty * price + fee; avg cost = cost basis / qty held.
// Sell: realized += qty * (sellPrice - avgCost) - fee; cost basis shrinks by qty * avgCost.
//       Average cost does not change on a sell.
// When the holding goes back to zero the position is closed and the next buy starts a new one.

export type Side = 'buy' | 'sell'

export interface Trade {
  id: string
  symbol: string
  side: Side
  quantity: number
  price: number
  fee: number
  executed_at: string // ISO timestamp
  wallet?: string
  notes?: string | null
}

export interface Position {
  symbol: string
  quantity: number
  avgCost: number
  costBasis: number // quantity * avgCost
  realized: number
  invested: number // total spent on buys incl. fees, all time
  fees: number
  tradeCount: number
  openedAt: string | null // first buy of the currently open position
}

export interface PositionWithPrice extends Position {
  price: number | null
  value: number
  unrealized: number
  unrealizedPct: number
}

export interface Summary {
  value: number
  costBasis: number
  unrealized: number
  unrealizedPct: number
  realized: number
  total: number
}

// Quantities below this are treated as zero, to absorb floating-point dust.
const DUST = 1e-12

export class OversellError extends Error {
  constructor(public symbol: string, public available: number, public requested: number) {
    super(`Cannot sell ${requested} ${symbol}: only ${available} held at that time`)
  }
}

export function sortTrades<T extends Trade>(trades: T[]): T[] {
  // Compare real instants (DB and client timestamps differ in format), and at the
  // same instant put buys before sells so a quick round trip never looks like an oversell.
  const side = (t: Trade) => (t.side === 'buy' ? 0 : 1)
  return [...trades].sort(
    (a, b) => Date.parse(a.executed_at) - Date.parse(b.executed_at) || side(a) - side(b) || a.id.localeCompare(b.id),
  )
}

function emptyPosition(symbol: string): Position {
  return { symbol, quantity: 0, avgCost: 0, costBasis: 0, realized: 0, invested: 0, fees: 0, tradeCount: 0, openedAt: null }
}

function apply(p: Position, t: Trade): void {
  p.tradeCount++
  p.fees += t.fee
  if (t.side === 'buy') {
    if (p.quantity <= DUST) p.openedAt = t.executed_at
    p.costBasis += t.quantity * t.price + t.fee
    p.invested += t.quantity * t.price + t.fee
    p.quantity += t.quantity
    p.avgCost = p.costBasis / p.quantity
  } else {
    if (t.quantity > p.quantity + DUST * Math.max(1, p.quantity)) {
      throw new OversellError(t.symbol, p.quantity, t.quantity)
    }
    p.realized += t.quantity * (t.price - p.avgCost) - t.fee
    p.quantity -= t.quantity
    if (p.quantity <= DUST) {
      p.quantity = 0
      p.costBasis = 0
      p.avgCost = 0
      p.openedAt = null
    } else {
      p.costBasis = p.quantity * p.avgCost
    }
  }
}

/** Positions per symbol, replaying trades in time order. Throws OversellError on an impossible sell. */
export function computePositions(trades: Trade[]): Map<string, Position> {
  const positions = new Map<string, Position>()
  for (const t of sortTrades(trades)) {
    let p = positions.get(t.symbol)
    if (!p) positions.set(t.symbol, (p = emptyPosition(t.symbol)))
    apply(p, t)
  }
  return positions
}

/** Quantity of `symbol` held at `at` (ISO), ignoring trade `excludeId`; plus the first buy's time. */
export function heldAt(trades: Trade[], symbol: string, at: string, excludeId?: string): { held: number; firstBuy: string | null } {
  const time = Date.parse(at)
  let held = 0
  let firstBuy: string | null = null
  for (const t of sortTrades(trades)) {
    if (t.symbol !== symbol || t.id === excludeId) continue
    if (t.side === 'buy' && firstBuy === null) firstBuy = t.executed_at
    if (Date.parse(t.executed_at) > time) continue
    held += t.side === 'buy' ? t.quantity : -t.quantity
  }
  return { held: Math.max(0, held), firstBuy }
}

/** Checks a whole trade list without throwing; returns an error message or null. */
export function validateTrades(trades: Trade[]): string | null {
  try {
    computePositions(trades)
    return null
  } catch (e) {
    return e instanceof OversellError ? e.message : String(e)
  }
}

export function withPrices(positions: Iterable<Position>, prices: Record<string, number | undefined>): PositionWithPrice[] {
  const out: PositionWithPrice[] = []
  for (const p of positions) {
    const price = prices[p.symbol] ?? null
    const value = price == null ? p.costBasis : p.quantity * price
    const unrealized = price == null ? 0 : value - p.costBasis
    out.push({ ...p, price, value, unrealized, unrealizedPct: p.costBasis > 0 ? (unrealized / p.costBasis) * 100 : 0 })
  }
  return out.sort((a, b) => b.value - a.value || b.realized - a.realized)
}

export function summarize(positions: PositionWithPrice[]): Summary {
  let value = 0, costBasis = 0, unrealized = 0, realized = 0
  for (const p of positions) {
    value += p.value
    costBasis += p.costBasis
    unrealized += p.unrealized
    realized += p.realized
  }
  return {
    value,
    costBasis,
    unrealized,
    unrealizedPct: costBasis > 0 ? (unrealized / costBasis) * 100 : 0,
    realized,
    total: unrealized + realized,
  }
}

/** Realized P&L of each sell (for the history list), keyed by trade id. */
export function realizedPerSell(trades: Trade[]): Map<string, number> {
  const out = new Map<string, number>()
  const positions = new Map<string, Position>()
  for (const t of sortTrades(trades)) {
    let p = positions.get(t.symbol)
    if (!p) positions.set(t.symbol, (p = emptyPosition(t.symbol)))
    const before = p.realized
    try {
      apply(p, t)
    } catch {
      continue
    }
    if (t.side === 'sell') out.set(t.id, p.realized - before)
  }
  return out
}

/** USDT received from selling (after fees). Buys are assumed to be funded from outside the app. */
export function salesProceeds(trades: Trade[]): number {
  return trades.reduce((s, t) => (t.side === 'sell' ? s + t.quantity * t.price - t.fee : s), 0)
}
