import { photoUrl } from '@/utils/cdn'

export type PhotoVariant = 'thumb' | 'medium' | 'full'

/**
 * The photo categories. This file is all you edit to add photos.
 *
 * To add photos to a category: upload them to the `static` repo as
 *   images/generated/<slug>/<number>/thumb.webp, medium.webp and full.webp
 * then raise the last number in that category's range().
 *
 * To add a category: copy one block below, give it a new slug, and upload its photos the same way.
 * The home page tiles, the /photos page, its buttons and all the counts follow on their own.
 */
export interface Album {
  slug: string
  title: string
  /** The category in plain words, for the buttons and tiles */
  label: string
  /** Word within the title to render in accent color */
  highlight: string
  description: string
  color: string
  /** Ordered list of zero-padded sequence strings */
  sequences: string[]
  /** The number of the photo on the home page tile. The first photo when left out. */
  cover?: string
  /** Numbers of the landscape photos: they get a double-width tile, and take turns as the big photo on the home page */
  wide?: string[]
}

function range(start: number, end: number): string[] {
  return Array.from({ length: end - start + 1 }, (_, i) =>
    String(start + i).padStart(3, '0')
  )
}

export const albums: Album[] = [
  {
    slug: 'doors',
    title: 'Knock Knock',
    label: 'Doors and windows',
    highlight: 'Knock',
    description: 'Unique doors and windows from around the world.',
    color: '#8B2020',
    sequences: range(1, 16),
    cover: '006',
    wide: ['008', '010'],
  },
  {
    slug: 'macro',
    title: 'Too Close For Comfort',
    label: 'Close-ups',
    highlight: 'Close',
    description: 'Get closer to the world around you.',
    color: '#2a5a3b',
    sequences: ['002', ...range(4, 12), '014', '015'],
    cover: '015',
  },
  {
    slug: 'minimal',
    title: 'Nothing To See Here',
    label: 'Minimal',
    highlight: 'Nothing',
    description: 'Less is the new more.',
    color: '#1a3a5c',
    sequences: range(1, 7),
    cover: '002',
    wide: ['001', '007'],
  },
  {
    slug: 'nature',
    title: 'Did Not Plant This',
    label: 'Nature',
    highlight: 'Plant',
    description: 'Indeed the most beautiful mother nature.',
    color: '#7a4a2a',
    sequences: range(1, 5),
    cover: '004',
    wide: ['001', '002', '005'],
  },
  {
    slug: 'patterns',
    title: 'Obsessive Tendencies',
    label: 'Patterns',
    highlight: 'Obsessive',
    description: 'They are everywhere, just look around.',
    color: '#5a2a5a',
    sequences: ['001', '002'],
    cover: '001',
    wide: ['001', '002'],
  },
]

/** How many photos there are in all categories together */
export const photoCount = albums.reduce((n, a) => n + a.sequences.length, 0)

/** Convenience: get a photo URL from an album by index */
export function getPhotoUrl(album: Album, index: number, variant: PhotoVariant): string {
  return photoUrl(album.slug, album.sequences[index], variant)
}
