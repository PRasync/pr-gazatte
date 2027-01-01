import { MetadataRoute } from 'next'
import { projects } from '@/content/lab.mdx'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://prasannar.com'

// Update when page content changes. A build-time `new Date()` tells search engines nothing.
const LAST_UPDATED = '2027-01-01'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: LAST_UPDATED,
      changeFrequency: 'monthly',
      priority: 1,
    },
    ...['lab', 'career', 'stack', 'books', 'travel', 'photos', 'hobbies'].map((p) => ({ url: `${SITE_URL}/${p}`, lastModified: LAST_UPDATED })),
    ...projects.filter((p) => p.page).map((p) => ({
      url: `${SITE_URL}/lab/${p.page!.slug}`,
      lastModified: LAST_UPDATED,
    })),
  ]
}
