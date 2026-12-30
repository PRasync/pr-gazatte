import type { ReactNode } from 'react'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const polar = (deg: number, r: number, c = 60) => `${(c + r * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(c + r * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`

const ART: Record<string, ReactNode> = {
  // A five-rupee coin, milled edge and all
  'The Collector': (
    <>
      <circle cx="68" cy="66" r="48" fill="currentColor" opacity=".16" stroke="none" />
      <circle cx="60" cy="60" r="50" fill="var(--bg)" strokeWidth="1.6" />
      {range(72).map((i) => <path key={i} d={`M${polar(i * 5, 50)}L${polar(i * 5, 46)}`} strokeWidth=".9" />)}
      <circle cx="60" cy="60" r="43" />
      <circle cx="60" cy="60" r="29" strokeWidth="1.6" />
      {range(15).map((i) => { const y = 36 + i * 3.4, h = Math.sqrt(Math.max(0, 27 ** 2 - (y - 60) ** 2)); return <path key={i} d={`M${60 - h} ${y}H${60 + h}`} strokeWidth=".45" opacity=".6" /> })}
      <text x="60" y="75" textAnchor="middle" fill="currentColor" stroke="var(--bg)" strokeWidth="5" paintOrder="stroke" style={{ font: '900 42px "Bodoni Moda", serif' }}>5</text>
      {range(24).map((i) => <circle key={i} cx={polar(i * 15, 36).split(' ')[0]} cy={polar(i * 15, 36).split(' ')[1]} r="1.3" fill="currentColor" stroke="none" />)}
    </>
  ),
  // A perfume bottle with an atomiser bulb
  'The Nose': (
    <>
      <path d="M24 60 42 48H78L96 60V104Q96 110 90 110H30Q24 110 24 104Z" fill="var(--bg)" strokeWidth="1.6" />
      <path d="M28 76Q44 71 60 76T92 76V103Q92 106 89 106H31Q28 106 28 103Z" fill="currentColor" fillOpacity=".14" />
      {range(9).map((i) => <path key={i} d={`M30 ${80 + i * 3}H${46 - i * 1.2}`} strokeWidth=".6" />)}
      {range(9).map((i) => <path key={i} d={`M${82 + i * .6} ${80 + i * 3}H90`} strokeWidth=".6" />)}
      <path d="M42 48 34 76M78 48 86 76M42 48 60 62 78 48" strokeWidth=".7" />
      <path d="M50 38H70V48H50ZM53 28H67V38H53Z" fill="var(--bg)" strokeWidth="1.4" />
      {range(5).map((i) => <path key={i} d={`M${52.5 + i * 3.7} 38V48`} strokeWidth=".7" />)}
      <path d="M67 33C80 33 82 24 92 24" strokeWidth="1.4" /><ellipse cx="102" cy="22" rx="11" ry="8" fill="var(--bg)" strokeWidth="1.4" />
      {range(4).map((i) => <path key={i} d={`M${95 + i * 4.5} 16Q${98 + i * 4.5} 22 ${95 + i * 4.5} 28`} strokeWidth=".6" />)}
      {range(12).map((i) => <circle key={i} cx={46 - (i % 4) * 9 - (i % 3)} cy={33 + ((i * 7) % 15) - 7} r={1.5 - (i % 4) * .28} fill="var(--accent)" stroke="none" />)}
      <rect x="46" y="82" width="28" height="16" fill="var(--bg)" /><text x="60" y="93.500" textAnchor="middle" fill="currentColor" stroke="none" style={{ font: '700 10px "Barlow Condensed", sans-serif', letterSpacing: '.1em' }}>OUD</text>
    </>
  ),
  // Mortar, pestle and a sprig of curry leaves
  'The Palate': (
    <>
      <path d="M71 58 100 14Q107 8 111 15 113 20 108 24L82 60" fill="var(--bg)" strokeWidth="1.6" />
      <path d="M18 60H102Q100 92 78 100H42Q20 92 18 60Z" fill="var(--bg)" strokeWidth="1.6" />
      <ellipse cx="60" cy="60" rx="42" ry="8" fill="var(--bg)" strokeWidth="1.6" /><ellipse cx="60" cy="61" rx="35" ry="5" fill="currentColor" fillOpacity=".22" />
      <path d="M40 100H80L86 110H34Z" fill="var(--bg)" strokeWidth="1.6" />
      {range(11).map((i) => <path key={i} d={`M${99 - i * 3.4} ${70 + i * .5}Q${96 - i * 3.5} 86 ${84 - i * 3} ${96 + i * .2}`} strokeWidth=".6" />)}
      <path d="M50 60Q40 34 18 16" strokeWidth="1.4" />
      {range(5).map((i) => { const x = 46 - i * 6.2, y = 50 - i * 8; return <g key={i} transform={`translate(${x} ${y})`}><path d="M0 0Q-13 -2 -19 7 -8 9 0 0ZM0 0Q3 -13 14 -16 13 -5 0 0Z" fill="var(--accent)" fillOpacity=".85" stroke="var(--bg)" strokeWidth=".5" /></g> })}
    </>
  ),
  // Hill ranges in the evening
  'The Trails': (
    <>
      <circle cx="82" cy="36" r="15" fill="var(--accent)" stroke="none" />
      {range(5).map((i) => <path key={i} d={`M64 ${38 + i * 3.4}H100`} stroke="var(--bg)" strokeWidth="1.1" />)}
      <path d="M4 74 28 46 42 60 58 38 78 62 92 50 116 76V108H4Z" fill="var(--bg)" strokeWidth="1.4" />
      {range(14).map((i) => <path key={i} d={`M${59 + i * 1.5} ${41 + i * 1.85}L${50 + i * 3} ${68 + i * .8}`} strokeWidth=".6" />)}
      {range(8).map((i) => <path key={i} d={`M${29 + i * 1.6} ${49 + i * 1.6}L${22 + i * 2.6} ${70 + i * .6}`} strokeWidth=".6" />)}
      <path d="M4 88Q24 70 44 82T84 80 116 88V108H4Z" fill="var(--bg)" strokeWidth="1.4" />
      {range(22).map((i) => <path key={i} d={`M${8 + i * 5} ${97 + (i % 3) * 3}l2.500-6 2.500 6Z`} fill="currentColor" stroke="none" opacity={.5 + (i % 2) * .4} />)}
      <path d="M50 108Q62 100 54 94T66 82" stroke="var(--accent)" strokeWidth="1.6" strokeDasharray="3 2.500" />
      <path d="M20 26q4-4 7 0 3-4 7 0M36 18q3-3 5 0 2-3 5 0" strokeWidth="1.1" />
      <path d="M4 108H116" strokeWidth="1.6" />
    </>
  ),
}

/** A small engraving for each hobby, drawn in the paper's own ink. */
export function HobbyArt({ slug }: { slug: string }) {
  if (!ART[slug]) return null
  return <svg className="engraving" viewBox="0 0 120 116" fill="none" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{ART[slug]}</svg>
}

/** A Gazette postage stamp, cancelled in Chennai. */
export function PostageStamp() {
  return (
    <svg className="postage" viewBox="0 0 250 120" fill="none" stroke="currentColor" aria-hidden="true" style={{ width: '100%', maxWidth: '290px', display: 'block', marginTop: '22px', color: 'var(--fg)' }}>
      <g transform="rotate(-3 200 60)">
        <rect x="157" y="8" width="84" height="104" fill="var(--accent)" stroke="none" />
        {range(12).map((i) => <g key={i} fill="var(--bg)" stroke="none"><circle cx={160.5 + i * 7} cy="8" r="2.500" /><circle cx={160.5 + i * 7} cy="112" r="2.500" /></g>)}
        {range(15).map((i) => <g key={i} fill="var(--bg)" stroke="none"><circle cx="157" cy={11 + i * 7} r="2.500" /><circle cx="241" cy={11 + i * 7} r="2.500" /></g>)}
        <rect x="165" y="16" width="68" height="88" stroke="#F4EFE6" strokeWidth="1.2" />
        <text x="199" y="67" textAnchor="middle" fill="#F4EFE6" stroke="none" style={{ font: '900 38px "Bodoni Moda", serif' }}>PR</text>
        <text x="199" y="32" textAnchor="middle" fill="#F4EFE6" stroke="none" style={{ font: '700 9px "Barlow Condensed", sans-serif', letterSpacing: '.16em' }}>GAZETTE</text>
        <text x="199" y="94" textAnchor="middle" fill="#F4EFE6" stroke="none" style={{ font: '700 14px "Barlow Condensed", sans-serif', letterSpacing: '.08em' }}>₹5</text>
      </g>
      <g strokeWidth="1.3" opacity=".75">
        {range(6).map((i) => <path key={i} d={`M4 ${34 + i * 10}q13-8 26 0t26 0 26 0 26 0`} />)}
        <circle cx="138" cy="60" r="36" /><circle cx="138" cy="60" r="25" />
        <path id="ps-ring" d="M108.500 60a29.500 29.500 0 0 1 59 0" stroke="none" />
        <text fill="currentColor" stroke="none" style={{ font: '700 9px "Barlow Condensed", sans-serif', letterSpacing: '.2em' }}><textPath href="#ps-ring" startOffset="50%" textAnchor="middle">CHENNAI</textPath></text>
        <text x="138" y="58" textAnchor="middle" fill="currentColor" stroke="none" style={{ font: '700 11px "Barlow Condensed", sans-serif' }}>FIRST</text>
        <text x="138" y="70" textAnchor="middle" fill="currentColor" stroke="none" style={{ font: '700 11px "Barlow Condensed", sans-serif' }}>EDITION</text>
      </g>
    </svg>
  )
}
