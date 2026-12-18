# Apertura account social — Stopvolley

Versione 18/12/2026 (aggiornata con la pubblicazione automatica). Piano: 2 post a settimana su Instagram e sulla
Pagina Facebook. Partenza **lunedì 21 dicembre 2026**, calendario stagionale:
dicembre-febbraio Australian Open, marzo-maggio Roland Garros, giugno-metà
agosto Wimbledon, metà agosto-ottobre US Open, novembre i numeri uno.

## 1. Pagina Facebook (dal computer, 5 minuti)

Una Pagina si crea sempre da un profilo Facebook personale, che ne diventa
amministratore: usa il tuo. Il tuo nome non compare sulla Pagina, i post
escono firmati «Stopvolley».

1. facebook.com/pages/create → nome `Stopvolley`, categoria *Sito web di
   sport*, stessa foto profilo, sito `https://stopvolley.it`.
2. Nome utente della Pagina: **`stopvolley.it`**, lo stesso di Instagram
   (Impostazioni → Nome utente). Se fosse occupato, `stopvolleyit`, e lo
   stesso va usato anche su Instagram: i due account devono chiamarsi uguale.

## 2. Instagram (dal telefono, 10 minuti)

1. Esci dal tuo profilo personale e scegli **Aggiungi account → Crea nuovo
   account**. Usa come email `redazione@stopvolley.it` (non la Gmail
   personale): l'account resta legato al progetto. Se il codice di verifica
   non arriva (la posta di redazione@ dipende ancora dal ticket Eurhosting),
   usa la Gmail e cambia l'email dopo, da Impostazioni → Centro gestione
   account → Dati personali.
2. Nome utente: **`stopvolley.it`** (`stopvolley` risulta occupato).
3. Nome: `Stopvolley`, identico a quello della Pagina. Il «di cosa si
   tratta» lo dicono la bio e la categoria.
4. Foto profilo: `social/profilo-instagram.png` (monogramma SV).
5. Impostazioni → **Tipo di account e strumenti → Passa a un account per
   professionisti → Azienda**, categoria *Sito web di sport* (oppure
   *Editore*). **Indispensabile**: senza account Azienda la pubblicazione
   automatica non funziona.
6. Bio (copia così):

   ```
   Grandi Slam 1980-2002: statistiche, video, la storia intorno.
   Un archivio, non un amarcord.
   ↓ le partite
   ```

7. Link nella bio (Modifica profilo → Link → Aggiungi link esterno):

   ```
   https://stopvolley.it/?utm_source=instagram&utm_medium=bio&utm_campaign=profilo
   ```

   Titolo del link: `stopvolley.it — l'archivio`.

   Instagram ne accetta fino a 5: la domenica aggiungi in cima il link della
   partita del giorno (lo trovi nella didascalia del calendario) con
   `?utm_source=instagram&utm_medium=bio&utm_campaign=partita`. Titolo: `La partita di oggi ▶`;
   il lunedì si toglie.

8. **Collega Instagram alla Pagina** (indispensabile per la pubblicazione
   automatica): dal computer, come Pagina Stopvolley, Impostazioni →
   **Account collegati** → Instagram → Collega l'account; oppure da
   business.facebook.com → Impostazioni → Account → Account Instagram →
   Collega. Per controllare: in Meta Business Suite, in alto, devono comparire
   insieme la Pagina e @stopvolley.it.

Fatto questo, si passa a `PUBBLICAZIONE-AUTOMATICA.md` (passi 3-5: app su
Meta for Developers e token).

## 3. Programmazione

**Dal 27/12 i post del calendario escono da soli** (vedi
`PUBBLICAZIONE-AUTOMATICA.md`), a parte le Storie. Il Planner serve solo per
martedì 22/12, se la pubblicazione automatica non è ancora accesa, o per
pubblicare a mano un post che il server non è riuscito a far uscire (arriva
una mail).

Per programmare a mano: business.facebook.com → **Planner** → Crea post: seleziona sia Instagram sia
Facebook, carica la card da `social/cards/`, poi **Personalizza il post per
piattaforma**: su Instagram la didascalia normale, su Facebook quella marcata
«Facebook» in `social/calendario.md` (lì il link è cliccabile). Imposta data e
ora indicate.

Le storie non si programmano dal Planner con l'adesivo link: si pubblicano dal
telefono il giorno del post, seguendo la riga «Storia» del calendario
(sondaggio o quiz, poi la card con l'adesivo link).

Orari: martedì 19:30 «Il numero», domenica 11:00 «La partita».

## 4. Il giorno dell'apertura (lunedì 21 dicembre)

Prima pubblica i cinque post extra di `apertura-extra.md`, nell'ordine,
a qualche minuto l'uno dall'altro. Per ultimo il post di apertura (card
`cards/2026-12-21-apertura.png`, didascalia sotto), da **fissare in alto**
(… → Fissa sul profilo). Così il profilo parte con due righe piene. Il giorno
dopo parte il calendario.

Didascalia del post di apertura:

```
Stopvolley è un archivio del tennis dal 1980 al 2002.

11.269 partite dei quattro Slam, con punteggi e turni. Per quelle dal 1991 le statistiche di servizio. 427 partite con il video. Le schede di 1.151 giocatori.

Qui, due volte a settimana: il martedì un numero che nessuno ricorda, la domenica una partita da rivedere. Ogni stagione il suo Slam: si comincia con gli Australian Open.

Dati: Jeff Sackmann / Tennis Abstract (CC BY-NC-SA 4.0).
Tutto l'archivio: link in bio.

#Stopvolley #TennisHistory #ArchivioTennis #AustralianOpen #GrandSlam
```

## 5. Le prime settimane

- **Stories**: rilancia ogni post nelle storie la sera stessa, il martedì con
  un sondaggio («Chi l'ha vinta?») prima di rivelare il risultato.
- **Dove cercare i primi lettori**: account e gruppi di tennis d'epoca,
  commenti sotto i video storici degli Australian Open. Commenti veri, non
  link.
- **Cosa guardare**: in GA4 → Acquisizione, sorgente `instagram`; quante di
  quelle visite avviano un video (`video_start`). Non il numero dei follower.

## 6. Regole che restano

- Niente fotogrammi o clip dei video. Le foto sulle card sono solo quelle con
  licenza ritrovata su Commons, con il credito stampato sulla card e ripetuto
  in didascalia (le licenze CC BY e CC BY-SA lo richiedono).
- Niente estratti di Clerici.
- Ogni dato in didascalia viene dal database: se non c'è, non si scrive.
