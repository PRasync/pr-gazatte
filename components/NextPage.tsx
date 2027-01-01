import { chapter, type ChapterId } from '@/lib/chapters'

/** The "turn the page" line at the foot of a page. Full pages link back into the front page. */
export default function NextPage({ after, full = false }: { after: ChapterId; full?: boolean }) {
  const { next, page } = chapter(after)
  if (!next) return null
  return (
    <a href={`${full ? '/' : ''}#${next.id}`} className="next-page" title={next.what}>
      Next: {next.name}, page {page + 1} →
    </a>
  )
}
