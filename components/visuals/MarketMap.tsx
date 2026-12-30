import type { CSSProperties } from 'react'

export type MapStock = { sym: string; name: string; sector: string; ltp: number; pctChg: number; level: string }
type Box = { x: number; y: number; w: number; h: number }

/** Squarified treemap: fills the box with one rectangle per value, kept as square as possible. Values must be sorted, largest first. */
export function squarify(values: number[], box: Box): Box[] {
  const out: Box[] = []
  let { x, y, w, h } = box
  let left = values.reduce((a, b) => a + b, 0)
  let i = 0
  while (i < values.length) {
    const side = Math.min(w, h)
    const area = (w * h) / left
    let n = 0
    let sum = 0
    let worst = Infinity
    // Add to the row while that makes its worst rectangle squarer
    while (i + n < values.length) {
      const s = sum + values[i + n]
      const thick = (s * area) / side
      const ratio = Math.max(...values.slice(i, i + n + 1).map((v) => { const l = (v * area) / thick; return Math.max(l / thick, thick / l) }))
      if (ratio > worst) break
      worst = ratio
      sum = s
      n++
    }
    const thick = (sum * area) / side
    let at = 0
    for (const v of values.slice(i, i + n)) {
      const len = (v * area) / thick
      out.push(w >= h ? { x, y: y + at, w: thick, h: len } : { x: x + at, y, w: len, h: thick })
      at += len
    }
    if (w >= h) { x += thick; w -= thick } else { y += thick; h -= thick }
    left -= sum
    i += n
  }
  return out
}

const DESKTOP = { x: 0, y: 0, w: 760, h: 430 }
const PHONE = { x: 0, y: 0, w: 320, h: 460 }

// New skills get a minimum size so their names stay readable
const weight = (s: MapStock) => Math.max(s.ltp, 900)

function layout(stocks: MapStock[], frame: Box) {
  const sectors = [...new Set(stocks.map((s) => s.sector))]
    .map((name) => {
      const items = stocks.filter((s) => s.sector === name).sort((a, b) => weight(b) - weight(a))
      return { items, total: items.reduce((a, s) => a + weight(s), 0) }
    })
    .sort((a, b) => b.total - a.total)
  const cells = new Map<string, Box>()
  squarify(sectors.map((s) => s.total), frame).forEach((b, i) => {
    squarify(sectors[i].items.map(weight), b).forEach((c, k) => cells.set(sectors[i].items[k].sym, c))
  })
  return cells
}

const place = (b: Box, frame: Box, p: string) => ({
  [`--${p}x`]: `${(b.x / frame.w) * 100}%`,
  [`--${p}y`]: `${(b.y / frame.h) * 100}%`,
  [`--${p}w`]: `${(b.w / frame.w) * 100}%`,
  [`--${p}h`]: `${(b.h / frame.h) * 100}%`,
})
const size = (b: Box, text: string, max: number) => Math.max(8, Math.min(max, (b.w - 10) / (text.length * 0.5), b.h * 0.42))

/** Every skill on one page: the bigger the box, the deeper the knowledge. */
export default function MarketMap({ stocks, colors }: { stocks: MapStock[]; colors: Record<string, string> }) {
  const wide = layout(stocks, DESKTOP)
  const tall = layout(stocks, PHONE)
  return (
    <ul className="mm" aria-label="All skills. A bigger box means deeper knowledge.">
      {stocks.map((s) => {
        const a = wide.get(s.sym)!
        const b = tall.get(s.sym)!
        const style = { ...place(a, DESKTOP, ''), ...place(b, PHONE, 'p'), '--f': `${((size(a, s.name, 24) / DESKTOP.w) * 100).toFixed(2)}cqw`, '--pf': `${((size(b, s.name, 17) / PHONE.w) * 100).toFixed(2)}cqw`, '--c': colors[s.sector] } as CSSProperties
        return (
          <li key={s.sym} className={`mm-cell mm-${s.level.toLowerCase()}`} style={style} title={`${s.name}: ${s.sector}, ${s.level}`}>
            <span className="mm-name">{s.name}</span>
            {a.h > 58 && a.w > 60 && <span className="mm-chg">{s.pctChg >= 0 ? '+' : ''}{s.pctChg.toFixed(2)}%</span>}
          </li>
        )
      })}
    </ul>
  )
}

/** The mood of the market, on a dial. */
export function CuriosityDial() {
  const at = (deg: number, r: number) => [100 - r * Math.cos((deg * Math.PI) / 180), 100 - r * Math.sin((deg * Math.PI) / 180)].map((n) => n.toFixed(1)).join(' ')
  return (
    <figure className="dial" style={{ margin: '20px 0 0' }}>
      <div style={{ fontFamily: '"Barlow Condensed", sans-serif', fontSize: '9px', color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '.15em', borderBottom: '1px solid var(--accent)', paddingBottom: '4px', marginBottom: '14px' }}>Curiosity Index</div>
      <svg viewBox="0 0 200 122" role="img" aria-label="Dial pointing at the far end: relentless" style={{ width: '100%', maxWidth: '260px', display: 'block', margin: '0 auto', color: 'var(--fg)' }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M${at(i * 36 + 1, 84)}A84 84 0 0 1 ${at(i * 36 + 35, 84)}`} fill="none" stroke={i === 4 ? 'var(--accent)' : 'currentColor'} strokeOpacity={i === 4 ? 1 : 0.15 + i * 0.13} strokeWidth="16" />
        ))}
        {Array.from({ length: 31 }, (_, i) => <path key={i} d={`M${at(i * 6, 70)}L${at(i * 6, i % 5 ? 66 : 61)}`} stroke="currentColor" strokeWidth=".8" />)}
        <path d={`M${at(166 - 90, 5)}L${at(166, 72)}L${at(166 + 90, 5)}Z`} fill="currentColor" />
        <circle cx="100" cy="100" r="7" fill="currentColor" />
        <circle cx="100" cy="100" r="2.5" fill="var(--bg)" />
        <text x="16" y="118" fontSize="9" textAnchor="middle" fill="currentColor" style={{ fontFamily: '"Barlow Condensed", sans-serif' }}>MILD</text>
        <text x="172" y="118" fontSize="9" textAnchor="middle" fill="var(--accent)" fontWeight="700" style={{ fontFamily: '"Barlow Condensed", sans-serif' }}>RELENTLESS</text>
      </svg>
    </figure>
  )
}
