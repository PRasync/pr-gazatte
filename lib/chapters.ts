/**
 * The eight pages of the Gazette. Every name ends in "line", so they rhyme and stick.
 * The nav, the phone menu, the front page index, the section bars, the page numbers,
 * the footer and the 3D page all read this list: rename or reorder a page here only.
 *
 * `accent` is the small print mark at the foot of the page. `table` and `ink` colour the 3D world
 * beside it: the table, and the lines drawn on it. They are the paper's own tones (newsprint,
 * printer's black, grey, and the browns of the photo filter). Neighbours differ by how light and
 * how warm they are, never by a colour the paper lacks.
 */
export const chapters = [
  { id: 'headline',  name: 'Headline',  what: 'Who I am',          accent: '#C1272D', ink: '#F1E8D6', table: '#14130F' },
  { id: 'timeline',  name: 'Timeline',  what: 'My career',         accent: '#D4A500', ink: '#E2B98D', table: '#2E2013' },
  { id: 'mainline',  name: 'Mainline',  what: 'My skills',         accent: '#EC008C', ink: '#D3C8BB', table: '#2F2D29' },
  { id: 'skyline',   name: 'Skyline',   what: 'Travel and photos', accent: '#00AFEC', ink: '#F5DFBB', table: '#4A3522' },
  { id: 'storyline', name: 'Storyline', what: 'Books',             accent: '#EC008C', ink: '#CF9068', table: '#20130C' },
  { id: 'pipeline',  name: 'Pipeline',  what: 'Things I build',    accent: '#C1272D', ink: '#C9BAA5', table: '#383530' },
  { id: 'sideline',  name: 'Sideline',  what: 'Hobbies',           accent: '#D4A500', ink: '#E8C48F', table: '#3E2A18' },
  { id: 'hotline',   name: 'Hotline',   what: 'Say hello',         accent: '#00AFEC', ink: '#F4EFE6', table: '#1A1713' },
] as const

export type ChapterId = (typeof chapters)[number]['id']

export function chapter(id: ChapterId) {
  const i = chapters.findIndex((c) => c.id === id)
  return { ...chapters[i], page: i + 1, next: chapters[i + 1] }
}

/** Ids for the scroll tracker. The front page has no hash of its own, so it is left out. */
export const TRACKED_IDS: string[] = [...chapters.slice(1).map((c) => c.id), 'footer']
