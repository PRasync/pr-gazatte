import InsidePage, { insideMeta } from '@/components/InsidePage'
import OffDuty from '@/components/sections/OffDuty'

export const metadata = insideMeta(
  '/hobbies',
  'Hobbies of Prasanna Rajendran',
  'Five-rupee coins, custom fragrances, South Indian cooking and Tamil Nadu hill trails: the off-duty side of Prasanna Rajendran.',
)

export default function Page() {
  return (
    <InsidePage from="sideline">
      <OffDuty full />
    </InsidePage>
  )
}
