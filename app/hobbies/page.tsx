import InsidePage, { insideMeta } from '@/components/InsidePage'
import OffDuty from '@/components/sections/OffDuty'

export const metadata = insideMeta(
  '/hobbies',
  'Hobbies of Prasanna Rajendran',
  'Five-rupee coins, custom perfumes, South Indian cooking and Tamil Nadu hill trails: the hobbies of Prasanna Rajendran.',
)

export default function Page() {
  return (
    <InsidePage from="sideline">
      <OffDuty full />
    </InsidePage>
  )
}
