'use client'

import { useEffect } from 'react'
import { track } from '@/lib/analytics'
import { markEngaged } from '@/lib/engagement'

/**
 * Site-wide visitor signals for Umami:
 * - `engaged`: once per page load, on the first real scroll, tap or key press.
 * - `project_click`: a click on any link that carries `data-project`.
 */
export default function EngagementTracker() {
  useEffect(() => {
    const inputs = ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const
    let timer: ReturnType<typeof setTimeout> | undefined
    let tries = 0

    // Visitors can act before the Umami script is ready, so wait up to 10 s for it.
    const send = (method: string) => {
      if (window.umami) track('engaged', { method })
      else if (tries++ < 20) timer = setTimeout(() => send(method), 500)
    }

    const stop = () => inputs.forEach((type) => window.removeEventListener(type, onInput, true))
    const onInput = (e: Event) => {
      if (!e.isTrusted) return
      stop()
      markEngaged()
      send(e.type === 'keydown' ? 'key' : e.type === 'pointerdown' ? 'tap' : 'scroll')
    }
    inputs.forEach((type) => window.addEventListener(type, onInput, { capture: true, passive: true }))

    const onLink = (e: MouseEvent) => {
      if (e.type === 'auxclick' && e.button !== 1) return
      const link = (e.target as Element | null)?.closest?.<HTMLElement>('a[data-project]')
      if (link) track('project_click', { project: link.dataset.project!, link: link.dataset.projectLink || 'report' })
    }
    document.addEventListener('click', onLink, true)
    document.addEventListener('auxclick', onLink, true)

    return () => {
      stop()
      clearTimeout(timer)
      document.removeEventListener('click', onLink, true)
      document.removeEventListener('auxclick', onLink, true)
    }
  }, [])

  return null
}
