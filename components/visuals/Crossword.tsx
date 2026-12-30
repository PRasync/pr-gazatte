'use client'

import { useRef, useState } from 'react'

const condensed = '"Barlow Condensed", sans-serif'
const serif = '"Source Serif 4", serif'

// '.' is a black square
const GRID = [
  '......C',
  '.BUG..O',
  '.I.A..I',
  '.T.Z..N',
  '..REDIS',
  '...T...',
  '.DATA..',
  '...E...',
]
const NUMBERS: Record<string, number> = { '0-6': 1, '1-1': 2, '1-3': 3, '4-2': 4, '6-1': 5 }
const ACROSS = [
  [2, 'Git blame still points to him for these (3)'],
  [4, 'In-memory store. Not a colour, despite the start (5)'],
  [5, 'What SQL gets asked for (4)'],
] as const
const DOWN = [
  [1, 'He collects every ₹5 kind (5)'],
  [2, 'Zero or one (3)'],
  [3, 'You are reading it (7)'],
] as const

const cells = GRID.flatMap((row, r) => [...row].map((ch, c) => ({ id: `${r}-${c}`, r, c, ch })))
const letters = cells.filter((x) => x.ch !== '.')
const isLetter = (r: number, c: number) => (GRID[r]?.[c] ?? '.') !== '.'

function Clues({ title, clues }: { title: string; clues: readonly (readonly [number, string])[] }) {
  return (
    <div>
      <div style={{ fontFamily: condensed, fontSize: '9px', letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: '4px' }}>{title}</div>
      {clues.map(([n, clue]) => (
        <div key={n} style={{ fontFamily: serif, fontSize: '12px', lineHeight: 1.45, color: 'var(--fg)', marginBottom: '4px' }}><b>{n}</b> {clue}</div>
      ))}
    </div>
  )
}

/** A small crossword you can really play. Letters turn black when they are right. */
export default function Crossword() {
  const [guess, setGuess] = useState<Record<string, string>>({})
  const dir = useRef<'across' | 'down'>('across')
  const root = useRef<HTMLDivElement>(null)
  const solved = letters.every((x) => guess[x.id] === x.ch)

  const focus = (r: number, c: number) => root.current?.querySelector<HTMLInputElement>(`[data-cell="${r}-${c}"]`)?.focus({ preventScroll: true })
  const step = (r: number, c: number, by: 1 | -1) => (dir.current === 'across' ? focus(r, c + by) : focus(r + by, c))

  const onType = (r: number, c: number, raw: string) => {
    const ch = raw.slice(-1).toUpperCase()
    if (ch && !/[A-Z]/.test(ch)) return
    setGuess((g) => ({ ...g, [`${r}-${c}`]: ch }))
    if (ch) step(r, c, 1)
  }

  const onKey = (e: React.KeyboardEvent, r: number, c: number) => {
    const move = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key]
    if (move) {
      e.preventDefault()
      dir.current = move[0] ? 'down' : 'across'
      focus(r + move[0], c + move[1])
    } else if (e.key === 'Backspace' && !guess[`${r}-${c}`]) step(r, c, -1)
  }

  return (
    <div ref={root} style={{ marginTop: '24px' }}>
      <div style={{ fontFamily: condensed, fontSize: '9px', letterSpacing: '.15em', textTransform: 'uppercase', color: 'var(--accent)', borderBottom: '1px solid var(--accent)', paddingBottom: '4px', marginBottom: '12px' }}>The Small Crossword</div>
      <div role="group" aria-label="Crossword" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '1px', padding: '1px', background: '#0E0E0C', maxWidth: '300px', margin: '0 auto 14px', outline: '1px solid var(--rule)' }}>
        {cells.map(({ id, r, c, ch }) =>
          ch === '.' ? (
            <span key={id} aria-hidden="true" style={{ aspectRatio: '1' }} />
          ) : (
            <span key={id} style={{ position: 'relative', aspectRatio: '1', background: '#FBF8F1' }}>
              {NUMBERS[id] && <span aria-hidden="true" className="cw-num">{NUMBERS[id]}</span>}
              <input
                data-cell={id}
                className="cw-cell"
                value={guess[id] ?? ''}
                aria-label={`Row ${r + 1}, column ${c + 1}`}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                onFocus={(e) => {
                  e.target.select()
                  // Start in the only direction this square can go
                  const across = isLetter(r, c - 1) || isLetter(r, c + 1)
                  const down = isLetter(r - 1, c) || isLetter(r + 1, c)
                  if (across !== down) dir.current = across ? 'across' : 'down'
                }}
                onChange={(e) => onType(r, c, e.target.value)}
                onKeyDown={(e) => onKey(e, r, c)}
                style={{ color: guess[id] === ch ? '#0E0E0C' : '#C1272D' }}
              />
            </span>
          ),
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
        <Clues title="Across" clues={ACROSS} />
        <Clues title="Down" clues={DOWN} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginTop: '6px', borderTop: '1px solid var(--rule)', paddingTop: '6px' }}>
        <span aria-live="polite" style={{ fontFamily: serif, fontSize: '12px', fontStyle: 'italic', color: 'var(--fg)' }}>{solved ? 'Solved. The Editor is impressed.' : 'Red letters are wrong.'}</span>
        <button type="button" className="cw-btn" onClick={() => setGuess(solved ? {} : Object.fromEntries(letters.map((x) => [x.id, x.ch])))}>{solved ? 'Clear' : 'Give up'}</button>
      </div>
    </div>
  )
}
