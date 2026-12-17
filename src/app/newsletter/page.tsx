import type { Metadata } from 'next'
import { NewsletterForm } from '@/components/NewsletterForm'
import { SectionDivider } from '@/components/SectionDivider'
import { numeriUsciti } from '@/lib/newsletter/operazioni'
import { MESI } from '@/lib/newsletter/contenuti'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  alternates: { canonical: '/newsletter' },
  title: 'Newsletter — Una volta al mese',
  description:
    'La newsletter mensile di Stopvolley: la partita del mese, gli anniversari, il numero del mese e i compleanni dei protagonisti del tennis 1980-2002.',
}

/** Numeri usciti, per l'archivio in fondo alla pagina. */
async function archivio() {
  try {
    return await numeriUsciti()
  } catch {
    return []
  }
}

export default async function NewsletterPage() {
  const usciti = await archivio()
  return (
    <>
      {/* Hero */}
      <section
        className="hero-loc-texture"
        style={{
          background: 'var(--ink)',
          padding: '72px 0 64px',
          position: 'relative',
          overflow: 'hidden',
          '--hero-loc-image': "url('/loc/loc-tennis-player.jpg')",
        } as React.CSSProperties}
      >
        <div className="hero-grid" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />
        <div className="max-w-7xl mx-auto px-6" style={{ maxWidth: 640, position: 'relative', zIndex: 1 }}>
          <p
            style={{
              fontFamily: "var(--font-sans)",
              fontSize: 10,
              fontWeight: 500,
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: 'var(--gold)',
              marginBottom: 16,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span style={{ display: 'inline-block', width: 24, height: 1, background: 'var(--gold)' }} />
            Newsletter mensile
          </p>
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: 'clamp(32px, 5vw, 48px)',
              lineHeight: 1.1,
              color: '#FFFFFF',
              marginBottom: 20,
            }}
          >
            Il tennis di allora.<br />Una volta al mese.
          </h1>
          <p
            style={{
              fontFamily: "var(--font-sans)",
              fontSize: 15,
              lineHeight: 1.7,
              color: 'rgba(255,255,255,0.5)',
              marginBottom: 32,
            }}
          >
            Il primo martedì di ogni mese: una grande partita del 1980–2002 con statistiche e video,
            gli anniversari del mese e i compleanni dei protagonisti. Niente pubblicità, disiscrizione con un clic.
          </p>
          <NewsletterForm source="newsletter-page" />
          <p
            style={{
              marginTop: 12,
              fontFamily: "var(--font-sans)",
              fontSize: 11,
              color: 'rgba(255,255,255,0.2)',
              letterSpacing: '0.04em',
            }}
          >
            Gratuita · Gli indirizzi restano sul nostro server e non vengono ceduti a nessuno
          </p>
        </div>
      </section>

      {/* Cosa aspettarsi */}
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))',
            gap: 16,
            marginBottom: 56,
          }}
        >
          {[
            {
              icon: '▶',
              title: 'La partita del mese',
              body: 'Una grande partita, spesso nell’anniversario: punteggio, statistiche e, quando c’è, il video dal canale ufficiale dello Slam.',
            },
            {
              icon: '📅',
              title: 'Accadde in questo mese',
              body: 'Le finali giocate nello stesso mese negli anni dell’archivio, con quanti anni sono passati.',
            },
            {
              icon: '📊',
              title: 'Il numero del mese',
              body: 'Un primato dell’archivio: ace, durate, palle break, sorprese di classifica. Dati del dataset Sackmann.',
            },
            {
              icon: '✒',
              title: 'Compleanni e novità',
              body: 'I protagonisti nati in quel mese e quello che è arrivato sul sito: nuovi video, nuove foto, nuove schede.',
            },
          ].map(({ icon, title, body }) => (
            <div
              key={title}
              style={{
                background: '#FFFFFF',
                border: '1px solid rgba(var(--ink-rgb),0.08)',
                borderRadius: 2,
                padding: '20px',
              }}
            >
              <p
                style={{
                  fontSize: 24,
                  marginBottom: 12,
                  lineHeight: 1,
                }}
              >
                {icon}
              </p>
              <p style={{ fontFamily: "var(--font-sans)", fontSize: 14, fontWeight: 600, color: 'var(--ink)', marginBottom: 6 }}>
                {title}
              </p>
              <p style={{ fontFamily: "var(--font-sans)", fontSize: 13, lineHeight: 1.65, color: 'var(--muted)' }}>
                {body}
              </p>
            </div>
          ))}
        </div>

        <SectionDivider />

        {/* Archivio edizioni passate */}
        <div>
          <p
            style={{
              fontFamily: "var(--font-sans)",
              fontSize: 10,
              fontWeight: 500,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: 'var(--muted)',
              marginBottom: 16,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <span style={{ display: 'inline-block', width: 20, height: 1, background: 'var(--muted)', opacity: 0.4 }} />
            Edizioni passate
          </p>
          <h2 style={{ fontFamily: "var(--font-serif)", fontSize: 26, color: 'var(--ink)', marginBottom: 24 }}>
            Archivio newsletter
          </h2>

          {usciti.length === 0 ? (
            <p style={{ fontFamily: "var(--font-sans)", fontSize: 14, color: 'var(--muted)' }}>
              Il primo numero non è ancora uscito: qui troverai tutti i numeri inviati, leggibili anche sul sito.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {usciti.map((ed) => {
                const [anno, mm] = String(ed.month).split('-').map((x) => parseInt(x, 10))
                return (
                  <div
                    key={ed.month}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '16px 0',
                      borderBottom: '1px solid rgba(var(--ink-rgb),0.06)',
                      gap: 16,
                    }}
                  >
                    <div>
                      <p style={{ fontFamily: "var(--font-sans)", fontSize: 11, color: 'var(--muted)', marginBottom: 4, textTransform: 'capitalize' }}>
                        {MESI[mm - 1]} {anno}
                      </p>
                      <p style={{ fontFamily: "var(--font-serif)", fontSize: 16, color: 'var(--ink)' }}>
                        {String(ed.subject).replace(/^Stopvolley · /, '')}
                      </p>
                    </div>
                    <a
                      href={`/newsletter/numero/${ed.month}`}
                      style={{
                        fontFamily: "var(--font-sans)",
                        fontSize: 11,
                        fontWeight: 500,
                        color: 'var(--accent)',
                        textDecoration: 'none',
                        whiteSpace: 'nowrap',
                        letterSpacing: '0.04em',
                      }}
                    >
                      Leggi →
                    </a>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
