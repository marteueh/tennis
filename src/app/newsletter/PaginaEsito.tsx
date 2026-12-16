import type { ReactNode } from 'react'

export const PULSANTE: React.CSSProperties = {
  marginTop: 8,
  padding: '11px 22px',
  background: 'var(--accent)',
  color: '#FFFFFF',
  border: 'none',
  borderRadius: 2,
  fontFamily: 'var(--font-sans)',
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  cursor: 'pointer',
}

/** Pagina breve per gli esiti dei link nelle email. */
export function PaginaEsito({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <div className="max-w-xl mx-auto px-6 py-20">
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 34, lineHeight: 1.15, color: 'var(--ink)', marginBottom: 18 }}>
        {titolo}
      </h1>
      <div style={{ fontFamily: 'var(--font-sans)', fontSize: 15, lineHeight: 1.6, color: 'var(--ink)', display: 'grid', gap: 14 }}>
        {children}
      </div>
    </div>
  )
}
