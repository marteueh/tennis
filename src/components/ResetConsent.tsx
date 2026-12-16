'use client'

import { useEffect, useState } from 'react'
import { CONSENT_KEY, readConsent, writeConsent, type ConsentChoice } from '@/lib/consent'

/**
 * Comando di revoca del consenso, montato nella pagina privacy.
 * Mostra lo stato attuale e permette di cambiarlo senza svuotare il browser.
 */
export function ResetConsent() {
  const [stato, setStato] = useState<ConsentChoice | null>(null)
  const [montato, setMontato] = useState(false)

  useEffect(() => {
    setStato(readConsent())
    setMontato(true)
  }, [])

  function revoca() {
    writeConsent('denied')
    setStato('denied')
  }

  function concedi() {
    writeConsent('granted')
    setStato('granted')
  }

  function azzera() {
    try {
      window.localStorage.removeItem(CONSENT_KEY)
    } catch {
      /* niente da fare: lo stato resta quello corrente */
    }
    setStato(null)
    window.gtag?.('consent', 'update', { analytics_storage: 'denied' })
  }

  if (!montato) return null

  const etichetta =
    stato === 'granted' ? 'consenso attivo' : stato === 'denied' ? 'misurazione rifiutata' : 'nessuna scelta espressa'

  return (
    <div
      style={{
        marginTop: 20,
        padding: '16px 18px',
        background: 'rgba(var(--accent-rgb),0.05)',
        border: '1px solid rgba(var(--accent-rgb),0.18)',
        borderRadius: 2,
      }}
    >
      <p
        style={{
          fontFamily: 'var(--font-sans)',
          fontSize: 12,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: 'var(--muted)',
          marginBottom: 12,
        }}
      >
        Stato attuale: {etichetta}
      </p>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {stato !== 'granted' && (
          <button type="button" onClick={concedi} style={BOTTONE_PIENO}>
            Acconsento alla misurazione
          </button>
        )}
        {stato !== 'denied' && (
          <button type="button" onClick={revoca} style={BOTTONE_VUOTO}>
            Revoca il consenso
          </button>
        )}
        {stato !== null && (
          <button type="button" onClick={azzera} style={BOTTONE_VUOTO}>
            Rimostra il banner
          </button>
        )}
      </div>
    </div>
  )
}

const BOTTONE_PIENO: React.CSSProperties = {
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
}

const BOTTONE_VUOTO: React.CSSProperties = {
  ...BOTTONE_PIENO,
  background: 'transparent',
  color: 'var(--muted)',
  border: '1px solid rgba(var(--ink-rgb),0.2)',
}
