export function usd(n: number, opts: { sign?: boolean } = {}): string {
  const abs = Math.abs(n)
  const digits = abs === 0 ? 2 : abs < 0.01 ? 6 : abs < 1 ? 4 : 2
  const s = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: digits })
  const sign = n < 0 ? '-' : opts.sign && n > 0 ? '+' : ''
  return `${sign}${s} USDT`
}

export function price(n: number): string {
  const abs = Math.abs(n)
  const digits = abs >= 1000 ? 2 : abs >= 1 ? 4 : abs >= 0.01 ? 6 : 8
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: digits })
}

export function qty(n: number): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: 8 })
}

export function pct(n: number): string {
  return `${n > 0 ? '+' : ''}${n.toFixed(2)}%`
}

export function pnlClass(n: number): string {
  return n > 0 ? 'text-up' : n < 0 ? 'text-down' : 'text-muted'
}

export function date(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** ISO string -> value for <input type="datetime-local"> in local time. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso)
  const off = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - off).toISOString().slice(0, 16)
}

/** PKR amount from a USDT amount, e.g. "Rs 12,345" or "+Rs 1.2M". */
export function pkr(usdt: number, rate: number, opts: { sign?: boolean; compact?: boolean } = {}): string {
  const n = usdt * rate
  const abs = Math.abs(n)
  const s = opts.compact && abs >= 1e5
    ? abs.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 })
    : abs.toLocaleString('en-US', { maximumFractionDigits: abs < 100 ? 2 : 0 })
  const sign = n < 0 ? '-' : opts.sign && n > 0 ? '+' : ''
  return `${sign}Rs ${s}`
}
