import type { Metadata } from 'next'
import { ResetConsent } from '@/components/ResetConsent'

export const metadata: Metadata = {
  alternates: { canonical: '/privacy' },
  title: 'Privacy e cookie',
  description:
    'Che cosa misura Stopvolley, con quali strumenti, per quanto tempo e come revocare il consenso.',
}

/** Titolare del trattamento: nome e recapito compaiono nella sezione «Chi tratta i dati». */
const TITOLARE = 'Mario Testa, curatore di Stopvolley'
const EMAIL_PRIVACY = 'redazione@stopvolley.it'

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
        Il titolare del trattamento è {TITOLARE}. Per qualsiasi richiesta sui tuoi
        dati scrivi a <a href={`mailto:${EMAIL_PRIVACY}`} style={{ color: 'var(--accent)' }}>{EMAIL_PRIVACY}</a>.
        Il sito è ospitato su server situati nell&apos;Unione Europea.
      </p>

      <h2 style={TITOLO}>Che cosa misuriamo</h2>
      <p style={TESTO}>
        Solo se acconsenti, usiamo Google Analytics 4, caricato tramite Google Tag
        Manager, per sapere quali pagine dell&apos;archivio vengono lette, da quali
        fonti arrivano i visitatori e quali contenuti (video, ricerche, iscrizioni
        alla newsletter) vengono aperti. Le informazioni raccolte sono aggregate:
        pagina visitata, provenienza, tipo di dispositivo, area geografica
        approssimata. La base giuridica è il tuo consenso, che puoi revocare in
        ogni momento. Google agisce come responsabile del trattamento; alcuni dati
        possono essere trasferiti negli Stati Uniti nell&apos;ambito del Data Privacy
        Framework UE-USA.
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
        ceduto né venduto a nessuno. La base giuridica è il tuo consenso.
        L&apos;iscrizione vale solo dopo che hai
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

      <h2 style={TITOLO}>Account e commenti</h2>
      <p style={TESTO}>
        Per commentare una partita scrivi il commento e lasci il tuo indirizzo
        email (e, se vuoi, il nome con cui firmare): ti mandiamo un link (spedito
        tramite Brevo) valido 24 ore che conferma l&apos;indirizzo, ti fa entrare nel
        sito e passa il commento alla redazione. I commenti mai confermati vengono
        cancellati dopo 7 giorni, insieme all&apos;indirizzo se non lo usi per altro.
        Conserviamo l&apos;indirizzo email, il nome scelto, la data di registrazione e
        i commenti che scrivi. I commenti sono pubblici e firmati con il nome che
        hai scelto, oppure «Utente»: il tuo indirizzo email non viene mai mostrato. Di ogni commento conserviamo anche un&apos;impronta
        cifrata dell&apos;indirizzo IP (non l&apos;IP in chiaro), usata solo per
        contrastare lo spam. La base giuridica è l&apos;erogazione del servizio che
        richiedi registrandoti.
      </p>
      <p style={TESTO}>
        Puoi eliminare il tuo account in ogni momento dalla pagina{' '}
        <a href="/account" style={{ color: 'var(--accent)' }}>Il mio account</a>:
        vengono cancellati l&apos;indirizzo email, le sessioni di accesso e tutti
        i tuoi commenti.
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
        funzionamento del sito, cioè quelli della sessione di accesso se ti
        registri, non richiedono consenso.
      </p>

      <h2 style={TITOLO}>Video e contenuti esterni</h2>
      <p style={TESTO}>
        Nelle pagine delle partite il video compare come immagine di anteprima,
        caricata dai server di YouTube (Google): per mostrarla il tuo browser
        comunica a Google il proprio indirizzo IP, ma non viene scritto alcun
        cookie. Il lettore vero e proprio si carica solo quando premi il pulsante
        di riproduzione, in modalità <code>youtube-nocookie</code>; da quel momento
        valgono le condizioni di Google per il servizio YouTube.
      </p>

      <h2 style={TITOLO}>Registri del server</h2>
      <p style={TESTO}>
        Come ogni sito, il server registra le richieste ricevute: indirizzo IP,
        pagina richiesta, data e ora, pagina di provenienza, browser e sistema
        operativo. Questi registri servono alla sicurezza e a risolvere i
        malfunzionamenti. Li usiamo anche per contare le visite: quante persone
        arrivano, da dove, quali pagine leggono, e per distinguerle dai programmi
        automatici.
      </p>
      <p style={TESTO}>
        Dopo circa una settimana le ultime cifre dell&apos;indirizzo IP vengono
        sostituite da uno zero; dopo circa cinque settimane i registri vengono
        cancellati. Tutto avviene in automatico. Il pannello di gestione del server
        ne ricava anche statistiche mensili, che comprendono gli indirizzi IP dei
        visitatori e restano sul server finché non le cancelliamo.
      </p>
      <p style={TESTO}>
        Non usiamo questi dati per risalire all&apos;identità di chi visita il sito,
        non li colleghiamo agli iscritti alla newsletter o agli account e non li
        usiamo per fare pubblicità. La base giuridica è il nostro legittimo
        interesse a tenere il sito sicuro e a capire se l&apos;archivio viene letto;
        puoi opporti scrivendo all&apos;indirizzo indicato in questa pagina.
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
        Puoi chiedere in ogni momento accesso, rettifica, cancellazione o
        portabilità dei dati che ti riguardano, opporti al trattamento e revocare
        il consenso, scrivendo a{' '}
        <a href={`mailto:${EMAIL_PRIVACY}`} style={{ color: 'var(--accent)' }}>{EMAIL_PRIVACY}</a>.
        Hai anche diritto di presentare reclamo al Garante per la protezione dei
        dati personali (<a href="https://www.garanteprivacy.it" style={{ color: 'var(--accent)' }}>garanteprivacy.it</a>).
        Per revocare il consenso alla misurazione basta il pulsante qui sotto.
      </p>

      <ResetConsent />

      <p style={{ ...TESTO, marginTop: 40, fontSize: 12, color: 'var(--muted)' }}>
        Ultimo aggiornamento: dicembre 2026.
      </p>
    </div>
  )
}
