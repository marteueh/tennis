import type { Metadata } from 'next'
import Link from 'next/link'
import { azioneDisiscrivi } from '../azioni'
import { PaginaEsito, PULSANTE } from '../PaginaEsito'

export const metadata: Metadata = { title: 'Disiscrizione', robots: { index: false, follow: false } }

export default async function Disiscriviti({ searchParams }: { searchParams: Promise<{ t?: string; esito?: string }> }) {
  const { t = '', esito } = await searchParams
  if (esito === 'ok') {
    return (
      <PaginaEsito titolo="Disiscrizione fatta">
        <p>Non riceverai più la newsletter. L’indirizzo resta registrato solo come «disiscritto», per non scriverti di nuovo per errore.</p>
        <p><Link href="/" style={{ color: 'var(--accent)' }}>Torna al sito</Link></p>
      </PaginaEsito>
    )
  }
  if (esito === 'ko' || !t) {
    return (
      <PaginaEsito titolo="Link non valido">
        <p>Non abbiamo trovato l’iscrizione legata a questo link. Se continui a ricevere la newsletter, rispondi a una delle email e ti togliamo a mano.</p>
      </PaginaEsito>
    )
  }
  return (
    <PaginaEsito titolo="Vuoi disiscriverti?">
      <p>Non riceverai più la newsletter mensile di Stopvolley.</p>
      <form action={azioneDisiscrivi}>
        <input type="hidden" name="t" value={t} />
        <button type="submit" style={PULSANTE}>Sì, disiscrivimi</button>
      </form>
    </PaginaEsito>
  )
}
