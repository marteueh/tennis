import type { MetadataRoute } from 'next'
import { SITE_URL, indicizzabile } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  if (!indicizzabile) {
    return { rules: { userAgent: '*', disallow: '/' } }
  }
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
