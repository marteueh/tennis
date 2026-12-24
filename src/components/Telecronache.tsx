import Link from 'next/link'
import type { Match } from '@/lib/types'
import { ROUND_LABELS } from '@/lib/types'
import { playerFullName } from '@/lib/utils'

/**
 * Blocco «Le telecronache di Tommasi e Clerici»: solo le partite che hanno la
 * versione con la voce italiana. Ogni riquadro porta alla scheda, dove il
 * player parte già sulla voce di Tommasi (l'anteprima è quella di YouTube,
 * come nel player della scheda).
 */
export function Telecronache({
  partite,
  titolo = 'Le telecronache di Tommasi e Clerici',
  occhiello = 'Con la voce italiana',
  testo,
  tutteHref,
  scuro = false,
}: {
  partite: Match[]
  titolo?: string
  occhiello?: string
  testo?: string
  tutteHref?: string
  scuro?: boolean
}) {
  if (partite.length === 0) return null
  const inchiostro = scuro ? '#FFFFFF' : 'var(--ink)'
  const tenue = scuro ? 'rgba(255,255,255,0.55)' : 'var(--muted)'

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
        <div style={{ maxWidth: 640 }}>
          <p
            style={{
              fontFamily: 'var(--font-sans)', fontSize: 10, fontWeight: 500, letterSpacing: '0.18em',
              textTransform: 'uppercase', color: 'var(--gold)', marginBottom: 8,
              display: 'flex', alignItems: 'center', gap: 8,
            }}
          >
            <span style={{ display: 'inline-block', width: 20, height: 1, background: 'var(--gold)', opacity: 0.6 }} />
            {occhiello}
          </p>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 28, color: inchiostro, lineHeight: 1.2, marginBottom: testo ? 10 : 0 }}>
            {titolo}
          </h2>
          {testo && (
            <p style={{ fontFamily: 'var(--font-sans)', fontSize: 14, lineHeight: 1.65, color: tenue }}>{testo}</p>
          )}
        </div>
        {tutteHref && (
          <Link
            href={tutteHref}
            style={{
              fontFamily: 'var(--font-sans)', fontSize: 11, fontWeight: 500, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: 'var(--accent)', textDecoration: 'none',
            }}
          >
            Tutte le telecronache →
          </Link>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(250px, 100%), 1fr))', gap: 20 }}>
        {partite.map((m) => {
          const turno = ROUND_LABELS[m.round] ?? m.round
          const torneo = m.tournament?.name_it ?? m.tournament?.name ?? ''
          const vincitore = m.winner ? playerFullName(m.winner) : ''
          const sconfitto = m.loser ? playerFullName(m.loser) : ''
          return (
            <Link key={m.id} href={`/partite/${m.slug}#video`} style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}>
              <div style={{ position: 'relative', aspectRatio: '16 / 9', background: '#000', overflow: 'hidden', borderRadius: 2 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`https://i.ytimg.com/vi/${m.youtube_tommasi_id}/hqdefault.jpg`}
                  alt={`${vincitore} – ${sconfitto}, ${torneo} ${m.year}: telecronaca di Tommasi e Clerici`}
                  loading="lazy"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85, display: 'block' }}
                />
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)',
                    width: 52, height: 52, borderRadius: '50%', background: 'var(--accent)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <span style={{ width: 0, height: 0, borderTop: '9px solid transparent', borderBottom: '9px solid transparent', borderLeft: '15px solid #FFFFFF', marginLeft: 4 }} />
                </span>
                <span
                  style={{
                    position: 'absolute', left: 10, top: 10, fontFamily: 'var(--font-sans)', fontSize: 9, fontWeight: 600,
                    letterSpacing: '0.1em', textTransform: 'uppercase', color: '#FFFFFF', background: 'rgba(0,0,0,0.6)', padding: '3px 7px',
                  }}
                >
                  Tommasi · Clerici
                </span>
                {m.youtube_tommasi_parti && m.youtube_tommasi_parti.length > 1 && (
                  <span
                    style={{
                      position: 'absolute', right: 10, bottom: 10, fontFamily: 'var(--font-sans)', fontSize: 9, fontWeight: 600,
                      letterSpacing: '0.1em', textTransform: 'uppercase', color: '#FFFFFF', background: 'rgba(0,0,0,0.6)', padding: '3px 7px',
                    }}
                  >
                    In {m.youtube_tommasi_parti.length} parti
                  </span>
                )}
              </div>
              <p style={{ fontFamily: 'var(--font-sans)', fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: tenue, marginTop: 10 }}>
                {torneo} {m.year} · {turno}
              </p>
              <p style={{ fontFamily: 'var(--font-serif)', fontSize: 17, lineHeight: 1.3, color: inchiostro, marginTop: 3 }}>
                {vincitore} <span style={{ color: tenue, fontStyle: 'italic', fontSize: 14 }}>b.</span> {sconfitto}
              </p>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
