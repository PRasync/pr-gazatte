import type { Metadata } from 'next'
import Link from 'next/link'
import LabReport from '@/components/sections/LabReport'

const title = 'Projects and Self-Hosting by Prasanna Rajendran'
const description =
  'All side projects and self-hosted services by Prasanna Rajendran, a software engineer in Chennai: apps, AI tools, a VS Code extension and his own server.'
const images = ['/pr-masthead-still-profes.webp']

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/lab' },
  openGraph: { type: 'website', url: '/lab', siteName: 'The PR Gazette', title, description, images },
  twitter: { card: 'summary_large_image', title, description, images },
}

export default function LabPage() {
  return (
    <main>
      <nav className="section-padding-x" style={{ paddingTop: '14px', paddingBottom: '14px' }}>
        <Link href="/" style={{ fontFamily: '"Barlow Condensed", sans-serif', fontSize: '13px', fontWeight: 700, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--fg)', textDecoration: 'none' }}>
          ← The PR Gazette
        </Link>
      </nav>
      <LabReport full />
    </main>
  )
}
