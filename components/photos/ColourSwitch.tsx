'use client'

import { useOriginalColours } from './useOriginalColours'

export function ColourButton({ original, onToggle }: { original: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="ps-switch" aria-pressed={original} onClick={onToggle}>
      {original ? 'Newspaper colours' : 'Original colours'}
    </button>
  )
}

/** The switch by itself, for the home page. */
export default function ColourSwitch() {
  const [original, toggle] = useOriginalColours()
  return <ColourButton original={original} onToggle={toggle} />
}
