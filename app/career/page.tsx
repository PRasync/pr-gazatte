import InsidePage, { insideMeta } from '@/components/InsidePage'
import BusinessPages from '@/components/sections/BusinessPages'

export const metadata = insideMeta(
  '/career',
  'Career of Prasanna Rajendran',
  'The career of Prasanna Rajendran in Chennai FinTech, from software engineer in 2019 to project manager for development.',
)

export default function Page() {
  return (
    <InsidePage from="timeline">
      <BusinessPages full />
    </InsidePage>
  )
}
