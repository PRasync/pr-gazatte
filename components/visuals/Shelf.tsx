import type { CSSProperties } from 'react'

type Book = { id: number; title: string; spineColor: string; textColor: string; status?: string }

function Spine({ book }: { book: Book }) {
  const reading = book.status === 'currently-reading'
  const style = {
    '--s': book.spineColor,
    '--t': book.textColor,
    // Different heights and widths, the same on every load
    height: `${74 + ((book.id * 37) % 26)}%`,
    flexGrow: 3 + ((book.id * 7) % 4),
  } as CSSProperties
  return (
    <li className={`spine${reading ? ' spine-reading' : ''}${book.status === 'will-read' ? ' spine-next' : ''}`} style={style} title={`${book.title}${reading ? ' (reading now)' : ''}`}>
      <span>{book.title}</span>
    </li>
  )
}

/** The whole shelf, spine out. Phones get two shelves. */
export default function Shelf({ books }: { books: Book[] }) {
  const half = Math.ceil(books.length / 2)
  return (
    <figure className="shelf-fig">
      <div className="shelf-wall">
        {[books.slice(0, half), books.slice(half)].map((row, i) => (
          <ul key={i} className="shelf-row">{row.map((b) => <Spine key={b.id} book={b} />)}</ul>
        ))}
      </div>
      <figcaption>Red ribbon: reading now. Faded: still waiting its turn.</figcaption>
    </figure>
  )
}
