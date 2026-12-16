'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { readConsent, writeConsent, type ConsentChoice } from '@/lib/consent'

/**
 * Banner di consenso ai cookie di misurazione.
 *
 * Compare solo se l'utente non ha ancora scelto. Finché non sceglie, GA4 è in
 * consent denied: nessun cookie, solo ping anonimi senza identificatori.
 */
export function CookieBanner() {
  const [visibile, setVisibile] = useState(false)

  useEffect(() => {
    // il controllo va fatto dopo il mount: in SSR localStorage non esiste e
    // renderizzare il banner lato server farebbe un flash a chi ha già scelto
    setVisibile(readConsent() === null)
  }, [])

  function scegli(choice: ConsentChoice) {
    writeConsent(choice)
    setVisibile(false)
  }

  if (!visibile) return null

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Preferenze cookie"
      style={{
        position: 'fixed',
        left: 16,
        right: 16,
        bottom: 16,
        zIndex: 60,
        maxWidth: 620,
        margin: '0 auto',
        padding: '18px 20px',
        background: 'var(--paper)',
        border: '1px solid rgba(var(--ink-rgb),0.15)',
        borderTop: '2px solid var(--accent)',
        borderRadius: 2,
        boxShadow: '0 8px 32px rgba(28,26,23,0.16)',
      }}
    >
      <p
        style={{
          fontFamily: 'var(--font-sans)',
          fontSize: 13,
          lineHeight: 1.6,
          color: 'var(--ink)',
          marginBottom: 14,
        }}
      >
        Usiamo Google Analytics per capire quali partite dell&apos;archivio vengono
        lette. Nessun dato viene venduto o usato per pubblicità. Puoi rifiutare:
        il sito funziona identico.{' '}
        <Link
          href="/privacy"
          style={{ color: 'var(--accent)', textDecoration: 'underline', textUnderlineOffset: 2 }}
        >
          Dettagli
        </Link>
      </p>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => scegli('granted')}
          style={{
            padding: '9px 18px',
            fontFamily: 'var(--font-sans)',
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            background: 'var(--accent)',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: 2,
            cursor: 'pointer',
          }}
        >
          Accetto
        </button>
        <button
          type="button"
          onClick={() => scegli('denied')}
          style={{
            padding: '9px 18px',
            fontFamily: 'var(--font-sans)',
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            background: 'transparent',
            color: 'var(--muted)',
            border: '1px solid rgba(var(--ink-rgb),0.2)',
            borderRadius: 2,
            cursor: 'pointer',
          }}
        >
          Rifiuto
        </button>
      </div>
    </div>
  )
}
