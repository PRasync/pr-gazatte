import InsidePage, { insideMeta } from '@/components/InsidePage'
import Travel from '@/components/sections/Travel'

export const metadata = insideMeta(
  '/travel',
  'Travels of Prasanna Rajendran',
  'Travel notes by Prasanna Rajendran from nine countries across Asia and Europe, and the trips planned next.',
)

export default function Page() {
  return (
    <InsidePage from="skyline">
      <Travel full />
    </InsidePage>
  )
}
