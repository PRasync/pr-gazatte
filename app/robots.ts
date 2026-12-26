import { MetadataRoute } from 'next'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://prasannar.com'

// Crawlers that collect pages to train AI models. None of these affect Google or Bing search results.
// Based on the list Cloudflare adds while its proxy is on, so the block stays when the proxy goes off.
const AI_TRAINING_BOTS = [
  'Amazonbot',
  'anthropic-ai',
  'Applebot-Extended',
  'Bytespider',
  'CCBot',
  'Claude-Web',
  'ClaudeBot',
  'cohere-ai',
  'Cotoyogi',
  'Diffbot',
  'Google-CloudVertexBot',
  'Google-Extended',
  'GoogleOther',
  'GPTBot',
  'ICC-Crawler',
  'KimiBot',
  'meta-externalagent',
  'MistralAI-Training',
  'omgili',
]

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/' },
      { userAgent: AI_TRAINING_BOTS, disallow: '/' },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
