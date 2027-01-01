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
import { stocks } from '@/content/skills.mdx'
import type { ChapterId } from '@/lib/chapters'

// Names for the railway coaches on the Mainline: every skill with a short, one-word name
const SIGNS = stocks
  .map((s) => s.name.replace(/ Core.*/, ''))
  .filter((n) => !n.includes(' ') && n.length > 2 - Number(n === 'C#' || n === 'Go') && n.length <= 10)
  .map((n) => n.toUpperCase())
  .join('|')

// What goes on each page. A page can hold two parts; each part keeps its own note beside the 3D paper.
const PAGES: { id: ChapterId; scene: Scene; parts: { dek: string; body: ReactNode }[] }[] = [
  { id: 'headline', scene: 'press', parts: [
    { dek: 'Seven years inside FinTech, written up as a newspaper.', body: <Masthead /> },
    { dek: 'A person, not a résumé.', body: <OpEd /> },
  ] },
  { id: 'timeline', scene: 'bank', parts: [{ dek: 'Seven-plus years, one title at a time.', body: <BusinessPages /> }] },
  { id: 'mainline', scene: 'railway', parts: [{ dek: '.NET, gRPC, Redis, YARP. The stack report.', body: <TechDesk /> }] },
  { id: 'skyline', scene: 'airport', parts: [
    { dek: 'Stamps in the passport.', body: <Travel /> },
    { dek: 'Patterns, doors and nine countries.', body: <PhotoDesk /> },
  ] },
  { id: 'storyline', scene: 'library', parts: [{ dek: 'A bookshelf with opinions.', body: <BooksReview /> }] },
  { id: 'pipeline', scene: 'works', parts: [{ dek: 'Apps, servers and experiments.', body: <LabReport /> }] },
  { id: 'sideline', scene: 'hills', parts: [{ dek: 'Coins, perfume, cooking and hill trails.', body: <OffDuty /> }] },
  { id: 'hotline', scene: 'post', parts: [{ dek: 'Write to the editor.', body: <Classifieds /> }] },
]

/** The whole paper, used by the 3D front page ("/") and the flat one ("/flat"). */
export default function Edition() {
  return (
    <>
      {PAGES.map(({ id, scene, parts }) => (
        <div key={id} id={id}>
          {parts.map(({ dek, body }, i) => (
            <Fragment key={dek}>
              {/* On phones the 3D page opens a gap here, and the town shows through it */}
              {i === (id === 'headline' ? 1 : 0) && <div className="fly-gap" data-scene={scene} data-signs={scene === 'railway' ? SIGNS : undefined} aria-hidden="true" />}
              <FlySection id={id} dek={dek} scene={scene} signs={scene === 'railway' ? SIGNS : undefined}>{body}</FlySection>
            </Fragment>
          ))}
        </div>
      ))}
      <FlySection dek=""><Footer /></FlySection>
    </>
  )
}
