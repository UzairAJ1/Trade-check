// Take-profit / stop-loss used until you set your own for a coin.
export const DEFAULT_TP = 0.1 // +10% above average entry
export const DEFAULT_SL = 0.05 // -5% below average entry

export function resolveTargets(entry: number, target?: { take_profit: number | null; stop_loss: number | null }) {
  return {
    tp: target?.take_profit ?? entry * (1 + DEFAULT_TP),
    sl: target?.stop_loss ?? entry * (1 - DEFAULT_SL),
    isDefault: !target?.take_profit,
  }
}

export interface TpProgress {
  progress: number // 0..1 of the way from entry to take-profit (clamped)
  toTpPct: number // % price still needs to rise to hit TP (0 when reached)
  reached: boolean
  belowEntry: boolean
  toSlPct: number // % drop from current price to stop-loss
}

export function tpProgress(price: number, entry: number, tp: number, sl: number): TpProgress {
  const span = tp - entry
  const raw = span > 0 ? (price - entry) / span : 0
  return {
    progress: Math.min(1, Math.max(0, raw)),
    toTpPct: price >= tp ? 0 : ((tp - price) / price) * 100,
    reached: price >= tp,
    belowEntry: price < entry,
    toSlPct: ((price - sl) / price) * 100,
  }
}
