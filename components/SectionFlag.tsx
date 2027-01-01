import LineName from '@/components/LineName'
import { chapter, type ChapterId } from '@/lib/chapters'

/** The bar that opens each page: its name, what it holds in plain words, and the page number. */
export default function SectionFlag({ id }: { id: ChapterId }) {
  const { name, what, page } = chapter(id)
  const red = page % 2 === 1
  return (
    <div className="chapter-flag section-padding-x" style={red ? { background: 'var(--accent)', color: '#F4EFE6' } : { background: 'var(--fg)', color: 'var(--bg)' }}>
      <span className="chapter-flag-name"><LineName name={name} /></span>
      <span className="chapter-flag-what">{what}</span>
      <span className="chapter-flag-page">Page {page}</span>
    </div>
  )
}
