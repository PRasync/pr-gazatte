export const CDN_BASE = 'https://cdn.jsdelivr.net/gh/PRasync/static@master'

export type PhotoVariant = 'thumb' | 'medium' | 'full'

/**
 * Returns the CDN URL for a specific photo variant.
 * @param album  Album slug (e.g. 'doors')
 * @param seq    Zero-padded sequence string (e.g. '001')
 * @param variant Image size variant
 */
export function photoUrl(album: string, seq: string, variant: PhotoVariant): string {
  return `${CDN_BASE}/images/generated/${album}/${seq}/${variant}.webp`
}
