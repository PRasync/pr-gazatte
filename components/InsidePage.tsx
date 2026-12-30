import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'

export const SHARE_IMAGE = { url: '/share-card.jpg', width: 1200, height: 630, alt: 'The PR Gazette, the 3D newspaper of Prasanna Rajendran' }

/** Metadata for a page behind the front page. The layout's canonical is the home page, so each one names itself. */
export function insideMeta(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', url: path, siteName: 'The PR Gazette', title, description, images: [SHARE_IMAGE] },
    twitter: { card: 'summary_large_image', title, description, images: [SHARE_IMAGE] },
  }
}

const label = {
  fontFamily: '"Barlow Condensed", sans-serif', fontSize: '13px', fontWeight: 700, letterSpacing: '.12em',
  textTransform: 'uppercase', color: 'var(--fg)',
} as const

/** The link from a short front-page section to its full page. */
export function ContinuedLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="continued-link" style={{ ...label, display: 'inline-block', padding: '12px 0', textDecoration: 'underline', textUnderlineOffset: '4px' }}>
      {children} →
    </Link>
  )
}

/** Frame for a full section that the front page only previews. */
export default function InsidePage({ from, children }: { from: string; children: ReactNode }) {
  return (
    <main>
      <nav className="section-padding-x" style={{ paddingTop: '4px', paddingBottom: '4px' }} aria-label="Back to the front page">
        <Link href={`/#${from}`} style={{ ...label, display: 'inline-block', padding: '12px 0', textDecoration: 'none' }}>
          ← The PR Gazette
        </Link>
      </nav>
      {children}
    </main>
  )
}
