/**
 * Sitemap divisa per sezione: un indice (/sitemap.xml) e un file per tipo di
 * pagina (/sitemaps/<sezione>.xml). Così Search Console mostra copertura ed
 * errori per sezione, e ogni file resta ben sotto il limite di 50.000 indirizzi.
 *
 * La data di ultima modifica (lastmod) viene dal database: Google la usa solo
 * se è attendibile, per questo non si mette mai "oggi" d'ufficio. Le pagine
 * senza una data vera escono senza lastmod. changefreq e priority non ci sono:
 * Google li ignora.
 */
import { getDb } from '@/lib/supabase'
import { SITE_URL } from '@/lib/site'

export const SEZIONI = ['pagine', 'partite', 'giocatori', 'tornei'] as const
export type Sezione = (typeof SEZIONI)[number]

interface Voce { percorso: string; lastmod?: Date | string | null }

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const data = (d?: Date | string | null) => (d ? new Date(d).toISOString() : null)

/** Tutti gli indirizzi di una sezione, con la loro data di modifica. */
async function voci(sezione: Sezione): Promise<Voce[]> {
  const db = getDb()

  if (sezione === 'partite') {
    const righe = await db`SELECT slug, updated_at FROM matches WHERE slug IS NOT NULL ORDER BY year, slug`
    return righe.map((r) => ({ percorso: `/partite/${r.slug}`, lastmod: r.updated_at }))
  }

  if (sezione === 'giocatori') {
    const righe = await db`SELECT slug, updated_at FROM players WHERE slug IS NOT NULL ORDER BY slug`
    return righe.map((r) => ({ percorso: `/giocatori/${r.slug}`, lastmod: r.updated_at }))
  }

  if (sezione === 'tornei') {
    // pagina del torneo + una pagina per ogni anno in cui esistono partite
    const anni = await db`
      SELECT t.slug, m.year, MAX(m.updated_at) AS lastmod
      FROM matches m JOIN tournaments t ON t.id = m.tournament_id
      WHERE t.slug IS NOT NULL
      GROUP BY t.slug, m.year
      ORDER BY t.slug, m.year`
    const perTorneo = new Map<string, Date>()
    for (const r of anni) {
      const d = new Date(r.lastmod)
      const prec = perTorneo.get(r.slug)
      if (!prec || d > prec) perTorneo.set(r.slug, d)
    }
    return [
      ...[...perTorneo].map(([slug, d]) => ({ percorso: `/tornei/${slug}`, lastmod: d })),
      ...anni.map((r) => ({ percorso: `/tornei/${r.slug}/${r.year}`, lastmod: r.lastmod })),
    ]
  }

  // pagine fisse e archivio della newsletter
  const [{ partite, giocatori }] = await db`
    SELECT (SELECT MAX(updated_at) FROM matches) AS partite,
           (SELECT MAX(updated_at) FROM players) AS giocatori`
  const numeri = await db`
    SELECT month, COALESCE(sent_at, created_at) AS lastmod
    FROM newsletter_issues WHERE status = 'sent' ORDER BY month`
  return [
    { percorso: '/', lastmod: partite },
    { percorso: '/partite', lastmod: partite },
    { percorso: '/giocatori', lastmod: giocatori },
    { percorso: '/tornei', lastmod: partite },
    { percorso: '/la-voce-narrante' },
    { percorso: '/newsletter', lastmod: numeri.at(-1)?.lastmod ?? null },
    ...numeri.map((n) => ({ percorso: `/newsletter/numero/${n.month}`, lastmod: n.lastmod })),
    { percorso: '/privacy' },
  ]
}

const intestazioni = {
  'Content-Type': 'application/xml; charset=utf-8',
  'Cache-Control': 'public, max-age=3600',
}

export async function rispostaSezione(sezione: Sezione) {
  const righe = (await voci(sezione)).map((v) => {
    const lm = data(v.lastmod)
    return `<url><loc>${esc(SITE_URL + v.percorso)}</loc>${lm ? `<lastmod>${lm}</lastmod>` : ''}</url>`
  })
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${righe.join('\n')}\n</urlset>\n`
  return new Response(xml, { headers: intestazioni })
}

export async function rispostaIndice() {
  const db = getDb()
  const [{ partite, giocatori }] = await db`
    SELECT (SELECT MAX(updated_at) FROM matches) AS partite,
           (SELECT MAX(updated_at) FROM players) AS giocatori`
  const lastmod: Record<Sezione, string | null> = {
    pagine: data(partite),
    partite: data(partite),
    giocatori: data(giocatori),
    tornei: data(partite),
  }
  const righe = SEZIONI.map((s) => {
    const lm = lastmod[s]
    return `<sitemap><loc>${esc(`${SITE_URL}/sitemaps/${s}.xml`)}</loc>${lm ? `<lastmod>${lm}</lastmod>` : ''}</sitemap>`
  })
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${righe.join('\n')}\n</sitemapindex>\n`
  return new Response(xml, { headers: intestazioni })
}
