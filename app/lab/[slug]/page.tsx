import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SHARE_IMAGE } from '@/components/InsidePage'
import { projects } from '@/content/lab.mdx'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://prasannar.com'

const condensed = '"Barlow Condensed", sans-serif'
const serif = '"Source Serif 4", serif'
const display = '"Bodoni Moda", serif'

const label = {
  fontFamily: condensed,
  fontSize: '13px',
  fontWeight: 700,
  letterSpacing: '.12em',
  textTransform: 'uppercase',
  color: 'var(--fg)',
} as const

const heading = {
  fontFamily: display,
  fontSize: 'clamp(24px, 4vw, 32px)',
  fontWeight: 800,
  lineHeight: 1.15,
  color: 'var(--fg)',
  margin: '36px 0 12px',
} as const

type Props = { params: Promise<{ slug: string }> }

// Only the projects with a `page` in content/lab.mdx exist; any other slug is a 404
export const dynamicParams = false

const reports = projects.filter((p) => p.page)

export function generateStaticParams() {
  return reports.map((p) => ({ slug: p.page!.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const page = reports.find((p) => p.page!.slug === slug)?.page
  if (!page) return {}
  const title = `${page.title} by Prasanna Rajendran`
  const description = page.description
  const images = [SHARE_IMAGE]
  return {
    title,
    description,
    // The layout's canonical is the home page, so each report must name itself
    alternates: { canonical: `/lab/${slug}` },
    openGraph: { type: 'article', url: `/lab/${slug}`, siteName: 'The PR Gazette', title, description, images },
    twitter: { card: 'summary_large_image', title, description, images },
  }
}

export default async function LabProjectPage({ params }: Props) {
  const { slug } = await params
  const project = reports.find((p) => p.page!.slug === slug)
  if (!project) notFound()
  const page = project.page!

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: page.title,
    description: page.description,
    url: `${SITE_URL}/lab/${slug}`,
    codeRepository: project.links.find((l) => l.label === 'GitHub')?.href,
    author: { '@id': `${SITE_URL}/#person` },
  }

  return (
    <main className="section-padding-x" style={{ paddingTop: '24px', paddingBottom: '64px' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div style={{ maxWidth: '720px', margin: '0 auto' }}>
        <nav style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap', borderBottom: '2px solid var(--fg)', paddingBottom: '12px' }}>
          <Link href="/" style={{ ...label, textDecoration: 'none' }}>← The PR Gazette</Link>
          <Link href="/lab" style={{ ...label, color: 'var(--accent)' }}>All Lab projects</Link>
        </nav>

        <article>
          <h1 style={{ fontFamily: display, fontSize: 'clamp(40px, 8vw, 76px)', fontWeight: 900, lineHeight: 1, letterSpacing: '-0.02em', color: 'var(--fg)', margin: '40px 0 16px' }}>
            {page.title}
          </h1>
          <p style={{ fontFamily: serif, fontSize: 'clamp(18px, 2.6vw, 22px)', fontStyle: 'italic', lineHeight: 1.45, color: 'var(--fg)', margin: '0 0 20px' }}>
            {page.intro}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 24px', borderTop: '1px solid var(--fg)', borderBottom: '1px solid var(--fg)', padding: '10px 0' }}>
            <span style={label}>By Prasanna Rajendran</span>
            <span style={label}>Status: {project.status}</span>
            {project.links.map((l) => (
              <a key={l.label} href={l.href} data-project={project.name} data-project-link={l.label} style={{ ...label, textDecoration: 'underline' }}>{l.label === 'Live' ? 'Open the app' : l.label}</a>
            ))}
          </div>

          {page.sections.map((s) => (
            <section key={s.heading}>
              <h2 style={heading}>{s.heading}</h2>
              {s.paragraphs.map((t) => (
                <p key={t} style={{ fontFamily: serif, fontSize: '17px', lineHeight: 1.7, color: 'var(--fg)', margin: '0 0 16px' }}>{t}</p>
              ))}
            </section>
          ))}

          <h2 style={heading}>Stack</h2>
          <dl style={{ margin: 0 }}>
            {page.stack.map(([k, v]) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', borderTop: '1px solid rgba(128,128,128,0.4)', padding: '8px 0', fontFamily: condensed, fontSize: '16px', color: 'var(--fg)' }}>
                <dt>{k}</dt>
                <dd style={{ margin: 0, fontWeight: 700, textAlign: 'right' }}>{v}</dd>
              </div>
            ))}
          </dl>
        </article>

        <footer style={{ borderTop: '2px solid var(--fg)', marginTop: '40px', paddingTop: '16px' }}>
          <p style={{ fontFamily: serif, fontSize: '16px', lineHeight: 1.6, color: 'var(--fg)', margin: '0 0 16px' }}>
            Prasanna Rajendran is a software engineer and project manager in Chennai, India.{' '}
            <Link href="/" style={{ color: 'var(--fg)', textDecoration: 'underline' }}>Read his full story in The PR Gazette</Link>.
          </p>
          <h2 style={{ ...label, margin: '24px 0 12px' }}>More from the Lab</h2>
          <ul style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 24px', listStyle: 'none', margin: 0, padding: 0 }}>
            {reports.filter((p) => p !== project).map((p) => (
              <li key={p.name}>
                <Link href={`/lab/${p.page!.slug}`} data-project={p.name} style={{ fontFamily: serif, fontSize: '16px', color: 'var(--fg)', textDecoration: 'underline' }}>{p.page!.title}</Link>
              </li>
            ))}
          </ul>
        </footer>
      </div>
    </main>
  )
}
