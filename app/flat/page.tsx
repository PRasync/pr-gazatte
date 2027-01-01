import type { Metadata } from 'next'
import StickyNav from '@/components/StickyNav'
import SectionTracker from '@/components/SectionTracker'
import SmoothScroll from '@/components/SmoothScroll'
import BackToTop from '@/components/BackToTop'
import FlatBar from '@/components/flyover/FlatBar'
import Edition from '@/components/Edition'
import { TRACKED_IDS } from '@/lib/chapters'

export const revalidate = 86400

// The flat paper. Same story as the 3D front page at "/", so search engines treat "/" as the main copy.
export const metadata: Metadata = {
  title: 'Flat Edition',
  alternates: { canonical: '/' },
}

export default function FlatEdition() {
  return (
    <main>
      <SmoothScroll />
      <SectionTracker sectionIds={TRACKED_IDS} />
      <BackToTop />
      <FlatBar />
      <StickyNav />
      <Edition />
    </main>
  )
}
