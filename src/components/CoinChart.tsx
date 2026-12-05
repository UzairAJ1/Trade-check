import { useEffect, useRef, useState } from 'react'
import {
  CandlestickSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  CrosshairMode,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type Time,
} from 'lightweight-charts'
import { bucketTime, fetchCandles, type Candle, type Interval } from '../lib/binance'
import { LongPositionPrimitive, type LongPosition } from '../lib/positionPrimitive'
import type { Trade } from '../lib/pnl'
import { price as fmtPrice, qty as fmtQty } from '../lib/format'

interface Props {
  symbol: string
  interval: Interval
  trades: Trade[]
  position: { openedAt: string; entry: number; takeProfit: number; stopLoss: number } | null
  livePrice?: number
}

export function CoinChart({ symbol, interval, trades, position, livePrice }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const markersRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null)
  const primitiveRef = useRef<LongPositionPrimitive | null>(null)
  const lastCandle = useRef<Candle | null>(null)
  const [candles, setCandles] = useState<Candle[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  // create chart once
  useEffect(() => {
    if (!el.current) return
    const chart = createChart(el.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#8a8fb3',
        fontFamily: 'Inter, system-ui, sans-serif',
        attributionLogo: false,
      },
      grid: { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.08)', scaleMargins: { top: 0.12, bottom: 0.08 } },
      timeScale: { borderColor: 'rgba(255,255,255,0.08)', rightOffset: 8 },
      crosshair: { mode: CrosshairMode.Normal },
    })
    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#26a69a',
      downColor: '#ef5350',
      borderVisible: false,
      wickUpColor: '#26a69a',
      wickDownColor: '#ef5350',
      priceFormat: { type: 'custom', formatter: (p: number) => fmtPrice(p), minMove: 1e-8 },
    })
    const primitive = new LongPositionPrimitive(null)
    series.attachPrimitive(primitive)
    chartRef.current = chart
    seriesRef.current = series
    primitiveRef.current = primitive
    markersRef.current = createSeriesMarkers(series, [])
    return () => {
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
    }
  }, [])

  // load candles
  useEffect(() => {
    let alive = true
    setCandles(null)
    setError(null)
    fetchCandles(symbol, interval)
      .then((c) => alive && setCandles(c))
      .catch((e: Error) => alive && setError(`${symbol}/USDT chart unavailable: ${e.message}`))
    return () => {
      alive = false
    }
  }, [symbol, interval])

  useEffect(() => {
    if (!candles || !seriesRef.current) return
    seriesRef.current.setData(candles.map((c) => ({ ...c, time: c.time as Time })))
    lastCandle.current = candles.at(-1) ?? null
    chartRef.current?.timeScale().setVisibleLogicalRange({ from: Math.max(0, candles.length - (interval === '1d' ? 120 : 80)), to: candles.length + 8 })
  }, [candles, interval])

  // live price ticks into the last candle
  useEffect(() => {
    const c = lastCandle.current
    if (!c || livePrice == null || !seriesRef.current) return
    const next = { ...c, close: livePrice, high: Math.max(c.high, livePrice), low: Math.min(c.low, livePrice) }
    lastCandle.current = next
    seriesRef.current.update({ ...next, time: next.time as Time })
  }, [livePrice])

  // buy / sell markers
  useEffect(() => {
    if (!candles || !markersRef.current) return
    const first = candles[0]?.time ?? 0
    const markers: SeriesMarker<Time>[] = [...trades]
      .sort((a, b) => a.executed_at.localeCompare(b.executed_at))
      .map((t) => ({ t, time: bucketTime(t.executed_at, interval) }))
      .filter(({ time }) => time >= first)
      .map(({ t, time }) =>
        t.side === 'buy'
          ? { time: time as Time, position: 'belowBar', shape: 'arrowUp', color: '#26d0a2', text: `B ${fmtQty(t.quantity)}` }
          : { time: time as Time, position: 'aboveBar', shape: 'arrowDown', color: '#ff6b81', text: `S ${fmtQty(t.quantity)}` },
      )
    markersRef.current.setMarkers(markers)
  }, [trades, candles, interval])

  // long position zones + entry price line
  useEffect(() => {
    const series = seriesRef.current
    if (!series || !candles) return
    const lp: LongPosition | null = position
      ? { startTime: bucketTime(position.openedAt, interval), entry: position.entry, takeProfit: position.takeProfit, stopLoss: position.stopLoss }
      : null
    primitiveRef.current?.setPosition(lp)
    if (!position) return
    const lines = [
      series.createPriceLine({ price: position.entry, color: '#dce0ff', lineStyle: LineStyle.Dashed, lineWidth: 1, axisLabelVisible: true, title: 'Entry', lineVisible: false }),
      series.createPriceLine({ price: position.takeProfit, color: '#26a69a', lineWidth: 1, axisLabelVisible: true, title: 'TP', lineVisible: false }),
      series.createPriceLine({ price: position.stopLoss, color: '#ef5350', lineWidth: 1, axisLabelVisible: true, title: 'SL', lineVisible: false }),
    ]
    return () => lines.forEach((l) => series.removePriceLine(l))
  }, [position, candles, interval])

  return (
    <div className="relative h-[360px] w-full sm:h-[420px]">
      <div ref={el} className="absolute inset-0" />
      {!candles && !error && <div className="absolute inset-0 grid place-items-center text-sm text-muted">Loading chart…</div>}
      {error && <div className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-muted">{error}</div>}
    </div>
  )
}
