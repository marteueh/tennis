'use client'

import { useEffect, useState } from 'react'
import { pushEvent } from '@/lib/analytics'
import { SITE_URL } from '@/lib/site'

/**
 * Riga «Condividi» per schede partita e giocatore. Solo link semplici: nessun
 * pulsante ufficiale dei social, quindi nessuno script esterno e nessun cookie.
 * Sul telefono compare anche il menu di condivisione del sistema (WhatsApp,
 * Telegram, Messaggi…). L'indirizzo condiviso porta utm_source=condivisione
 * e utm_medium=<canale>, per contare in Analytics le visite che arrivano così.
 */
export function Condividi({
  percorso,
  testo,
  etichetta = 'Condividi',
  tipo,
}: {
  percorso: string // es. /partite/slug
  testo: string    // frase che accompagna il link
  etichetta?: string
  tipo: 'partita' | 'giocatore'
}) {
  const [nativo, setNativo] = useState(false)
  const [copiato, setCopiato] = useState(false)

  useEffect(() => {
    setNativo(typeof navigator !== 'undefined' && typeof navigator.share === 'function')
  }, [])

  const link = (canale: string) =>
    `${SITE_URL}${percorso}?utm_source=condivisione&utm_medium=${canale}&utm_campaign=${tipo}`

  const traccia = (canale: string) =>
    pushEvent('share', { method: canale, content_type: tipo, item_id: percorso })

  async function condividiNativo() {
    traccia('sistema')
    try {
      await navigator.share({ title: testo, text: testo, url: link('sistema') })
    } catch { /* annullato dall'utente */ }
  }

  async function copia() {
    traccia('copia')
    try {
      await navigator.clipboard.writeText(link('copia'))
      setCopiato(true)
      setTimeout(() => setCopiato(false), 2500)
    } catch { /* appunti non disponibili */ }
  }

  const canali = [
    { nome: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(`${testo} ${link('whatsapp')}`)}` },
    { nome: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link('facebook'))}` },
    { nome: 'X', href: `https://x.com/intent/post?text=${encodeURIComponent(testo)}&url=${encodeURIComponent(link('x'))}` },
    { nome: 'Email', href: `mailto:?subject=${encodeURIComponent(testo)}&body=${encodeURIComponent(`${testo}\n\n${link('email')}`)}` },
  ]

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '8px 16px',
        padding: '12px 0',
        borderTop: '1px solid rgba(var(--ink-rgb),0.08)',
        borderBottom: '1px solid rgba(var(--ink-rgb),0.08)',
        marginBottom: 32,
        fontFamily: 'var(--font-sans)',
      }}
    >
      <span
        style={{
          fontSize: 10,
          fontWeight: 500,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: 'var(--muted)',
        }}
      >
        {etichetta}
      </span>
      {nativo && (
        <button type="button" onClick={condividiNativo} style={{ ...VOCE, color: 'var(--accent)', fontWeight: 600 }}>
          Condividi…
        </button>
      )}
      {canali.map((c) => (
        <a
          key={c.nome}
          href={c.href}
          target={c.nome === 'Email' ? undefined : '_blank'}
          rel="noopener noreferrer nofollow"
          onClick={() => traccia(c.nome.toLowerCase())}
          style={VOCE}
        >
          {c.nome}
        </a>
      ))}
      <button type="button" onClick={copia} style={VOCE} aria-live="polite">
        {copiato ? 'Link copiato ✓' : 'Copia link'}
      </button>
    </div>
  )
}

const VOCE: React.CSSProperties = {
  fontSize: 13,
  color: 'var(--ink)',
  textDecoration: 'none',
  background: 'none',
  border: 'none',
  padding: 0,
  cursor: 'pointer',
  fontFamily: 'var(--font-sans)',
  borderBottom: '1px solid rgba(var(--ink-rgb),0.2)',
}
