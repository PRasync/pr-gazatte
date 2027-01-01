import type { ReactNode } from 'react'
import { chapter, type ChapterId } from '@/lib/chapters'

/** The district of the town that stands beside the paper on this page. Built in town.js. */
export type Scene = 'press' | 'bank' | 'railway' | 'airport' | 'library' | 'works' | 'hills' | 'post'

/** Tags one part of the paper with what the 3D world shows beside it. No id means the colophon. */
export default function FlySection({ id, dek, scene, signs, children }: { id?: ChapterId; dek: string; scene?: Scene; signs?: string; children: ReactNode }) {
  const c = id && chapter(id)
  return (
    <div
      data-fly-section=""
      data-section={c ? (c.page > 1 ? c.id : undefined) : 'footer'}
      data-title={c ? c.name : ''}
      data-kicker={c ? `P.${c.page} · ${c.name}` : 'Small print'}
      data-dek={dek}
      data-scene={scene}
      data-signs={signs}
      data-accent={c ? c.accent : '#C1272D'}
    >
      {children}
    </div>
  )
}
