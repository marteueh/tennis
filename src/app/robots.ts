import type { MetadataRoute } from 'next'
import { SITE_URL, indicizzabile } from '@/lib/site'

/**
 * Pagine private o tecniche, escluse per tutti. /api/og e /api/social restano
 * aperte: sono le immagini di anteprima che motori e social leggono.
 */
const ESCLUSE = [
  '/admin', '/account', '/auth', '/api/',
  '/newsletter/approva', '/newsletter/conferma', '/newsletter/disiscriviti',
]
const APERTE = ['/', '/api/og', '/api/social']

/**
 * Assistenti AI e raccolta per l'addestramento: tutti ammessi (decisione del
 * 17/12/2026), per aumentare le probabilità che Stopvolley venga citato.
 * Hanno un gruppo proprio perché un bot che trova il suo nome ignora il
 * gruppo "*": le esclusioni vanno ripetute.
 */
const ASSISTENTI_AI = [
  // ricerca e risposte in tempo reale
  'OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User',
  // raccolta per l'addestramento dei modelli
  'GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'meta-externalagent',
]

export default function robots(): MetadataRoute.Robots {
  if (!indicizzabile) {
    return { rules: { userAgent: '*', disallow: '/' } }
  }
  return {
    rules: [
      { userAgent: '*', allow: APERTE, disallow: ESCLUSE },
      { userAgent: ASSISTENTI_AI, allow: APERTE, disallow: ESCLUSE },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
