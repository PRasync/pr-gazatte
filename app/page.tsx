import NewsSplash from '@/components/NewsSplash'
import StickyNav from '@/components/StickyNav'
import SectionTracker from '@/components/SectionTracker'
import BackToTop from '@/components/BackToTop'
import Flyover from '@/components/flyover/Flyover'
import Edition from '@/components/Edition'
import { TRACKED_IDS } from '@/lib/chapters'

export const revalidate = 86400

// No page-level robots: "/" uses the site-wide index/follow from the layout.
// Smooth scroll (Lenis) stays off here: the flyover eases the scroll itself.

export default function Home() {
  return (
    <main className="fly-home">
      <NewsSplash />
      <SectionTracker sectionIds={TRACKED_IDS} />
      <BackToTop />
      <StickyNav />
      <Flyover homeHref="/flat">
        <Edition />
      </Flyover>
    </main>
  )
}
