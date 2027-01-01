import InsidePage, { insideMeta } from '@/components/InsidePage'
import LabReport from '@/components/sections/LabReport'

export const metadata = insideMeta(
  '/lab',
  'Projects and Self-Hosting by Prasanna Rajendran',
  'All side projects and self-hosted services by Prasanna Rajendran, a software engineer in Chennai: apps, AI tools, a VS Code extension and his own server.',
)

export default function LabPage() {
  return (
    <InsidePage from="pipeline">
      <LabReport full />
    </InsidePage>
  )
}
