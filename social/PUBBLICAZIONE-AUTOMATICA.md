# Pubblicazione automatica su Instagram e Facebook

Il server di stopvolley.it pubblica da solo i post del calendario
(`calendario.json`), all'ora indicata, su Instagram e sulla Pagina Facebook.
Usa l'API ufficiale di Meta: niente password, solo un token che autorizza la
pubblicazione sulla Pagina Stopvolley e sull'account Instagram collegato.

Dopo ogni post arriva una mail con il link e il promemoria per la Storia;
se un post non esce dopo 3 tentativi arriva una mail d'errore e va pubblicato
a mano.

**Restano a mano:** le Storie con l'adesivo link (l'API non lo prevede), le
risposte ai commenti, i post del giorno di apertura.

---

## Da fare una volta sola (circa 30 minuti)

L'interfaccia di Meta cambia spesso nomi e posizioni: se qualcosa non torna,
scrivimi cosa vedi e ti guido.

### 1. Instagram professionale

App Instagram → Impostazioni e privacy → **Tipo di account e strumenti** →
Passa a un account professionale → **Azienda** (categoria, per esempio,
«Sito web di notizie e media»).

### 2. Collegare Instagram alla Pagina Facebook

Da Facebook, come Pagina Stopvolley: Impostazioni → **Account collegati** →
Instagram → Collega l'account. (In alternativa da Meta Business Suite →
Impostazioni → Account Instagram.)

### 3. Creare l'app su Meta for Developers

1. Vai su developers.facebook.com, accedi con il tuo Facebook e, se è la
   prima volta, registrati come sviluppatore (chiede il numero di telefono).
2. **Le mie app → Crea app**. Nome: «Stopvolley pubblicazione». Se chiede il
   caso d'uso scegli **Altro**, poi il tipo **Business**.
3. Non serve pubblicarla né chiedere la revisione a Meta: in modalità
   sviluppo funziona per gli account di cui sei amministratore.

### 4. Ottenere il token

1. Menu **Strumenti → Graph API Explorer**.
2. A destra, in «App Meta», scegli «Stopvolley pubblicazione»; in «Utente o
   Pagina» lascia **Token d'accesso utente**.
3. In «Autorizzazioni» aggiungi:
   `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`,
   `instagram_basic`, `instagram_content_publish`, `business_management`.
4. **Generate Access Token**: accetta, e quando chiede quali Pagine e
   account Instagram autorizzare scegli Stopvolley (entrambi).
5. Copia il token, apri **Strumenti → Access Token Debugger**, incollalo,
   **Debug**, e in fondo premi **Estendi il token d'accesso**. Copia il
   nuovo token (quello lungo che compare sotto).

### 5. Consegnarlo al server senza passare dalla chat

Apri Blocco note, incolla **solo** il token esteso e salva come

    C:\Users\user\Documents\ace_chronicle\.meta-token.txt

Non incollarlo in chat. Poi scrivimi «fatto»: lancio
`node database/imposta_meta.mjs`, che ricava dal token la Pagina, il suo token
senza scadenza e l'account Instagram, li scrive sul server e cancella il file.
Il file è escluso da git.

### 6. Accensione

Sul server, in `.env.local`:

    SOCIAL_ATTIVO=1
    SOCIAL_DA=2026-12-27

`SOCIAL_DA` evita doppioni con i post che pubblichi a mano (21 e 22/12).
Prima di accendere: `--verifica` (sotto) deve dare tutti «ok».

---

## Come funziona

- Ogni 10 minuti il cron dell'utente `tennis` lancia
  `bin/cron-social.sh` → `database/pubblica_social.mjs`.
- Pubblica i post la cui ora italiana è passata da meno di 6 ore e non
  ancora usciti. Se il server resta fermo più di 6 ore, quel post non esce
  da solo (meglio che uscire alle 3 di notte).
- Lo stato (cosa è uscito, con id e link) è in
  `/home/users/tennis/files/social/pubblicati.json`; il registro in
  `/home/users/tennis/logs/cron-social.log`.
- Instagram scarica la card da
  `https://stopvolley.it/api/social/card/<nome>.jpg`: i JPG stanno in
  `/home/users/tennis/files/social/cards/`, fuori dall'app.

## Comandi utili (sul server, utente tennis, cartella app)

    node --env-file=.env.local database/pubblica_social.mjs --verifica
    node --env-file=.env.local database/pubblica_social.mjs --prova --ora 2026-12-27T11:05

`--verifica` controlla token, Pagina, Instagram, quota di Meta e che le card
dei prossimi 14 giorni siano online. `--prova` mostra cosa uscirebbe a
quell'ora, senza pubblicare.

**Spegnere:** `SOCIAL_ATTIVO=0` in `.env.local` (effetto dal giro successivo).

## Quando cambiano calendario o card

    node database/genera_card_social.mjs --base https://stopvolley.it
    python database/prepara_card_jpg.py
    scp social/cards-jpg/*.jpg root@217.114.212.30:/home/users/tennis/files/social/cards/
    ssh root@217.114.212.30 "chown -R tennis: /home/users/tennis/files/social"

e sul server `git pull` (il calendario si legge da `social/calendario.json`
dell'app; non serve ricompilare).

## Se il token smette di funzionare

Il token della Pagina non scade, ma decade se cambi la password di Facebook,
se togli i permessi all'app o se perdi il ruolo di amministratore della
Pagina. In quel caso arriva la mail d'errore: si rifanno i passi 4 e 5.
