import { NewsletterForm } from './NewsletterForm'

/**
 * Riquadro newsletter in fondo alle schede di partite e giocatori: è lì che
 * arriva chi viene da Google, ed è il momento giusto per chiedere l'iscrizione
 * (ha appena letto quello che cercava). Titolo diverso per tipo di pagina,
 * fonte distinta per sapere da dove arrivano gli iscritti.
 */
export function NewsletterBox({ titolo, fonte }: { titolo: string; fonte: string }) {
  return (
    <section
      aria-label="Newsletter"
      style={{
        maxWidth: 760,
        margin: '0 auto 48px',
        padding: '28px 28px 24px',
        background: '#EFE9DB',
        borderTop: '2px solid var(--accent)',
      }}
    >
      <p
        style={{
          fontFamily: 'var(--font-sans)',
          fontSize: 10,
          fontWeight: 500,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: 'var(--accent)',
          marginBottom: 10,
        }}
      >
        La newsletter di Stopvolley
      </p>
      <h2
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: 22,
          lineHeight: 1.3,
          color: 'var(--ink)',
          marginBottom: 8,
          textWrap: 'balance',
        }}
      >
        {titolo}
      </h2>
      <p style={{ fontFamily: 'var(--font-sans)', fontSize: 14, lineHeight: 1.65, color: 'var(--muted)', marginBottom: 18 }}>
        Ogni mese una partita scelta dall&apos;archivio, con statistiche e video, un primato che nessuno
        ricorda, gli anniversari del mese. Una sola email, senza pubblicità.
      </p>
      <NewsletterForm source={fonte} compact />
    </section>
  )
}
