import { describe, expect, it } from 'vitest'
import { computePositions, OversellError, realizedPerSell, summarize, validateTrades, withPrices, type Trade } from './pnl'

let n = 0
const t = (side: 'buy' | 'sell', quantity: number, price: number, fee = 0, day = ++n, symbol = 'BTC'): Trade => ({
  id: `t${n}`,
  symbol,
  side,
  quantity,
  price,
  fee,
  executed_at: new Date(Date.UTC(2026, 0, day)).toISOString(),
})

describe('average cost P&L', () => {
  it('averages buys including fees', () => {
    const p = computePositions([t('buy', 1, 100, 1, 1), t('buy', 1, 200, 1, 2)]).get('BTC')!
    expect(p.quantity).toBe(2)
    expect(p.avgCost).toBeCloseTo(151)
    expect(p.costBasis).toBeCloseTo(302)
    expect(p.realized).toBe(0)
  })

  it('realizes P&L on a sell without changing avg cost', () => {
    const p = computePositions([t('buy', 2, 100, 0, 1), t('buy', 2, 200, 0, 2), t('sell', 1, 300, 2, 3)]).get('BTC')!
    expect(p.avgCost).toBeCloseTo(150)
    expect(p.realized).toBeCloseTo(148) // (300-150)*1 - 2
    expect(p.quantity).toBeCloseTo(3)
    expect(p.costBasis).toBeCloseTo(450)
  })

  it('resets on full close and starts a new position', () => {
    const trades = [t('buy', 1, 100, 0, 1), t('sell', 1, 80, 0, 2), t('buy', 1, 50, 0, 3)]
    const p = computePositions(trades).get('BTC')!
    expect(p.realized).toBeCloseTo(-20)
    expect(p.avgCost).toBeCloseTo(50)
    expect(p.openedAt).toBe(trades[2].executed_at)
  })

  it('sorts trades by time regardless of input order', () => {
    const buy = t('buy', 1, 100, 0, 1)
    const sell = t('sell', 1, 150, 0, 2)
    expect(computePositions([sell, buy]).get('BTC')!.realized).toBeCloseTo(50)
  })

  it('rejects selling more than held', () => {
    expect(() => computePositions([t('buy', 1, 100, 0, 1), t('sell', 2, 100, 0, 2)])).toThrow(OversellError)
    expect(validateTrades([t('sell', 1, 100, 0, 1)])).toMatch(/Cannot sell/)
  })

  it('tolerates floating-point dust on full close', () => {
    const p = computePositions([t('buy', 0.1, 10, 0, 1), t('buy', 0.2, 10, 0, 2), t('sell', 0.3, 10, 0, 3)]).get('BTC')!
    expect(p.quantity).toBe(0)
  })

  it('computes unrealized and summary with live prices', () => {
    const positions = computePositions([t('buy', 2, 100, 0, 1), t('sell', 1, 120, 0, 2), t('buy', 10, 1, 0, 3, 'XRP')])
    const priced = withPrices(positions.values(), { BTC: 150, XRP: 0.5 })
    const btc = priced.find((p) => p.symbol === 'BTC')!
    expect(btc.unrealized).toBeCloseTo(50)
    expect(btc.unrealizedPct).toBeCloseTo(50)
    const s = summarize(priced)
    expect(s.value).toBeCloseTo(155)
    expect(s.unrealized).toBeCloseTo(45)
    expect(s.realized).toBeCloseTo(20)
    expect(s.total).toBeCloseTo(65)
  })

  it('reports realized P&L per sell', () => {
    const sell = t('sell', 1, 130, 1, 2)
    expect(realizedPerSell([t('buy', 2, 100, 0, 1), sell]).get(sell.id)).toBeCloseTo(29)
  })
})
