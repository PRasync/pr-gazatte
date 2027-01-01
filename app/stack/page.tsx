import InsidePage, { insideMeta } from '@/components/InsidePage'
import TechDesk from '@/components/sections/TechDesk'

export const metadata = insideMeta(
  '/stack',
  'Tech Stack of Prasanna Rajendran',
  'Every language, framework and tool Prasanna Rajendran works with, from C# and .NET to React, set out as a stock market report.',
)

export default function Page() {
  return (
    <InsidePage from="mainline">
      <TechDesk full />
    </InsidePage>
  )
}
