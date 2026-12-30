import { useMemo } from 'react'

const condensed = '"Barlow Condensed", sans-serif'
type LonLat = [number, number]

const W = 700
const H = 420
const px = ([lon, lat]: LonLat): LonLat => [(lon - 4) * 6.25, (58 - lat) * 6.6]
const poly = (s: string) => s.trim().split(/\s+/).map((p) => px(p.split(',').map(Number) as LonLat).map((n) => n.toFixed(1)).join(',')).join(' ')

// Rough coastlines (lon,lat), good enough for a dotted newspaper map
const LAND = [
  '0,49.5 2,51 4,52 6,53.5 8.5,54 8,57 10.5,57.5 10.8,54.5 14,54 19,54.5 21,55.5 21.5,57.5 24,57.5 23.5,59.3 28,60 120,60 120,35 119.5,35 121,32 121.5,29.5 119.5,25.5 117,23.5 113.5,22 110,21 108.2,21.6 106,19.5 106.5,17.8 108.8,15.5 109.3,12.5 107,10.5 105,8.7 105,10.3 103,11 102,12.5 100.9,13 100.3,13.5 99.9,12 99.2,10 100.3,8.2 101,6.9 103,5.5 103.5,3 104.2,1.4 103.4,1.4 101.3,2.9 100.3,5.5 99,7.8 98.3,8.5 98.6,12 97.7,16 95.5,15.8 94.3,16 94.3,18.7 92.3,20.8 91,22.6 88.5,21.7 87,21.2 85,19.5 82.3,16.7 80.2,15.5 80.3,13 79.8,10.3 78.2,8.9 77.5,8.1 76.3,9.9 74.8,13 73.3,16.5 72.8,19 72.7,21 70.5,20.8 69,22.3 70,23 67.3,24.8 66.5,25.4 61.6,25.1 57.3,25.7 56.5,27.1 54,26.6 51.5,27.9 50.2,30 48.8,30.3 48,29.5 48.5,28.3 50.2,26.6 50.8,24.8 51.2,26 51.6,25 54,24.1 56.3,26.2 56.4,24.5 59.8,22.5 57.8,19 55,17 52.2,15.6 48.5,14 45,12.8 43.4,12.7 42.8,16 40,20.3 38.5,23.7 35,28 34.7,29.5 34.3,31.3 35,33 36,36 33,36.1 30.6,36.8 28,36.7 26.5,38.5 26.3,40 29,41 31.5,41.2 35,42 38,41 41.5,41.5 39,44 37.5,45 38.5,47 35,46.2 33.5,44.5 33,46 30.8,46.5 28.8,44.8 27.7,42.5 28.9,41.2 26,40.8 23.5,40.3 23,39 24,37.7 22.5,36.5 21.3,37.8 19.5,40 19.4,41.8 16,43.5 13.7,45 12.3,45.3 12.4,44 14,42.3 16,41.8 18.4,40.1 17,40.4 17,39 15.8,38 15.7,40 13.5,41.2 11,42.4 10.2,43.9 8.8,44.4 6,43.1 3.2,43.3 3,41.9 0.5,40.5 0,39',
  '0,36 5,36.8 10,37.3 11,35 10.2,34 15,32.3 20,31 23,32.5 30,31 32.5,31.2 32.6,30 35.5,24 37.3,21 38.5,18 43,12 43.5,11.3 51.2,11.8 48,5 42,-1 39.5,-5 39,-8 13,-8 9,-1 9.5,3.8 5,5.5 0,5.5',
  '79.8,8 80.1,9.7 81.3,8.5 81.8,7 80.6,5.9 79.9,6.8',
  '95.3,5.6 98,4.3 100.5,2.2 103.5,-0.8 106,-3 105.8,-5.8 102.3,-4 99,1.5',
  '109,1.5 111.5,2.5 115,5 117,7 119,5 117.8,1 116.3,-3.5 114,-3.5 110.2,-2.8',
].map(poly)
const CASPIAN = poly('47.5,45 51.5,46.8 53,45 50.8,44 53,41 54,37 50,37.3 49,40 47.5,43')

const HOME = px([80.27, 13.08])
// Capital of each country, by code
const CITY: Record<string, LonLat> = {
  LK: [79.86, 6.93], SG: [103.82, 1.35], PL: [21.01, 52.23], CZ: [14.44, 50.08], AT: [16.37, 48.21], HU: [19.04, 47.5],
  SK: [17.11, 48.15], MY: [101.69, 3.14], TH: [100.5, 13.75], KZ: [71.43, 51.13], VN: [105.85, 21.03],
}
// The five Central European stops sit too close together, so they get a magnified inset
const LENS = { x: 104, y: 300, r: 82, lon: 17.7, lat: 49.8, zoom: 3.6 }
const inLens = (code: string) => ['PL', 'CZ', 'AT', 'HU', 'SK'].includes(code)
const LABEL: Record<string, [number, number, 'start' | 'middle' | 'end']> = {
  LK: [-10, 14, 'end'], SG: [12, 24, 'end'], MY: [-10, 3, 'end'], TH: [-10, -7, 'end'], KZ: [0, -10, 'middle'], VN: [22, -10, 'end'],
  PL: [0, -9, 'middle'], CZ: [-4, -9, 'start'], AT: [-7, 12, 'middle'], HU: [4, 17, 'middle'], SK: [8, -6, 'start'],
}

function spot(code: string): LonLat {
  if (!inLens(code)) return px(CITY[code])
  const c = px([LENS.lon, LENS.lat])
  const p = px(CITY[code])
  return [LENS.x + (p[0] - c[0]) * LENS.zoom, LENS.y + (p[1] - c[1]) * LENS.zoom]
}

function route(code: string) {
  const [x, y] = px(CITY[code])
  const [hx, hy] = HOME
  const d = Math.hypot(x - hx, y - hy)
  return `M${hx} ${hy}Q${(x + hx) / 2} ${(y + hy) / 2 - d * 0.22} ${x} ${y}`
}

type Stop = { code: string; name: string }

/** Every trip as a flight out of Chennai. The plane flies to the country picked on the timeline. */
export default function FlightChart({ visited, planned, active, onPick }: { visited: Stop[]; planned: Stop[]; active: string; onPick: (index: number) => void }) {
  const euro = useMemo(() => px([LENS.lon, LENS.lat]), [])
  const text = { fontFamily: condensed, fontSize: 13, letterSpacing: '.04em' }
  const label = (s: Stop, on: boolean) => {
    const [x, y] = spot(s.code)
    const [dx, dy, anchor] = LABEL[s.code]
    return <text x={x + dx} y={y + dy} textAnchor={anchor} style={{ ...text, fontWeight: on ? 700 : 600 }} fill={on ? 'var(--accent)' : 'currentColor'} stroke="var(--bg)" strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">{s.name}</text>
  }
  const stop = (s: Stop, i: number) => {
    const [x, y] = spot(s.code)
    const on = s.code === active
    return (
      <g key={s.code} onClick={() => onPick(i)} style={{ cursor: 'pointer' }}>
        <circle cx={x} cy={y} r="13" fill="transparent" />
        {on && <circle cx={x} cy={y} r="8" fill="none" stroke="var(--accent)" strokeWidth="1.5" />}
        <circle cx={x} cy={y} r="4" fill={on ? 'var(--accent)' : 'currentColor'} />
        {label(s, on)}
      </g>
    )
  }
  const path = route(active)

  return (
    <svg className="fc" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Map of flights from Chennai to ${visited.map((v) => v.name).join(', ')}. Planned: ${planned.map((p) => p.name).join(' and ')}.`}>
      <defs>
        <pattern id="fc-dots" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="3" cy="3" r="1.55" fill="currentColor" opacity=".38" /></pattern>
        <pattern id="fc-sea" width="24" height="9" patternUnits="userSpaceOnUse"><path d="M0 5q6-4 12 0t12 0" fill="none" stroke="currentColor" strokeWidth=".6" opacity=".2" /></pattern>
        <clipPath id="fc-lens"><circle cx={LENS.x} cy={LENS.y} r={LENS.r} /></clipPath>
      </defs>
      <rect width={W} height={H} fill="url(#fc-sea)" />
      {LAND.map((p, i) => (
        <g key={i}><polygon points={p} fill="var(--bg)" /><polygon points={p} fill="url(#fc-dots)" stroke="currentColor" strokeWidth=".9" strokeOpacity=".55" /></g>
      ))}
      <polygon points={CASPIAN} fill="var(--bg)" stroke="currentColor" strokeWidth=".9" strokeOpacity=".55" />

      <g style={{ ...text, fontSize: 12, letterSpacing: '.2em', fontStyle: 'italic' }} fill="currentColor" opacity=".7" textAnchor="middle">
        <text className="fc-sea-name" x="378" y="288">ARABIAN SEA</text>
        <text className="fc-sea-name" x="428" y="396">INDIAN OCEAN</text>
      </g>

      {visited.map((v) => <path key={v.code} d={route(v.code)} fill="none" stroke="currentColor" strokeWidth="1" strokeOpacity=".5" />)}
      {planned.map((v) => <path key={v.code} d={route(v.code)} fill="none" stroke="var(--accent)" strokeWidth="1.2" strokeDasharray="2 5" strokeLinecap="round" />)}
      <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.4" />

      {/* Inset */}
      <circle cx={euro[0]} cy={euro[1]} r={LENS.r / LENS.zoom} fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d={`M${euro[0] - 22} ${euro[1] + 5}L${LENS.x - LENS.r + 1} ${LENS.y - 8}M${euro[0] + 22} ${euro[1] + 5}L${LENS.x + LENS.r - 1} ${LENS.y - 8}`} stroke="currentColor" strokeWidth=".9" strokeDasharray="3 3" />
      <circle cx={LENS.x} cy={LENS.y} r={LENS.r} fill="var(--bg)" />
      <circle cx={LENS.x} cy={LENS.y} r={LENS.r} fill="url(#fc-dots)" opacity=".35" />
      <circle cx={LENS.x} cy={LENS.y} r={LENS.r} fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx={LENS.x} cy={LENS.y} r={LENS.r + 4} fill="none" stroke="currentColor" strokeWidth=".6" />
      <text x={LENS.x} y={LENS.y + LENS.r + 20} textAnchor="middle" style={{ ...text, fontSize: 11, letterSpacing: '.14em' }} fill="currentColor" stroke="var(--bg)" strokeWidth="4" paintOrder="stroke">SUMMER 2023</text>

      {visited.map(stop)}
      {planned.map((s) => {
        const [x, y] = spot(s.code)
        return <g key={s.code}><circle cx={x} cy={y} r="4" fill="var(--bg)" stroke="var(--accent)" strokeWidth="1.6" />{label(s, false)}</g>
      })}

      {/* Home */}
      <path d="M0-9 2.4-3 9-2.8 3.8 1.2 5.6 7.6 0 3.8-5.6 7.6-3.8 1.2-9-2.8-2.4-3Z" transform={`translate(${HOME[0]} ${HOME[1]})`} fill="var(--accent)" stroke="var(--bg)" strokeWidth="1" />
      <text x={HOME[0] - 12} y={HOME[1] + 2} textAnchor="end" style={{ ...text, fontSize: 15, fontWeight: 700 }} fill="var(--accent)" stroke="var(--bg)" strokeWidth="4" paintOrder="stroke">Chennai</text>

      <path key={active} className="fc-plane" d="M12 0 3-1.8-2-10h-3l2.4 8.2L-8-1.5-10.5-5h-2l1.4 5-1.4 5h2L-8 1.5l5.4.3L-5 10h3L3 1.8Z" fill="var(--accent)" stroke="var(--bg)" strokeWidth=".8" style={{ offsetPath: `path("${path}")` }} />

      {/* Compass */}
      <g transform="translate(648 62)" stroke="currentColor" fill="none" strokeWidth=".8">
        <circle r="26" fill="var(--bg)" /><circle r="22" />
        <path d="M0-26 5-5 26 0 5 5 0 26-5 5-26 0-5-5Z" fill="var(--bg)" /><path d="M0-26 5-5 0 0ZM26 0 5 5 0 0ZM0 26-5 5 0 0ZM-26 0-5-5 0 0Z" fill="currentColor" />
        <text y="-31" textAnchor="middle" stroke="none" fill="currentColor" style={{ ...text, fontWeight: 700 }}>N</text>
      </g>
    </svg>
  )
}

const INKS = ['#1f4e79', '#a3262a', '#2f6b3c', '#5b3a7e']

/** One passport stamp per country visited. */
export function PassportStamps({ visited }: { visited: { code: string; name: string; year: string }[] }) {
  return (
    <ul className="stamps" aria-label="Passport stamps">
      {visited.map((v, i) => (
        <li key={v.code} className={`stamp stamp-${i % 3}`} style={{ color: INKS[i % 4], rotate: `${((i * 47) % 25) - 12}deg` }}>
          <span className="stamp-top">Arrived</span><span className="stamp-name">{v.name}</span><span className="stamp-top">{v.year}</span>
        </li>
      ))}
    </ul>
  )
}
