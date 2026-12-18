# Piano editoriale Instagram — Stopvolley

> **Aggiornamento 18 dicembre 2026 — vale sopra il resto del documento.**
> - **2 post a settimana**: martedì 19:30 «Il numero», domenica 11:00 «La
>   partita». «Fuori dal campo» e «Il ritratto» sospese.
> - **Calendario stagionale** dal 21/12/2026: dicembre-febbraio Australian
>   Open, marzo-maggio Roland Garros, giugno-metà agosto Wimbledon, metà
>   agosto-ottobre US Open; a novembre i numeri uno (martedì il ritratto,
>   domenica una sua partita). Il tema si decide dal lunedì di ogni settimana
>   (`temaDi` nel generatore).
> - **Foto** del protagonista sulle card quando la licenza è verificata, con
>   credito sulla card e in didascalia.
> - **Interazione**: domanda in chiusura di ogni didascalia, storia con
>   sondaggio o quiz e adesivo link, versione Facebook con link cliccabile.
> - Istruzioni per aprire gli account: `APERTURA-ACCOUNT.md`.

Versione 1, 15 agosto 2026. Sostituisce la sezione 8 del brief per la parte
Instagram: il brief era stato scritto prima che l'archivio esistesse, questo
piano parte da quello che l'archivio contiene davvero.

---

## 1. Che cosa è questo profilo

Un archivio che pubblica, non un account di nostalgia sportiva. La differenza
si vede nel singolo post: qui ogni contenuto è **verificabile** — il punteggio
viene dal dataset Sackmann, l'anno dal tabellone, il video dal canale che lo
ospita. Niente "ricordate quando…", niente classifiche di opinione.

**A chi parla.** Chi il tennis di quegli anni l'ha visto (oggi 40–60 anni) e chi
non l'ha visto ma legge di sport come si legge di cultura. Il secondo gruppo è
più piccolo ma è quello che poi va sul sito e si iscrive alla newsletter.

**Che cosa non fa.** Non commenta il tennis di oggi, non fa classifiche
"i 10 migliori di sempre", non usa il superlativo. Il tono è quello del sito:
preciso, asciutto, mai sensazionalistico.

---

## 2. Apertura dell'account

| Voce | Valore |
|---|---|
| Handle | `@stopvolley.it` (`@stopvolley` è occupato; stesso nome per la Pagina Facebook) |
| Nome visualizzato | `Stopvolley — archivio del tennis 1980-2002` |
| Categoria | *Sito web di sport* o *Editore* (non *Personaggio pubblico*) |
| Tipo profilo | **Account aziendale** — serve per le statistiche e per la pianificazione da Meta Business Suite |
| Foto profilo | il monogramma su fondo inchiostro `#1C1A17`, generabile da `/api/social?t=cover&f=1x1&h=SV&s=` |

**Bio** (150 caratteri, verificata):

```
Grandi Slam 1980-2002: statistiche, video, la storia intorno.
Un archivio, non un amarcord.
↓ le partite
```

**Link in bio**, sempre con parametri di provenienza, altrimenti in GA4 il
traffico di Instagram si confonde con il diretto:

```
https://stopvolley.it/?utm_source=instagram&utm_medium=bio&utm_campaign=profilo
```

Quando un post punta a una scheda specifica, il link in bio va cambiato quel
giorno e il post lo dice ("link in bio"). I permalink sono già scritti nel
calendario generato.

> **Prerequisito vero.** Oggi il sito risponde solo su
> `tennis.customerserver083004.eurhosting.net`. Un profilo che manda a un
> sottodominio di hosting perde credibilità e conversioni. `stopvolley.it`
> risulta **libero** (verifica RDAP del 15/08/2026): registrarlo e collegarlo è
> il primo passo, prima dell'apertura del profilo.

---

## 3. Le quattro rubriche

Le rubriche non nascono da un'idea editoriale astratta ma da quanto materiale
l'archivio può realmente sostenere ogni settimana.

### Lunedì 19:30 — «Il numero» (1:1)

Una statistica estrema, con la partita che la contiene. Cinque famiglie a
rotazione, così cinque lunedì di fila non parlano tutti di ace:

1. ace del vincitore (massimo d'archivio: 42)
2. durata (massimo: 5h31)
3. palle break annullate (massimo: 24 su 31)
4. ribaltamenti di classifica (il n.413 del mondo che batte il n.2, nel 1986)
5. **ace di chi ha perso** (massimo: 49) — la variante che funziona meglio:
   contraddice l'idea che il servizio decida le partite

**Vincolo da conoscere**: le statistiche di servizio esistono nel dataset solo
dal **1991**. Dal 1980 al 1990 abbiamo punteggi, durate e turni, non gli ace.
Ogni card lo dichiara: "il massimo dell'archivio", non "il record".

### Mercoledì 19:30 — «La partita» (4:5)

Una delle **91 partite in evidenza con video** (90 finali e una semifinale).
La card mostra vincitore,
sconfitto, punteggio, superficie e durata; la didascalia rimanda alla scheda
del sito, dove ci sono le statistiche e il video.

È il post che porta traffico: è l'unico con un link a una pagina profonda.

### Venerdì 18:30 — «Fuori dal campo» (1:1)

Il tennis come fatto culturale: libri (*Open* di Agassi, *You Cannot Be
Serious* di McEnroe, *500 anni di tennis* di Clerici), i due saggi di David
Foster Wallace, *Borg McEnroe* e il film di Faraut su McEnroe al Roland Garros,
i momenti che hanno passato il confine dello sport (il tie-break di Wimbledon
1980, Becker a diciassette anni, il caso Korda, l'ultima partita di Sampras),
gli spot d'epoca (Canon "Image is Everything", Reebok con Chang, Bic con
McEnroe).

È la rubrica che distingue il profilo da qualunque account di clip di tennis.

### Domenica 11:00 — «Il ritratto» (4:5)

Un giocatore, i suoi numeri negli Slam del periodo (vittorie–sconfitte, finali
vinte, best ranking), rimando alla scheda. Solo giocatori che sul sito hanno
già biografia e foto: **238**.

### Perché non c'è il «Throwback della domenica»

Il brief prevedeva "questa settimana nel tennis, [anno]". **Non è realizzabile
con i dati attuali**: nel database le partite non hanno una data propria, hanno
la data dell'edizione del torneo — 91 date distinte per 11.269 partite. Tutto
l'archivio si concentra in **11 settimane dell'anno**; nelle altre 41 la rubrica
sarebbe vuota. Ripristinabile solo importando le date reali dei tabelloni.

### Perché non c'è «Il dato e la parola»

Prevedeva statistica + citazione di Clerici. Nel database ci sono 93 link ad
articoli, ma **zero estratti**: `clerici_excerpt_it` è vuoto su tutte le
partite, e i 93 link sono ricerche generiche, non articoli verificati. La
rubrica è sospesa: la richiesta di autorizzazione all'editore non ha avuto
risposta, e senza autorizzazione non si pubblicano estratti.

---

## 4. Quanto dura il materiale

| Rubrica | Contenuti disponibili | Settimane coperte |
|---|---|---|
| Il numero | 60 statistiche estreme già estratte (ampliabili a centinaia) | 60+ |
| La partita | 91 partite in evidenza con video | 91 |
| Fuori dal campo | 29 voci redazionali + 8 spot d'epoca datati | **37** |
| Il ritratto | 238 giocatori con scheda completa | 238 |

Resta **«Fuori dal campo» la rubrica più corta: otto mesi**, ed è quella da
alimentare per prima. L'archivio culturale è stato ripulito il 15 agosto 2026:
delle 146 voci iniziali ne sono state eliminate 62 perché fuori dal periodo del
sito o non pertinenti — spot di Federer, Nadal e Roddick, sneaker del 2014,
promo di accademie e fondazioni, articoli di cronaca, e voci finite lì per
omonimia della parola "spot", compreso un annuncio immobiliare in Ecuador. Al
loro posto sono state scritte 16 voci nuove, tutte dentro l'arco 1980–2002
(vedi `database/migrate_cultura_periodo.mjs`). Il pool pubblicabile è passato da
21 a 37 voci.

---

## 5. Come si lavora, ogni settimana

```
1. generare la coda        node database/genera_calendario_social.mjs --settimane 8
2. esportare le immagini   node database/genera_card_social.mjs
3. rifinire le didascalie  social/calendario.md  →  le voci marcate "Da rifinire"
4. programmare             Meta Business Suite, i 4 post della settimana
5. leggere i dati          GA4: traffico da instagram / bio, video avviati
```

Il passo 3 è l'unico che richiede una persona, e solo su due tipi di post: le
partite (una riga di contesto narrativo, che il generatore non inventa) e gli
spot d'epoca (didascalia da riscrivere in italiano). Tutto il resto esce già
pubblicabile.

Le card escono nell'identità visiva del sito — carta `#F3EEE3`, terracotta
`#B54A2C`, Bebas per i numeri, Source Serif per i testi — perché sono generate
dallo stesso motore che fa le immagini di anteprima del sito (`/api/social`,
gemello di `/api/og`). Profilo e sito restano la stessa cosa, non due lavori
paralleli.

> Nota sulla palette: il brief indicava viola `#534AB7` e carta `#F5F2EB`, con
> DM Serif/DM Sans. Il sito ha poi adottato terracotta `#B54A2C`, carta
> `#F3EEE3`, Source Serif 4 + Plus Jakarta Sans + Bebas Neue. Le card seguono
> il **sito**, che è la versione vera.

---

## 6. Voce editoriale

**Strutture che funzionano**

- `Nel 1995, [fatto].` — incipit dichiarativo
- `[Numero]. Non [cosa ovvia]. [Cosa vera].`
- `La statistica che nessuno ricorda:`
- `Il punteggio dice X. I numeri dicono un'altra partita.`

**Da non usare**

- "Incredibile", "leggendario", "epico", "pazzesco"
- "Non crederete mai a…", "Chi ricorda?"
- Emoji nel corpo del testo (ammesse solo, se proprio, in chiusura di stories)
- Punti esclamativi: uno per mese è già tanto

**Regola dura**: se un'affermazione non è ricavabile da un campo del database o
da una fonte citata, non si scrive. Il generatore rispetta questa regola e per
questo lascia dei buchi dichiarati invece di riempirli.

---

## 7. Primo mese, oltre al calendario

- **Post di apertura** (fuori rotazione, il giorno 1): card `cover` con la
  frase del footer del sito — "Ogni partita di quei ventitré anni ha una storia
  che i numeri non raccontano da soli" — e in didascalia che cos'è l'archivio,
  quante partite contiene, da dove vengono i dati. Fissato in alto.
- **Stories**: 2 a settimana, riuso dei post con sondaggio ("chi vinse questa
  finale?"). Costo zero, servono a tenere il profilo attivo tra un post e
  l'altro.
- **Griglia iniziale**: pubblicare i primi 6 post *prima* di cercare
  visibilità. Un profilo con 2 post non trattiene chi arriva.
- **Hashtag**: 6–8 per post, quelli generati. Da evitare i tag da milioni di
  post (#tennis secco) dove un profilo nuovo non appare mai.
- **Dove cercare le prime persone**: gruppi e account di tennis d'epoca,
  canali YouTube che ripubblicano quelle partite, community di collezionisti.
  Commentare da account nuovo con contenuto vero, non con link.

---

## 8. Che cosa misurare, e dove

Instagram non dice quasi nulla di utile da solo. La misura vera sta in GA4,
attivabile con `analytics/SETUP-GA4-GTM.md`.

| Domanda | Dove si legge |
|---|---|
| Instagram porta persone sul sito? | GA4 → acquisizione, sorgente `instagram` |
| Quali post portano davvero traffico? | UTM `utm_campaign` diverso per settimana |
| Chi arriva da Instagram guarda i video? | evento `video_start` segmentato per sorgente |
| Chi arriva da Instagram si iscrive? | evento `sign_up` segmentato per sorgente |
| Quali partite interessano di più? | evento `view_item`, dimensione `item_name` |

Soglia di realismo per i primi tre mesi: un profilo nuovo, senza budget, in una
nicchia storica, fa qualche centinaio di follower. Il numero che conta non è
quello: è **quante persone da Instagram aprono una scheda partita e avviano il
video**. Se quella percentuale è alta, il profilo funziona anche con pochi
follower.

---

## 9. Diritti: che cosa si può pubblicare

| Materiale | Su Instagram | Nota |
|---|---|---|
| Statistiche Sackmann | Sì | attribuzione "Dati: Jeff Sackmann / Tennis Abstract" nel primo post fisso |
| Card generate dal sito | Sì | contenuto nostro |
| Fotogrammi da video YouTube | **No** | l'embed sul sito è lecito, il frame estratto e ripubblicato no |
| Clip video degli Slam | **No** | anche dai canali ufficiali: l'embed è concesso, il ricaricamento no |
| Foto giocatori del sito | **Da verificare caso per caso** | vengono da Wikipedia/LOC con licenze diverse; `photo_credit` è in database e va letto prima |
| Citazioni di Clerici | **No** | nessuna autorizzazione dell'editore: niente estratti |

Il piano è costruito per non aver bisogno di nessuno dei materiali in dubbio:
le card sono tutte tipografiche.
