# Attivare il tracciamento delle visite — Stopvolley

Stato al 17 dicembre 2026 (tag Clerici tolto: i link non ci sono più): il codice sul sito è **pronto e in produzione**, ma la
misurazione è **spenta**, perché `NEXT_PUBLIC_GTM_ID` contiene ancora il
segnaposto `GTM-XXXXXXX`. Finché resta così il sito non carica nulla di Google
e non raccoglie niente — comportamento voluto, non un guasto.

Questa guida copre i tre passaggi che restano: creare le proprietà su Google,
importare la configurazione già scritta, accendere l'ID.

---

## 1. Creare la proprietà GA4 (5 minuti)

1. [analytics.google.com](https://analytics.google.com) → **Amministrazione** → **Crea** → **Proprietà**
2. Nome: `Stopvolley` · Fuso: `(GMT+01:00) Roma` · Valuta: `EUR`
3. Categoria: *Arte e intrattenimento* · Dimensioni azienda: *piccola*
4. **Flusso di dati** → Web → URL del sito → nome flusso `Stopvolley Web`
5. Copiare il **Measurement ID**, formato `G-XXXXXXXXXX`

> **Quale URL.** `https://stopvolley.it` (collegato dal 16/12/2026). Il
> container si carica solo su `stopvolley.it` e `www.stopvolley.it`: il sito
> di prova Eurhosting e le copie locali non mandano dati (controllo su
> `location.hostname` in `src/app/layout.tsx`).

Nella stessa schermata del flusso, sotto **Impostazioni tag**:

- *Conservazione dei dati* → **14 mesi** (il massimo per la versione gratuita)
- *Segnali di Google* → **disattivati** (non servono: non facciamo remarketing,
  e attivarli allarga l'informativa privacy a dati pubblicitari)
- *Definisci eventi chiave* → segnare come chiave: `sign_up`, `video_start`
- *Misurazione avanzata* (ingranaggio nel flusso) → **Visualizzazioni di
  pagina → Impostazioni avanzate → disattivare «Cambi di pagina in base agli
  eventi della cronologia del browser»**: le navigazioni interne le manda già
  il sito (`page_view_spa`), lasciarla accesa conta due volte ogni pagina.
  Disattivare anche **Ricerca sul sito**: la ricerca giocatori la manda il
  sito come evento `search`.

## 2. Creare il container GTM e importare la configurazione (5 minuti)

1. [tagmanager.google.com](https://tagmanager.google.com) → **Crea account**
   - Account: `Stopvolley` · Paese: Italia
   - Container: `stopvolley.it` · Tipo: **Web**
2. Copiare il **Container ID**, formato `GTM-XXXXXXX`
3. **Amministrazione** → **Importa container**
   - File: `analytics/gtm-container-stopvolley.json` (in questo repo)
   - Area di lavoro: *Default Workspace*
   - Opzione: **Sovrascrivi** (il container è nuovo e vuoto: non c'è niente da unire)
4. Aprire **Variabili** → `CONST - GA4 Measurement ID` → sostituire
   `G-XXXXXXXXXX` con il Measurement ID del punto 1. **È l'unico valore da
   cambiare a mano**: tutti i tag lo leggono da lì.
5. **Anteprima** (Preview) → inserire l'URL del sito → verificare in Tag
   Assistant che sull'apertura della home parta `GA4 - Google tag`.
6. **Invia** → pubblica la versione.

### Cosa contiene il container importato

| Tag | Evento GA4 | Si attiva quando |
|---|---|---|
| GA4 - Google tag | `page_view` iniziale | ogni caricamento di pagina |
| GA4 - Page View SPA | `page_view` | navigazione interna senza ricaricare (App Router) |
| GA4 - Newsletter Signup | `sign_up` | iscrizione riuscita alla newsletter |
| GA4 - Video Play | `video_start` | avvio di un video YouTube su una scheda partita |
| GA4 - Match View | `view_item` | apertura di una scheda partita |
| GA4 - Player View | `view_item` | apertura di una scheda giocatore |
| GA4 - Search | `search` | ricerca giocatori (`/giocatori?q=`) |

Più 6 trigger su evento personalizzato e 13 variabili (12 dal dataLayer, 1
costante con il Measurement ID).

## 3. Accendere l'ID sul sito (2 minuti)

Sul server, in `/home/users/tennis/files/app/.env.local`:

```env
NEXT_PUBLIC_GTM_ID=GTM-XXXXXXX      # il Container ID vero
```

Poi ricostruire e riavviare — `NEXT_PUBLIC_*` viene incorporato in fase di
build, quindi **cambiare solo il file non basta**:

```bash
su - tennis
cd /home/users/tennis/files/app
npm run build
export PM2_HOME=/home/users/tennis/.cache/pm2
pm2 restart ace-chronicle
```

Verifica finale:

```bash
curl -s https://<dominio>/ | grep -o 'GTM-[A-Z0-9]*' | sort -u
```

Deve comparire il container reale. Se compare `GTM-XXXXXXX`, la build ha usato
ancora il vecchio valore.

---

## Come è fatto il tracciamento nel codice

| File | Ruolo |
|---|---|
| `src/app/layout.tsx` | consenso di default + snippet GTM, **caricati solo con un ID valido** |
| `src/lib/analytics.ts` | funzioni che scrivono nel `dataLayer` |
| `src/lib/consent.ts` | lettura/scrittura della scelta sui cookie |
| `src/components/Analytics.tsx` | page view delle navigazioni client-side |
| `src/components/CookieBanner.tsx` | banner di consenso |
| `src/components/ViewTrackers.tsx` | eventi di visualizzazione scheda partita/giocatore |
| `src/components/ResetConsent.tsx` | revoca del consenso nella pagina `/privacy` |

Tre scelte che vale la pena conoscere:

**Il page view delle navigazioni interne.** Con l'App Router il passaggio da
una partita all'altra non ricarica la pagina: il trigger *All Pages* di GTM non
scatta e GA4 conterebbe **una sola visualizzazione per sessione**. Il
componente `Analytics` osserva la rotta e spinge `page_view_spa`, saltando il
primo render per non contare due volte l'apertura iniziale.

**Consent Mode v2 prima di GTM.** Lo script di default (tutto negato) è
`beforeInteractive`, quindi finisce nell'HTML iniziale prima di `gtm.js`.
Invertire l'ordine significherebbe scrivere cookie prima della scelta
dell'utente. La scelta resta in `localStorage` (chiave `ac_consent`), non in un
cookie: senza consenso non scriviamo nulla di tracciante.

**Nessun caricamento senza ID valido.** Prima di questa revisione ogni pagina
chiedeva a Google `gtm.js?id=GTM-XXXXXXX`: una richiesta fallita per visita,
zero dati raccolti. Ora il container si carica solo se l'ID ha la forma giusta
e non è il segnaposto.

---

## Report da creare in GA4 dopo due settimane di dati

1. **Partite più lette** — Esplorazione libera, dimensione `item_name`, metrica
   *conteggio eventi* filtrata su `view_item` con `item_category` = torneo.
2. **Video: quante schede finiscono in play** — rapporto `video_start` /
   `view_item`. È la misura di quanto il video sia il vero motivo della visita.
3. **Provenienza social** — dimensione *sorgente/mezzo*, per capire se
   Instagram porta traffico o solo impression.
4. **Funnel newsletter** — sequenza `page_view` → `sign_up`.
5. **Ritorno a 7 giorni** — rapporto di fidelizzazione standard.

Prima di leggere i numeri, escludere il proprio traffico: **Amministrazione →
Filtri dati → traffico interno**, con la regola sul proprio IP.
