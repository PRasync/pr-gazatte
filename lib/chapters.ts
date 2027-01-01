/**
 * The eight pages of the Gazette. Every name ends in "line", so they rhyme and stick.
 * The nav, the phone menu, the front page index, the section bars, the page numbers,
 * the footer and the 3D page all read this list: rename or reorder a page here only.
 */
export const chapters = [
  { id: 'headline',  name: 'Headline',  what: 'Who I am',          accent: '#C1272D' },
  { id: 'timeline',  name: 'Timeline',  what: 'My career',         accent: '#D4A500' },
  { id: 'mainline',  name: 'Mainline',  what: 'My skills',         accent: '#EC008C' },
  { id: 'skyline',   name: 'Skyline',   what: 'Travel and photos', accent: '#00AFEC' },
  { id: 'storyline', name: 'Storyline', what: 'Books',             accent: '#EC008C' },
  { id: 'pipeline',  name: 'Pipeline',  what: 'Things I build',    accent: '#C1272D' },
  { id: 'sideline',  name: 'Sideline',  what: 'Hobbies',           accent: '#D4A500' },
  { id: 'hotline',   name: 'Hotline',   what: 'Say hello',         accent: '#00AFEC' },
] as const

export type ChapterId = (typeof chapters)[number]['id']

export function chapter(id: ChapterId) {
  const i = chapters.findIndex((c) => c.id === id)
  return { ...chapters[i], page: i + 1, next: chapters[i + 1] }
}

/** Ids for the scroll tracker. The front page has no hash of its own, so it is left out. */
export const TRACKED_IDS: string[] = [...chapters.slice(1).map((c) => c.id), 'footer']
