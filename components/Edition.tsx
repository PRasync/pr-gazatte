import { Fragment, type ReactNode } from 'react'
import FlySection, { type Scene } from '@/components/flyover/FlySection'
import Masthead from '@/components/sections/Masthead'
import OpEd from '@/components/sections/OpEd'
import BusinessPages from '@/components/sections/BusinessPages'
import TechDesk from '@/components/sections/TechDesk'
import Travel from '@/components/sections/Travel'
import PhotoDesk from '@/components/sections/PhotoDesk'
import BooksReview from '@/components/sections/BooksReview'
import LabReport from '@/components/sections/LabReport'
import OffDuty from '@/components/sections/OffDuty'
import Classifieds from '@/components/sections/Classifieds'
import Footer from '@/components/sections/Footer'
import type { ChapterId } from '@/lib/chapters'

// What goes on each page. A page can hold two parts; each part has its own note and its own drawing
// beside the 3D paper (the drawings are in components/flyover/sketch.js).
const PAGES: { id: ChapterId; parts: { scene: Scene; dek: string; body: ReactNode }[] }[] = [
  { id: 'headline', parts: [
    { scene: 'press', dek: 'Seven years inside FinTech, written up as a newspaper.', body: <Masthead /> },
    { scene: 'pen', dek: 'A person, not a résumé.', body: <OpEd /> },
  ] },
  { id: 'timeline', parts: [{ scene: 'watch', dek: 'Seven-plus years, one title at a time.', body: <BusinessPages /> }] },
  { id: 'mainline', parts: [{ scene: 'chip', dek: '.NET, gRPC, Redis, YARP. The stack report.', body: <TechDesk /> }] },
  { id: 'skyline', parts: [
    { scene: 'plane', dek: 'Stamps in the passport.', body: <Travel /> },
    { scene: 'camera', dek: 'Patterns, doors and nine countries.', body: <PhotoDesk /> },
  ] },
  { id: 'storyline', parts: [{ scene: 'books', dek: 'A bookshelf with opinions.', body: <BooksReview /> }] },
  { id: 'pipeline', parts: [{ scene: 'server', dek: 'Apps, servers and experiments.', body: <LabReport /> }] },
  { id: 'sideline', parts: [{ scene: 'hobbies', dek: 'Coins, perfume, cooking and hill trails.', body: <OffDuty /> }] },
  { id: 'hotline', parts: [{ scene: 'phone', dek: 'Write to the editor.', body: <Classifieds /> }] },
]

/** The whole paper, used by the 3D front page ("/") and the flat one ("/flat"). */
export default function Edition() {
  return (
    <>
      {PAGES.map(({ id, parts }, n) => (
        <div key={id} id={id}>
          {parts.map(({ scene, dek, body }, i) => (
            <Fragment key={dek}>
              {/* On phones the 3D page opens a gap between parts, and a drawing shows through it.
                  Nothing comes before the front page, so the press waits for the gap just after it. */}
              {n + i > 0 && <div className="fly-gap" data-scene={scene === 'pen' ? 'press' : scene} aria-hidden="true" />}
              <FlySection id={id} dek={dek} scene={scene}>{body}</FlySection>
            </Fragment>
          ))}
        </div>
      ))}
      <FlySection dek=""><Footer /></FlySection>
    </>
  )
}
