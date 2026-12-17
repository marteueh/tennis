import type { Metadata } from 'next'
import { ResetConsent } from '@/components/ResetConsent'

export const metadata: Metadata = {
  alternates: { canonical: '/privacy' },
  title: 'Privacy e cookie',
  description:
    'Che cosa misura Stopvolley, con quali strumenti, per quanto tempo e come revocare il consenso.',
}

const TITOLO: React.CSSProperties = {
  fontFamily: 'var(--font-serif)',
  fontSize: 20,
  fontWeight: 600,
  color: 'var(--ink)',
  marginTop: 40,
  marginBottom: 12,
}

const TESTO: React.CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: 15,
  lineHeight: 1.8,
  color: 'var(--ink)',
  marginBottom: 14,
}

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-16">
      <p
        style={{
          fontFamily: 'var(--font-sans)',
          fontSize: 10,
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          color: 'var(--accent)',
          marginBottom: 12,
        }}
      >
        Informativa
      </p>

      <h1
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: 40,
          lineHeight: 1.1,
          color: 'var(--ink)',
          marginBottom: 20,
        }}
      >
        Privacy e cookie
      </h1>

      <p style={{ ...TESTO, fontStyle: 'italic', color: 'var(--muted)' }}>
        Stopvolley è un archivio culturale non commerciale. Non vende dati, non
        fa pubblicità, non profila i visitatori a fini di marketing.
      </p>

      <h2 style={TITOLO}>Chi tratta i dati</h2>
      <p style={TESTO}>
        Il titolare del trattamento è il curatore di Stopvolley, contattabile
        all&apos;indirizzo indicato nella pagina newsletter. Il sito è ospitato su
        server situati nell&apos;Unione Europea.
      </p>

      <h2 style={TITOLO}>Che cosa misuriamo</h2>
      <p style={TESTO}>
        Usiamo Google Analytics 4, caricato tramite Google Tag Manager, per sapere
        quali pagine dell&apos;archivio vengono lette, da quali fonti arrivano i
        visitatori e quali contenuti (video, articoli, iscrizioni alla newsletter)
        vengono aperti. Le informazioni raccolte sono aggregate: pagina visitata,
        provenienza, tipo di dispositivo, area geografica approssimata, indirizzo
        IP troncato.
      </p>
      <p style={TESTO}>
        Non raccogliamo nome, email o altri dati identificativi tramite le
        statistiche.
      </p>

      <h2 style={TITOLO}>Newsletter</h2>
      <p style={TESTO}>
        Se ti iscrivi alla newsletter mensile conserviamo il tuo indirizzo email,
        la data e il testo del consenso che hai dato e lo stato dell&apos;iscrizione.
        L&apos;elenco degli iscritti resta nel database di Stopvolley e non viene
        ceduto né venduto a nessuno. L&apos;iscrizione vale solo dopo che hai
        confermato dal link che ti mandiamo per email; le richieste mai confermate
        vengono cancellate dopo 30 giorni.
      </p>
      <p style={TESTO}>
        Per spedire le email usiamo Brevo, società francese, che agisce
        come responsabile del trattamento e conserva i dati su server
        nell&apos;Unione Europea: riceve il tuo indirizzo solo per recapitare ogni
        singola email. Alcuni fornitori tecnici di Brevo hanno sede fuori
        dall&apos;Unione Europea; i trasferimenti sono coperti dalle clausole
        contrattuali standard previste dal GDPR.
      </p>
      <p style={TESTO}>
        Puoi disiscriverti in ogni momento dal link in fondo a ogni email. Dopo la
        disiscrizione l&apos;indirizzo resta registrato solo come «disiscritto», per
        non scriverti di nuovo per errore; se vuoi che venga cancellato del tutto,
        scrivici.
      </p>

      <h2 style={TITOLO}>Cookie e consenso</h2>
      <p style={TESTO}>
        Finché non esprimi una scelta, Google Analytics lavora in{' '}
        <em>consent mode</em> negato: nessun cookie di misurazione viene scritto sul
        tuo dispositivo. Se accetti, viene scritto il cookie tecnico di Analytics
        (<code>_ga</code>, durata 2 anni) che permette di distinguere una visita
        nuova da una di ritorno.
      </p>
      <p style={TESTO}>
        La tua scelta viene memorizzata nel browser (chiave <code>ac_consent</code>{' '}
        in localStorage) e non viene trasmessa a nessuno. I cookie necessari al
        funzionamento del sito — sessione di accesso, se ti registri — non
        richiedono consenso.
      </p>

      <h2 style={TITOLO}>Video e contenuti esterni</h2>
      <p style={TESTO}>
        I video sono incorporati da YouTube in modalità <code>youtube-nocookie</code>:
        YouTube non scrive cookie di profilazione finché non avvii la riproduzione.
        Avviando un video accetti le condizioni di Google per quel servizio.
      </p>

      <h2 style={TITOLO}>Per quanto tempo</h2>
      <p style={TESTO}>
        I dati statistici sono conservati in forma aggregata per il periodo massimo
        previsto dalla configurazione di Google Analytics (14 mesi per i dati a
        livello di utente ed evento). I report aggregati restano disponibili oltre
        tale periodo senza riferimenti ai singoli visitatori.
      </p>

      <h2 style={TITOLO}>I tuoi diritti</h2>
      <p style={TESTO}>
        Puoi chiedere in ogni momento accesso, rettifica o cancellazione dei dati
        che ti riguardano, e revocare il consenso alla misurazione. Per la revoca è
        sufficiente il pulsante qui sotto.
      </p>

      <ResetConsent />

      <p style={{ ...TESTO, marginTop: 40, fontSize: 12, color: 'var(--muted)' }}>
        Ultimo aggiornamento: agosto 2026. Questa pagina descrive in modo puntuale
        gli strumenti effettivamente installati sul sito; per un&apos;informativa
        con valore legale completo va integrata con i dati identificativi del
        titolare.
      </p>
    </div>
  )
}
