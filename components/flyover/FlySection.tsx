import type { ReactNode } from 'react'
import { chapter, type ChapterId } from '@/lib/chapters'

/** The outlined object that stands beside the paper on this part. Drawn in sketch.js. */
export type Scene = 'press' | 'pen' | 'watch' | 'chip' | 'plane' | 'camera' | 'books' | 'server' | 'hobbies' | 'phone'

/** Tags one part of the paper with what the 3D world shows beside it. No id means the small print at the end. */
export default function FlySection({ id, dek, scene, children }: { id?: ChapterId; dek: string; scene?: Scene; children: ReactNode }) {
  const c = id && chapter(id)
  return (
    <div
      data-fly-section=""
      data-section={c ? (c.page > 1 ? c.id : undefined) : 'footer'}
      data-title={c ? c.name : ''}
      data-kicker={c ? `P.${c.page} · ${c.name}` : 'Small print'}
      data-dek={dek}
      data-scene={scene}
      data-ink={c ? c.ink : '#B8A792'}
      data-table={c ? c.table : '#0F0E0C'}
    >
      {children}
    </div>
  )
}
