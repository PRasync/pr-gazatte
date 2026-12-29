'use client'

import { useEffect, useRef } from 'react'
import { track } from '@/lib/analytics'
import { hasEngaged } from '@/lib/engagement'

interface SectionTrackerProps {
  sectionIds: string[]
}

const DEPTH_MILESTONES = [25, 50, 75, 100]

const IDLE_MS = 60_000 // stop counting after a minute without input
const MIN_SECONDS = 2 // ignore sections that were only scrolled past

const timeRange = (s: number) => (s < 10 ? '2-9s' : s < 30 ? '10-29s' : s < 60 ? '30-59s' : '60s+')

export default function SectionTracker({ sectionIds }: SectionTrackerProps) {
  const currentHashRef = useRef('')
  const rafRef = useRef<number | null>(null)
  const lastUpdateRef = useRef(0)
  const firedDepthsRef = useRef(new Set<number>())

  useEffect(() => {
    const updateHash = (newHash: string) => {
      if (currentHashRef.current === newHash) return
      const now = Date.now()
      if (now - lastUpdateRef.current < 300) return

      lastUpdateRef.current = now
      currentHashRef.current = newHash

      const url = new URL(window.location.href)
      if (newHash === '') {
        url.hash = ''
        window.history.replaceState(null, '', url.toString().replace(/#$/, ''))
      } else {
        url.hash = newHash
        window.history.replaceState(null, '', url.toString())
      }
    }

    const getActiveSection = (): string => {
      const triggerY = window.innerHeight * 0.45
      let active = ''
      for (const id of sectionIds) {
        const el = document.getElementById(id)
        if (!el) continue
        if (el.getBoundingClientRect().top <= triggerY) active = id
      }
      return active
    }

    // On the 3D page the flyover engine knows the section; elsewhere it comes from the scroll position.
    const readSection = () =>
      document.querySelector<HTMLElement>('.fly-ready')?.dataset.activeSection || getActiveSection() || 'front-page'
    // The front page has no hash. `/` and `/flat` share the same section names.
    const syncHash = () => {
      const now = readSection()
      updateHash(now === 'front-page' ? '' : now)
    }

    const checkScrollDepth = () => {
      const el = document.documentElement
      const scrolled = el.scrollTop + el.clientHeight
      const total = el.scrollHeight
      const pct = Math.round((scrolled / total) * 100)
      for (const milestone of DEPTH_MILESTONES) {
        if (pct >= milestone && !firedDepthsRef.current.has(milestone)) {
          firedDepthsRef.current.add(milestone)
          track('scroll_depth', { depth: milestone })
        }
      }
    }

    const onScroll = () => {
      if (rafRef.current !== null) return
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null
        syncHash()
        checkScrollDepth()
      })
    }

    // Time per section: counts seconds while the tab is visible and the visitor is active.
    let section = readSection()
    let seconds = 0
    let lastInput = Date.now()

    const sendSectionTime = () => {
      if (seconds >= MIN_SECONDS && hasEngaged())
        track('section_time', { section, seconds, range: timeRange(seconds) })
      seconds = 0
    }
    const onActivity = () => {
      lastInput = Date.now()
    }
    const onHide = () => {
      if (document.visibilityState === 'hidden') sendSectionTime()
    }
    const ticker = setInterval(() => {
      // The 3D page glides on after the last scroll event, so check again here
      syncHash()
      const now = readSection()
      if (now !== section) {
        sendSectionTime()
        section = now
      }
      if (document.visibilityState === 'visible' && Date.now() - lastInput < IDLE_MS) seconds += 1
    }, 1000)
    const activity = ['scroll', 'pointermove', 'pointerdown', 'keydown'] as const
    activity.forEach((type) => window.addEventListener(type, onActivity, { passive: true }))
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', sendSectionTime)

    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()

    return () => {
      sendSectionTime()
      clearInterval(ticker)
      activity.forEach((type) => window.removeEventListener(type, onActivity))
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', sendSectionTime)
      window.removeEventListener('scroll', onScroll)
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [sectionIds])

  return null
}
