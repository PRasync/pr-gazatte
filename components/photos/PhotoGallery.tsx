'use client'

import { useCallback, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { track } from '@/lib/analytics'
import NpImage from '@/components/NpImage'
import SectionFlag from '@/components/SectionFlag'
import SectionFiller from '@/components/SectionFiller'
import { ColourButton } from './ColourSwitch'
import { useOriginalColours } from './useOriginalColours'
import { albums, getPhotoUrl, photoCount } from '@/content/photoAlbums'
import { meta } from '@/content/photos.mdx'

// The lightbox loads only when a photo is opened
const PhotoLightbox = dynamic(() => import('@/components/PhotoLightbox'), { ssr: false })

const ALL = 'all'

/** Every photo by category. Tiles use the small files and load as they come near the screen. */
export default function PhotoGallery() {
  const [shown, setShown] = useState(ALL)
  const [open, setOpen] = useState<{ album: number; photo: number } | null>(null)
  const [original, toggleOriginal] = useOriginalColours()

  // /photos#doors opens one category, so a category can be linked to and the back button works
  useEffect(() => {
    const read = () => {
      const slug = window.location.hash.slice(1)
      setShown(albums.some((a) => a.slug === slug) ? slug : ALL)
    }
    read()
    window.addEventListener('hashchange', read)
    window.addEventListener('popstate', read)
    return () => {
      window.removeEventListener('hashchange', read)
      window.removeEventListener('popstate', read)
    }
  }, [])

  const pick = (slug: string, title: string) => {
    if (slug === shown) return
    track('album_switch', { album: title, direction: 'index' })
    setShown(slug)
    window.history.pushState(null, '', slug === ALL ? window.location.pathname : `#${slug}`)
  }

  const openPhoto = (album: number, photo: number) => {
    track('photo_open', { album: albums[album].title, photo: photo + 1 })
    setOpen({ album, photo })
  }
  const close = useCallback(() => setOpen(null), [])

  return (
    <section className="pg">
      <SectionFlag id="skyline" />
      <div className="section-padding-x">
        <div className="ps-head">
          <h1 className="ps-title">The <span style={{ color: 'var(--accent)' }}>Photo</span> Pages.</h1>
          <p className="ps-dek">{meta.headerQuote}</p>
        </div>
      </div>

      <div className="pg-bar section-padding-x">
        <div className="pg-tabs" role="group" aria-label="Photo categories">
          <button type="button" aria-pressed={shown === ALL} onClick={() => pick(ALL, 'All')}>All <i>{photoCount}</i></button>
          {albums.map((a) => (
            <button key={a.slug} type="button" aria-pressed={shown === a.slug} onClick={() => pick(a.slug, a.title)}>{a.label} <i>{a.sequences.length}</i></button>
          ))}
        </div>
        <ColourButton original={original} onToggle={toggleOriginal} />
      </div>

      <div className="section-padding-x pg-body">
        {albums.map((a, ai) => (shown === ALL || shown === a.slug) && (
          <div key={a.slug} className="pg-album">
            <div className="pg-album-head">
              <h2>{a.label}</h2>
              <p><b>{a.title}.</b> {a.description}</p>
            </div>
            <ul className="pg-grid">
              {a.sequences.map((seq, pi) => {
                const wide = a.wide?.includes(seq)
                return (
                  <li key={seq} className={wide ? 'pg-wide' : undefined}>
                    <button type="button" className="photo-frame" onClick={() => openPhoto(ai, pi)} aria-label={`Open ${a.label}, photo ${pi + 1} of ${a.sequences.length}`}>
                      <NpImage className="gallery-photo" src={getPhotoUrl(a, pi, wide ? 'medium' : 'thumb')} alt="" fill sizes="(max-width: 759px) 46vw, 260px" unoptimized={!wide} />
                      <span>{pi + 1}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>

      {open && (
        <PhotoLightbox album={albums[open.album]} initialIndex={open.photo} showOriginal={original} onToggleOriginal={toggleOriginal} onClose={close} />
      )}
      <SectionFiller id="skyline" />
    </section>
  )
}
