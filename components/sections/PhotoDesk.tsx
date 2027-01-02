import NpImage from '@/components/NpImage'
import NextPage from '@/components/NextPage'
import SectionFiller from '@/components/SectionFiller'
import { ContinuedLink } from '@/components/InsidePage'
import AlbumLink from '@/components/photos/AlbumLink'
import ColourSwitch from '@/components/photos/ColourSwitch'
import { albums, photoCount } from '@/content/photoAlbums'
import { meta, editorsNote } from '@/content/photos.mdx'
import { photoUrl } from '@/utils/cdn'

// The big photo changes once a day, like the front page headline. Only landscape photos take a turn.
function photoOfTheDay() {
  const wide = albums.flatMap((album) => (album.wide ?? []).map((seq) => ({ album, seq })))
  return wide[Math.floor(Date.now() / 86_400_000) % wide.length]
}

// The front page shows one big photo and a tile for each category; /photos has all of them.
export default function PhotoDesk() {
  const lead = photoOfTheDay()
  return (
    <section id="photos" style={{ borderBottom: '2px solid var(--fg)' }}>
      <div className="ps section-padding-x">
        <div className="ps-head">
          <h2 className="ps-title">The <span style={{ color: 'var(--accent)' }}>Photo</span> Pages.</h2>
          <p className="ps-dek">{meta.pullQuote}</p>
        </div>

        <div className="ps-lead">
          {/* Stays flat on the 3D page: raised, it ran into the raised title just above it */}
          <figure className="ps-big" data-fly-flat="">
            <AlbumLink slug={lead.album.slug} title={lead.album.title} className="photo-frame ps-big-frame">
              <NpImage className="gallery-photo" src={photoUrl(lead.album.slug, lead.seq, 'medium')} alt={`${lead.album.label}, photo ${lead.seq}`} fill sizes="(max-width: 759px) 94vw, 720px" quality={80} />
            </AlbumLink>
            <figcaption className="ps-cap"><b>Photo of the day</b> {lead.album.description}</figcaption>
          </figure>
          <div className="ps-note">
            <div className="ps-kicker">Editor&apos;s note</div>
            {editorsNote.map((para) => <p key={para}>{para}</p>)}
            <ContinuedLink href="/photos">See all {photoCount} photos</ContinuedLink>
            <ColourSwitch />
          </div>
        </div>

        <div className="ps-kicker">Pick a category</div>
        <ul className="ps-tiles" data-fly-flat="">
          {albums.map((a) => (
            <li key={a.slug}>
              <AlbumLink slug={a.slug} title={a.title} className="ps-tile">
                <span className="photo-frame ps-tile-frame">
                  <NpImage className="gallery-photo" src={photoUrl(a.slug, a.cover ?? a.sequences[0], 'thumb')} alt="" fill sizes="220px" unoptimized />
                </span>
                <span className="ps-tile-name">{a.label}</span>
                <span className="ps-tile-count">{a.title} · {a.sequences.length} photos</span>
              </AlbumLink>
            </li>
          ))}
        </ul>
        <div style={{ textAlign: 'right', paddingBottom: '20px' }}><NextPage after="skyline" /></div>
      </div>
      <SectionFiller id="skyline" />
    </section>
  )
}
