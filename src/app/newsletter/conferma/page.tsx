import type { Metadata } from 'next'
import Link from 'next/link'
import { azioneConferma } from '../azioni'
import { PaginaEsito, PULSANTE } from '../PaginaEsito'

export const metadata: Metadata = { title: 'Conferma iscrizione', robots: { index: false, follow: false } }

export default async function Conferma({ searchParams }: { searchParams: Promise<{ t?: string; esito?: string }> }) {
  const { t = '', esito } = await searchParams
  if (esito === 'ok') {
    return (
      <PaginaEsito titolo="Iscrizione confermata">
        <p>Il primo numero arriva il primo martedì del mese. Ogni email contiene il link per disiscriverti.</p>
        <p><Link href="/partite" style={{ color: 'var(--accent)' }}>Intanto, l’archivio delle partite →</Link></p>
      </PaginaEsito>
    )
  }
  if (esito === 'ko' || !t) {
    return (
      <PaginaEsito titolo="Link non valido">
        <p>Il link è scaduto o è già stato usato. Puoi ripetere l’iscrizione dalla <Link href="/newsletter" style={{ color: 'var(--accent)' }}>pagina della newsletter</Link>.</p>
      </PaginaEsito>
    )
  }
  return (
    <PaginaEsito titolo="Conferma l’iscrizione">
      <p>Un ultimo passaggio per ricevere la newsletter mensile di Stopvolley.</p>
      <form action={azioneConferma}>
        <input type="hidden" name="t" value={t} />
        <button type="submit" style={PULSANTE}>Confermo l’iscrizione</button>
      </form>
    </PaginaEsito>
  )
}
