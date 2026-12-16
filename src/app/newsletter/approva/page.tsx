import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { numeroDaToken } from '@/lib/newsletter/operazioni'
import { renderHtml } from '@/lib/newsletter/render'
import { MESI } from '@/lib/newsletter/contenuti'
import { azioneNumero } from '../azioni'
import { PULSANTE } from '../PaginaEsito'

/**
 * Pagina di approvazione di un numero, raggiunta dal link nell'email di
 * anteprima. Il token nel link è l'unica chiave: non serve il login.
 */
export const metadata: Metadata = { title: 'Approvazione newsletter', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

const MESSAGGI: Record<string, string> = {
  salvato: 'Testi salvati: l’anteprima qui sotto è aggiornata.',
  rigenerato: 'Contenuti automatici rigenerati dall’archivio.',
  prova: 'Email di prova inviata al tuo indirizzo.',
  'prova-ko': 'Email di prova non inviata: controlla la configurazione di Brevo.',
  approvato: 'Numero approvato: partirà nel giorno di uscita.',
  annullato: 'Approvazione annullata: il numero è tornato in bozza.',
}

const CAMPO: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid rgba(var(--ink-rgb),0.2)',
  borderRadius: 2,
  fontFamily: 'var(--font-serif)',
  fontSize: 15,
  lineHeight: 1.5,
  color: 'var(--ink)',
  background: '#FFFFFF',
}

const SECONDARIO: React.CSSProperties = {
  ...PULSANTE,
  background: 'transparent',
  color: 'var(--ink)',
  border: '1px solid rgba(var(--ink-rgb),0.25)',
}

const ETICHETTA: React.CSSProperties = {
  display: 'grid',
  gap: 6,
  fontFamily: 'var(--font-sans)',
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  color: 'var(--muted)',
}

export default async function Approva({ searchParams }: { searchParams: Promise<{ t?: string; msg?: string }> }) {
  const { t = '', msg } = await searchParams
  const n = t ? await numeroDaToken(t) : null
  if (!n) notFound()

  const [anno, mm] = n.month.split('-').map((x) => parseInt(x, 10))
  const uscita = n.send_on.split('-').reverse().join('/')
  const bozza = n.status === 'draft'
  const stato = {
    draft: `Bozza · uscita prevista martedì ${uscita}`,
    approved: `Approvato · parte martedì ${uscita} (o al prossimo passaggio giornaliero, se la data è passata)`,
    sent: 'Inviato',
  }[n.status]

  return (
    <div className="max-w-5xl mx-auto px-6 py-12">
      <p style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--muted)' }}>
        Newsletter · {MESI[mm - 1]} {anno}
      </p>
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 30, lineHeight: 1.2, color: 'var(--ink)', margin: '6px 0 8px' }}>
        {n.subject}
      </h1>
      <p style={{ fontFamily: 'var(--font-sans)', fontSize: 14, color: n.status === 'draft' ? 'var(--muted)' : 'var(--accent)' }}>{stato}</p>
      {msg && MESSAGGI[msg] && (
        <p style={{ marginTop: 14, padding: '10px 14px', background: 'rgba(var(--accent-rgb),0.08)', fontFamily: 'var(--font-sans)', fontSize: 14, color: 'var(--ink)' }}>
          {MESSAGGI[msg]}
        </p>
      )}

      <form action={azioneNumero} style={{ display: 'grid', gap: 18, marginTop: 28 }}>
        <input type="hidden" name="t" value={t} />
        <label style={ETICHETTA}>
          Editoriale (in apertura, facoltativo)
          <textarea name="editoriale" rows={5} defaultValue={n.editorial ?? ''} disabled={!bozza} style={CAMPO}
            placeholder="Due o tre righe tue: perché questo mese, cosa c'è di nuovo, un ricordo." />
        </label>
        {n.content.partita && (
          <label style={ETICHETTA}>
            Racconto della partita del mese (facoltativo)
            <textarea name="racconto" rows={6} defaultValue={n.match_story ?? ''} disabled={!bozza} style={CAMPO}
              placeholder={`Il contesto di ${n.content.partita.vincitore} – ${n.content.partita.sconfitto}: il generatore non inventa racconti.`} />
          </label>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {bozza && <button type="submit" name="azione" value="salva" style={SECONDARIO}>Salva e aggiorna l’anteprima</button>}
          {bozza && <button type="submit" name="azione" value="rigenera" style={SECONDARIO}>Rigenera i contenuti</button>}
          {n.status !== 'sent' && <button type="submit" name="azione" value="prova" style={SECONDARIO}>Inviami una prova</button>}
          {bozza && <button type="submit" name="azione" value="approva" style={PULSANTE}>Approva</button>}
          {n.status === 'approved' && <button type="submit" name="azione" value="annulla" style={SECONDARIO}>Annulla approvazione</button>}
        </div>
      </form>

      <h2 style={{ fontFamily: 'var(--font-sans)', fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--muted)', margin: '40px 0 12px' }}>
        Anteprima
      </h2>
      <iframe
        title="Anteprima della newsletter"
        srcDoc={renderHtml(n)}
        sandbox=""
        style={{ width: '100%', height: 2300, border: '1px solid rgba(var(--ink-rgb),0.12)', background: '#F3EEE3' }}
      />
    </div>
  )
}
