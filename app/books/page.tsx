import InsidePage, { insideMeta } from '@/components/InsidePage'
import BooksReview from '@/components/sections/BooksReview'

export const metadata = insideMeta(
  '/books',
  'Books Prasanna Rajendran Reads',
  'The full bookshelf of Prasanna Rajendran: what he has finished, what he is reading now and what comes next.',
)

export default function Page() {
  return (
    <InsidePage from="storyline">
      <BooksReview full />
    </InsidePage>
  )
}
