import type { Metadata } from 'next'
import Link from 'next/link'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * Pagina del link nel profilo Instagram: Instagram non rende cliccabili i link
 * nelle didascalie, quindi ogni post rimanda qui («link nel profilo») e qui
 * c'è la sua card con il collegamento alla scheda. Si legge dal calendario
 * (social/calendario.json): compaiono i post la cui ora di uscita è passata.
 */

export const metadata: Metadata = {
  title: 'Dai nostri social',
  description: 'I post di Stopvolley su Instagram e Facebook, ognuno con la sua scheda: partite, numeri e giocatori degli Slam 1980–2002.',
  alternates: { canonical: '/ig' },
  robots: { index: false, follow: true },
}
export const dynamic = 'force-dynamic'

interface Post {
  data: string
  ora: string
  rubrica: string
  tipo: 'match' | 'stat' | 'player'
  slug?: string
  titolo?: string
  messaggio?: string
  vincitore?: string
  sconfitto?: string
  torneo?: string
  anno?: number
}

/** Stesso nome file di database/social_nomi.mjs (le card JPG sul server). */
function nomeCard(p: Post) {
  const coda = (p.slug ?? p.titolo ?? '').toString().slice(0, 40)
    .replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()
  return `${p.data}-${p.tipo}-${coda}`
}

/** Ora di Roma «AAAA-MM-GG HH:MM», per confrontarla con data e ora del calendario. */
function adessoRoma() {
  const f = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  })
  return f.format(new Date()).replace('T', ' ')
}

async function postUsciti(): Promise<Post[]> {
  try {
    const cal = JSON.parse(await readFile(path.join(process.cwd(), 'social', 'calendario.json'), 'utf8'))
    const ora = adessoRoma()
    return (cal.settimane as { post: Post[] }[])
      .flatMap((s) => s.post)
      .filter((p) => `${p.data} ${p.ora}` <= ora)
      .reverse()
      .slice(0, 24)
  } catch {
    return []
  }
}

const titoloPost = (p: Post) =>
  p.tipo === 'player'
    ? p.titolo ?? ''
    : `${p.vincitore ?? ''} – ${p.sconfitto ?? ''}, ${p.torneo ?? ''} ${p.anno ?? ''}`

export default async function PaginaSocial() {
  const post = await postUsciti()
  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: '40px 20px 64px', fontFamily: 'var(--font-sans)' }}>
      <p style={{ fontSize: 10, fontWeight: 500, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 8 }}>
        Dai nostri social
      </p>
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 32, lineHeight: 1.2, color: 'var(--ink)', marginBottom: 10 }}>
        Il post che hai visto, e la sua scheda
      </h1>
      <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--muted)', marginBottom: 32, maxWidth: 620 }}>
        Tocca la card per aprire la partita o il giocatore: statistiche, video e i commenti di chi c&apos;era.
      </p>

      {post.length === 0 ? (
        <p style={{ fontSize: 14 }}>
          <Link href="/" style={{ color: 'var(--accent)' }}>Esplora l&apos;archivio →</Link>
        </p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 24 }}>
          {post.map((p) => {
            const href = `/${p.tipo === 'player' ? 'giocatori' : 'partite'}/${p.slug}?utm_source=instagram&utm_medium=bio&utm_campaign=${p.data}`
            return (
              <Link key={`${p.data}-${p.tipo}`} href={href} style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/social/card/${nomeCard(p)}.jpg`}
                  alt={p.messaggio ?? titoloPost(p)}
                  width={1080}
                  height={1350}
                  loading="lazy"
                  style={{ width: '100%', height: 'auto', display: 'block', border: '1px solid rgba(var(--ink-rgb),0.08)' }}
                />
                <p style={{ fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--muted)', marginTop: 10 }}>
                  {p.rubrica} · {new Date(`${p.data}T12:00:00Z`).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}
                </p>
                <p style={{ fontSize: 14, fontWeight: 500, color: 'var(--ink)', marginTop: 2 }}>
                  {titoloPost(p)} <span style={{ color: 'var(--accent)' }}>→</span>
                </p>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
