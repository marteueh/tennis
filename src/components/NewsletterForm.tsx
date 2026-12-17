'use client'

import { useState } from 'react'
import { trackNewsletterSignup } from '@/lib/analytics'

/**
 * Modulo d'iscrizione alla newsletter mensile.
 * Invia a /api/newsletter/iscrizione, che registra la richiesta sul nostro
 * database e manda l'email di conferma (doppia conferma). La casella del
 * consenso è obbligatoria e parte vuota, come chiede la policy di Brevo.
 */

interface NewsletterFormProps {
  source?: string
  compact?: boolean
  /** 'scuro' quando il modulo sta su fondo scuro (banner della home) */
  tema?: 'chiaro' | 'scuro'
}

export function NewsletterForm({ source = 'homepage', compact = false, tema = 'chiaro' }: NewsletterFormProps) {
  // testo del consenso leggibile su entrambi i fondi
  const coloreConsenso = tema === 'scuro' ? 'rgba(255,255,255,0.75)' : 'var(--muted)'
  const coloreLink = tema === 'scuro' ? '#FFFFFF' : 'var(--ink)'
  const [email, setEmail]     = useState('')
  const [status, setStatus]   = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [consenso, setConsenso] = useState(false)
  const [errore, setErrore]   = useState('')
  const [trappola, setTrappola] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email || !consenso) return
    setStatus('loading')
    try {
      const res = await fetch('/api/newsletter/iscrizione', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, consenso, fonte: source, sito: trappola }),
      })
      const dati = await res.json().catch(() => ({}))
      if (res.ok && dati.ok) {
        setStatus('success')
        trackNewsletterSignup(source)
      } else {
        setErrore(dati.errore ?? '')
        setStatus('error')
      }
    } catch {
      setStatus('error')
    }
  }

  if (status === 'success') {
    return (
      <div
        style={{
          padding: compact ? '12px 16px' : '20px 24px',
          background: 'rgba(var(--accent-rgb),0.08)',
          border: '1px solid rgba(var(--accent-rgb),0.2)',
          borderRadius: 2,
          textAlign: 'center',
        }}
      >
        <p
          style={{
            fontFamily: "var(--font-serif)",
            fontStyle: 'italic',
            fontSize: compact ? 14 : 16,
            color: 'var(--accent)',
          }}
        >
          Quasi fatto: ti abbiamo scritto. Apri l’email e conferma l’iscrizione.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', position: 'relative' }}>
      <input
        type="email"
        value={email}
        onChange={e => setEmail(e.target.value)}
        placeholder="La tua email"
        required
        style={{
          flex: 1,
          minWidth: 200,
          padding: compact ? '8px 12px' : '10px 14px',
          fontFamily: "var(--font-sans)",
          fontSize: 13,
          color: 'var(--ink)',
          background: '#FFFFFF',
          border: '1px solid rgba(var(--ink-rgb),0.15)',
          borderRadius: 2,
          outline: 'none',
        }}
      />
      <button
        type="submit"
        disabled={status === 'loading'}
        style={{
          padding: compact ? '8px 16px' : '10px 20px',
          fontFamily: "var(--font-sans)",
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          background: 'var(--accent)',
          color: '#ffffff',
          border: 'none',
          borderRadius: 2,
          cursor: status === 'loading' ? 'wait' : 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        {status === 'loading' ? 'Invio…' : 'Iscriviti'}
      </button>
      {/* campo trappola: invisibile alle persone, i robot lo compilano */}
      <input
        type="text"
        name="sito"
        value={trappola}
        onChange={e => setTrappola(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }}
      />
      <label
        style={{
          width: '100%',
          display: 'flex',
          gap: 8,
          alignItems: 'flex-start',
          fontFamily: "var(--font-sans)",
          fontSize: 12,
          lineHeight: 1.5,
          color: coloreConsenso,
          textAlign: 'left',
          cursor: 'pointer',
        }}
      >
        <input
          type="checkbox"
          checked={consenso}
          onChange={e => setConsenso(e.target.checked)}
          required
          style={{ marginTop: 3, accentColor: 'var(--accent)' }}
        />
        <span>
          Acconsento a ricevere la newsletter mensile di Stopvolley. Posso disiscrivermi in ogni momento.{' '}
          <a href="/privacy" style={{ color: coloreLink, textDecoration: 'underline' }}>Informativa privacy</a>
        </span>
      </label>
      {status === 'error' && (
        <p
          style={{
            width: '100%',
            fontFamily: "var(--font-sans)",
            fontSize: 12,
            color: '#D84F2E',
            marginTop: 4,
          }}
        >
          {errore || 'Si è verificato un errore. Riprova più tardi.'}
        </p>
      )}
    </form>
  )
}
