import { describe, expect, it } from 'vitest'
import { resolveTargets, tpProgress } from './targets'

describe('take-profit progress', () => {
  it('uses +10% / -5% defaults until targets are set', () => {
    const d = resolveTargets(100)
    expect(d.tp).toBeCloseTo(110)
    expect(d.sl).toBeCloseTo(95)
    expect(d.isDefault).toBe(true)
    expect(resolveTargets(100, { take_profit: 150, stop_loss: 80 })).toEqual({ tp: 150, sl: 80, isDefault: false })
  })

  it('measures progress from entry to TP and the % move still needed', () => {
    const g = tpProgress(125, 100, 150, 90)
    expect(g.progress).toBeCloseTo(0.5)
    expect(g.toTpPct).toBeCloseTo(20) // 125 -> 150
    expect(g.reached).toBe(false)
  })

  it('clamps below entry and above TP', () => {
    const below = tpProgress(95, 100, 150, 90)
    expect(below.progress).toBe(0)
    expect(below.belowEntry).toBe(true)
    expect(below.toSlPct).toBeCloseTo(5.263, 2) // 95 -> 90
    const hit = tpProgress(160, 100, 150, 90)
    expect(hit.progress).toBe(1)
    expect(hit.reached).toBe(true)
    expect(hit.toTpPct).toBe(0)
  })
})
