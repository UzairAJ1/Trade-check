import { useState } from 'react'
import { iconUrl } from '../lib/binance'
import { commodity } from '../lib/commodities'

const HUES = [190, 260, 160, 30, 330, 210, 100]

export function CoinIcon({ symbol, size = 40 }: { symbol: string; size?: number }) {
  const [failed, setFailed] = useState(false)
  const metal = commodity(symbol)
  if (metal) {
    return (
      <div
        className="grid shrink-0 place-items-center rounded-full font-bold text-black/70"
        style={{ width: size, height: size, fontSize: size * 0.36, background: `linear-gradient(135deg, ${metal.color}, ${metal.color}99)` }}
      >
        {symbol.slice(1)}
      </div>
    )
  }
  if (failed) {
    const hue = HUES[[...symbol].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length]
    return (
      <div
        className="grid shrink-0 place-items-center rounded-full font-semibold text-white"
        style={{ width: size, height: size, fontSize: size * 0.36, background: `linear-gradient(135deg, hsl(${hue} 80% 55%), hsl(${hue + 40} 70% 45%))` }}
      >
        {symbol.slice(0, 3)}
      </div>
    )
  }
  return <img src={iconUrl(symbol)} alt={symbol} width={size} height={size} className="shrink-0 rounded-full" onError={() => setFailed(true)} />
}
