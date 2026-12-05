// TradingView-style "Long Position" drawing for lightweight-charts:
// a green box from entry up to take-profit and a light-red box from entry down to stop-loss,
// starting at the candle where the position was opened and running to the right edge.
import type {
  AutoscaleInfo,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesPrimitive,
  SeriesAttachedParameter,
  Time,
} from 'lightweight-charts'
type CanvasRenderingTarget2D = Parameters<IPrimitivePaneRenderer['draw']>[0]

export interface LongPosition {
  startTime: number // seconds, candle open time
  entry: number
  takeProfit: number
  stopLoss: number
}

const GREEN_FILL = 'rgba(38, 166, 154, 0.22)'
const RED_FILL = 'rgba(239, 83, 80, 0.16)'
const GREEN_LINE = 'rgba(38, 166, 154, 0.9)'
const RED_LINE = 'rgba(239, 83, 80, 0.8)'
const ENTRY_LINE = 'rgba(220, 224, 255, 0.85)'

interface Coords {
  x: number
  entryY: number
  tpY: number
  slY: number
}

class Renderer implements IPrimitivePaneRenderer {
  constructor(private c: Coords | null) {}

  draw(target: CanvasRenderingTarget2D) {
    const c = this.c
    if (!c) return
    target.useBitmapCoordinateSpace(({ context: ctx, bitmapSize, horizontalPixelRatio: hr, verticalPixelRatio: vr }) => {
      const x = Math.max(0, Math.round(c.x * hr))
      const right = bitmapSize.width
      if (x >= right) return
      const e = Math.round(c.entryY * vr)
      const tp = Math.round(c.tpY * vr)
      const sl = Math.round(c.slY * vr)

      ctx.fillStyle = GREEN_FILL
      ctx.fillRect(x, Math.min(tp, e), right - x, Math.abs(e - tp))
      ctx.fillStyle = RED_FILL
      ctx.fillRect(x, Math.min(sl, e), right - x, Math.abs(sl - e))

      const line = (y: number, color: string, dash: number[]) => {
        ctx.strokeStyle = color
        ctx.lineWidth = Math.max(1, Math.round(hr))
        ctx.setLineDash(dash.map((d) => d * hr))
        ctx.beginPath()
        ctx.moveTo(x, y + 0.5)
        ctx.lineTo(right, y + 0.5)
        ctx.stroke()
      }
      line(tp, GREEN_LINE, [])
      line(sl, RED_LINE, [])
      line(e, ENTRY_LINE, [6, 4])
      ctx.setLineDash([])
    })
  }
}

class PaneView implements IPrimitivePaneView {
  coords: Coords | null = null
  zOrder() {
    return 'bottom' as const
  }
  renderer() {
    return new Renderer(this.coords)
  }
}

export class LongPositionPrimitive implements ISeriesPrimitive<Time> {
  private params: SeriesAttachedParameter<Time> | null = null
  private view = new PaneView()

  constructor(private position: LongPosition | null) {}

  attached(params: SeriesAttachedParameter<Time>) {
    this.params = params
  }

  detached() {
    this.params = null
  }

  setPosition(p: LongPosition | null) {
    this.position = p
    this.params?.requestUpdate()
  }

  updateAllViews() {
    const p = this.position
    const params = this.params
    if (!p || !params) {
      this.view.coords = null
      return
    }
    const { chart, series } = params
    const ts = chart.timeScale()
    // If the start candle is before the loaded data, start at the left edge.
    let x: number | null = ts.timeToCoordinate(p.startTime as Time)
    if (x == null) {
      const range = ts.getVisibleRange()
      x = range && p.startTime < Number(range.from) ? 0 : null
    }
    const entryY = series.priceToCoordinate(p.entry)
    const tpY = series.priceToCoordinate(p.takeProfit)
    const slY = series.priceToCoordinate(p.stopLoss)
    this.view.coords = x == null || entryY == null || tpY == null || slY == null ? null : { x, entryY, tpY, slY }
  }

  paneViews() {
    return [this.view]
  }

  // keep take-profit and stop-loss inside the visible price range
  autoscaleInfo(): AutoscaleInfo | null {
    const p = this.position
    if (!p) return null
    return { priceRange: { minValue: Math.min(p.stopLoss, p.entry), maxValue: Math.max(p.takeProfit, p.entry) } }
  }
}
