'use client'

import { useEffect, useState } from 'react'

/** The "Original colours" switch. It is kept on <html>, so every gallery photo on the page follows it. */
export function useOriginalColours() {
  const [original, setOriginal] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    if (original) root.dataset.photos = 'original'
    else delete root.dataset.photos
    return () => { delete root.dataset.photos }
  }, [original])
  return [original, () => setOriginal((v) => !v)] as const
}
