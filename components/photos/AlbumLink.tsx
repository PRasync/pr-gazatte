'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { track } from '@/lib/analytics'

/** A photo on the home page that opens its category on /photos. */
export default function AlbumLink({ slug, title, className, children }: { slug: string; title: string; className: string; children: ReactNode }) {
  return (
    <Link href={`/photos#${slug}`} className={className} onClick={() => track('album_switch', { album: title, direction: 'home' })}>
      {children}
    </Link>
  )
}
