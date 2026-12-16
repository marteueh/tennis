/**
 * Pulizia e reintegro della tabella cultural_impacts.
 *
 * La raccolta automatica su YouTube aveva portato dentro molto materiale che
 * non riguarda gli anni coperti dall'archivio (1980-2002): spot di Federer e
 * Nadal, sneaker del 2014, promo di accademie, articoli di gossip, e alcune
 * voci finite lì per omonimia della parola "spot" — compreso un annuncio
 * immobiliare in Ecuador.
 *
 * Questo script:
 *   1. salva una copia integrale della tabella in database/backup/
 *   2. elimina le voci fuori periodo o non pertinenti, elencate una per una
 *      con il motivo (nessuna regola automatica: la lista è stata verificata
 *      riga per riga)
 *   3. inserisce voci redazionali che ricadono nel periodo del sito, scritte
 *      in italiano e utilizzabili sia sulle schede sia sui social
 *
 * È idempotente: le eliminazioni già fatte non danno errore e gli inserimenti
 * sono saltati se il titolo esiste già.
 *
 * USO
 *   set -a && . ./.env.local && set +a
 *   node database/migrate_cultura_periodo.mjs            # anteprima, non scrive
 *   node database/migrate_cultura_periodo.mjs --applica  # esegue
 */
import postgres from 'postgres'
import fs from 'node:fs'
import path from 'node:path'

const APPLICA = process.argv.includes('--applica')
const RADICE = path.join(import.meta.dirname, '..')

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL non impostata.')
  process.exit(1)
}
const db = postgres(process.env.DATABASE_URL, { max: 1 })

// ── 1. Voci da eliminare, con il motivo ─────────────────────────────────

const DA_ELIMINARE = [
  [36,  'videogioco del 2009, con Andy Murray'],
  [42,  'spot Becker del 2023'],
  [43,  'spot Becker del 2025'],
  [57,  'campagna del marchio Björn Borg, 2008'],
  [63,  'saluto al ritiro di Hewitt, dopo il 2002'],
  [67,  'promo di un\'accademia, non un artefatto d\'epoca'],
  [75,  'spot di scommesse recente'],
  [76,  'spot di scommesse recente'],
  [78,  'spot di scommesse recente'],
  [79,  'spot di scommesse recente'],
  [80,  'articolo di gossip su un giocatore di oggi'],
  [82,  'teaser HEAD recente'],
  [86,  'ritorno di Pat Cash a ellesse, campagna recente'],
  [89,  'spot Volvo XC90, anni Dieci'],
  [96,  'commento su Nadal'],
  [101, 'Davis Cup 2012'],
  [102, 'video su una giocatrice di oggi'],
  [103, 'commento su Murray e Djokovic'],
  [104, 'spot del 2003, fuori periodo'],
  [105, 'spot Head del 2005'],
  [106, 'spot con Ferrero, campione del 2003'],
  [108, 'serie Wilson On Tour, anni Duemila inoltrati'],
  [111, 'articolo di cronaca, non un contenuto d\'epoca'],
  [112, 'spot Ariel del 2003'],
  [114, 'spot Rolex recente'],
  [115, 'spot sociale recente'],
  [117, 'promo di un\'accademia'],
  [118, 'spot Lacoste recente'],
  [119, 'contenuto non identificabile'],
  [120, 'annuncio immobiliare in Ecuador'],
  [121, 'saluto al ritiro di Lapentti, 2007'],
  [122, 'Federer, 2012'],
  [123, 'Federer, 2010'],
  [124, 'Federer, 2009'],
  [125, 'Federer, recente'],
  [126, 'Federer, recente'],
  [127, 'file senza contenuto identificabile'],
  [130, 'promo di una fondazione, recente'],
  [131, 'Roddick, dopo il 2002'],
  [132, 'Roddick, dopo il 2002'],
  [133, 'Roddick, dopo il 2002'],
  [134, 'Roddick, dopo il 2002'],
  [135, 'Roddick, dopo il 2002'],
  [137, 'tennis universitario, 2014'],
  [141, 'clip televisiva recente'],
  [142, 'giocatore di oggi'],
  [143, 'promo di una fondazione, recente'],
  [144, 'adidas Stan Smith, anni Dieci'],
  [145, 'adidas Stan Smith, anni Dieci'],
  [146, 'adidas Stan Smith, 2014'],
  [147, 'adidas Stan Smith, anni Dieci'],
  [148, 'adidas Stan Smith, anni Dieci'],
  [149, 'clip fuori tema (corrispondenza sulla parola "spot")'],
  [152, 'campagna Amaro Camatti recente'],
  [155, 'intervista Rolex recente'],
  [156, 'spot recente'],
  [158, 'partita del 1975, precedente al periodo'],
  [159, 'spot recente'],
  [160, 'spot sul calcio'],
  [163, 'spot con Fernando González, dopo il 2002'],
  [164, 'Wilson On Tour, 2009'],
  [165, 'Sergio Tacchini con Robredo, dopo il 2002'],
]

// ── 2. Voci nuove, dentro il periodo dell'archivio ──────────────────────
//
// Sono voci redazionali: testo in italiano, fatti circoscritti a ciò che è
// documentato. Dove una fonte puntuale non è verificabile da qui, l'anno è
// lasciato vuoto invece di essere dedotto.

const EMOJI = { book: '📚', film: '🎬', documentary: '🎙️', ad: '📺', article: '🎙️', quote: '💬', moment: '💬' }

const DA_INSERIRE = [
  {
    type: 'moment', year: 1980, link_level: 'direct',
    title: 'Il tie-break del quarto set — Wimbledon 1980',
    author: 'Finale Wimbledon 1980, Borg–McEnroe',
    body: 'Diciotto punti a sedici, con cinque match point annullati da McEnroe. Borg perse quel tie-break e vinse comunque la partita al quinto set, il suo quinto Wimbledon consecutivo. È il singolo game più raccontato del tennis degli anni Ottanta, e la ragione per cui quarant\'anni dopo ci hanno costruito sopra un film.',
    giocatori: ['bjorn-borg', 'john-mcenroe'],
  },
  {
    type: 'moment', year: 1983, link_level: 'direct',
    title: 'Borg si ritira a ventisei anni',
    author: 'Gennaio 1983',
    body: 'L\'ultimo Slam giocato da Björn Borg fu lo US Open del 1981, perso in finale con McEnroe. Il ritiro formale arrivò nel gennaio 1983: aveva ventisei anni e undici titoli del Grande Slam. Nel tennis moderno nessun giocatore di quel livello si era mai fermato così presto.',
    giocatori: ['bjorn-borg'],
  },
  {
    type: 'moment', year: 1985, link_level: 'direct',
    title: 'Becker campione a diciassette anni',
    author: 'Wimbledon 1985',
    body: 'Boris Becker vinse Wimbledon a diciassette anni, senza testa di serie e senza precedenti tedeschi. Fu il campione più giovane nella storia del torneo fino a quel momento, e il tennis smise di essere in Germania uno sport di nicchia.',
    giocatori: ['boris-becker'],
  },
  {
    type: 'moment', year: 1990, link_level: 'contextual',
    title: 'Lendl e l\'erba che non arrivò mai',
    author: 'Wimbledon 1986, 1987, 1990',
    body: 'Ivan Lendl perse due finali di Wimbledon, con Becker nel 1986 e con Cash nel 1987. Nel 1990 rinunciò al Roland Garros — un torneo che aveva già vinto tre volte — per preparare l\'erba. Wimbledon non lo vinse comunque. È il vuoto più famoso di una bacheca da otto Slam.',
    giocatori: ['ivan-lendl'],
  },
  {
    type: 'moment', year: 1996, link_level: 'direct',
    title: 'Sampras, i quarti del 1996',
    author: 'US Open 1996, quarti di finale',
    body: 'Contro Alex Corretja, Pete Sampras vomitò in campo durante il tie-break del quinto set, disidratato e a malapena in piedi. Vinse ugualmente quel tie-break e la partita. È l\'immagine che ha incrinato per sempre la sua fama di giocatore senza emozioni.',
    giocatori: ['pete-sampras', 'alex-corretja'],
  },
  {
    type: 'moment', year: 1998, link_level: 'direct',
    title: 'Il caso Korda',
    author: 'Australian Open e Wimbledon 1998',
    body: 'Petr Korda vinse l\'Australian Open 1998 e nello stesso anno, a Wimbledon, risultò positivo al nandrolone. La vicenda si trascinò tra ricorsi e squalifiche e chiuse di fatto la sua carriera ai massimi livelli. Il doping, per il tennis di quegli anni, era un argomento nuovo.',
    giocatori: ['petr-korda'],
  },
  {
    type: 'moment', year: 1999, link_level: 'direct',
    title: 'Agassi completa i quattro',
    author: 'Roland Garros 1999',
    body: 'Nel novembre del 1997 Andre Agassi era numero 141 del mondo e giocava tornei minori per risalire. Diciotto mesi dopo vinse il Roland Garros, l\'unico Slam che gli mancava: quinto uomo nella storia a vincerli tutti e quattro. La rimonta più lunga di quegli anni non è dentro una partita, è dentro una carriera.',
    giocatori: ['andre-agassi'],
  },
  {
    type: 'moment', year: 2002, link_level: 'direct',
    title: 'L\'ultima partita di Sampras',
    author: 'US Open 2002, finale',
    body: 'La finale dello US Open 2002 contro Agassi fu l\'ultima partita ufficiale di Pete Sampras: quattordicesimo Slam, poi più nulla. Annunciò il ritiro un anno dopo, sullo stesso campo. L\'archivio di Stopvolley si chiude esattamente lì.',
    giocatori: ['pete-sampras', 'andre-agassi'],
  },
  {
    type: 'moment', year: null, link_level: 'contextual',
    title: 'Clerici e Tommasi, la coppia in telecronaca',
    author: 'Televisione italiana, dagli anni Novanta',
    body: 'Per il pubblico italiano il tennis degli anni Novanta ha avuto due voci fisse: Rino Tommasi con le statistiche e i precedenti, Gianni Clerici con la storia e le digressioni. Il modo in cui questo sito tiene insieme numeri e racconto viene da lì.',
    giocatori: [],
  },
  {
    type: 'moment', year: null, link_level: 'archetypal',
    title: 'Il tennis veste italiano',
    author: 'Fila, Sergio Tacchini — anni Ottanta',
    body: 'Fila vestiva Björn Borg, Sergio Tacchini vestiva John McEnroe: due marchi italiani addosso ai due giocatori più riconoscibili del mondo. Le loro polo sono rimaste in circolazione molto più a lungo delle carriere di chi le indossava.',
    giocatori: ['bjorn-borg', 'john-mcenroe'],
  },
  {
    type: 'moment', year: null, link_level: 'archetypal',
    title: 'Quando il legno uscì di scena',
    author: 'Prima metà degli anni Ottanta',
    body: 'All\'inizio del decennio le racchette in legno lasciarono i tabelloni dello Slam, sostituite da telai in grafite e materiali compositi, più leggeri e più rigidi. Il servizio guadagnò velocità, gli scambi si accorciarono: buona parte delle statistiche di questo archivio racconta le conseguenze di quel cambio di attrezzo.',
    giocatori: [],
  },
  {
    type: 'moment', year: 1994, link_level: 'contextual',
    title: 'Il tennis diventa un videogioco',
    author: 'Codemasters, Sega',
    body: '"Pete Sampras Tennis" uscì nel 1994 su Mega Drive con il nome del numero uno del mondo in copertina. Cinque anni dopo "Virtua Tennis" di Sega portò in sala giochi un tennis fatto di scatti e volée. Per una generazione, il primo contatto con quei nomi non è stato una partita in televisione.',
    giocatori: ['pete-sampras'],
  },
  {
    type: 'documentary', year: 2018, link_level: 'contextual',
    title: '"John McEnroe: In the Realm of Perfection" — Julien Faraut',
    author: 'Regia: Julien Faraut',
    body: 'Montato con le pellicole in 16 mm girate al Roland Garros per studiare il gesto tecnico, il film osserva McEnroe come si osserva un animale in gabbia, fino alla finale persa nel 1984. Non è un documentario sportivo: è un saggio sul rapporto tra cinema e movimento.',
    giocatori: ['john-mcenroe'],
  },
  {
    type: 'book', year: 2002, link_level: 'direct',
    title: '"You Cannot Be Serious" — John McEnroe',
    author: 'John McEnroe con James Kaplan',
    body: 'L\'autobiografia prende il titolo dalla frase urlata a un giudice di sedia a Wimbledon nel 1981, diventata modo di dire in mezzo mondo. McEnroe racconta la rivalità con Borg, il talento sprecato e il rapporto con il proprio carattere senza chiedere scusa quasi mai.',
    giocatori: ['john-mcenroe'],
  },
  {
    type: 'book', year: 1995, link_level: 'contextual',
    title: '"The Courts of Babylon" — Peter Bodo',
    author: 'Peter Bodo',
    body: 'Il ritratto meno indulgente del circuito degli anni Ottanta e Novanta scritto da un cronista che ci viveva dentro: soldi, procuratori, genitori, esibizioni. Utile a ricordare che quegli anni non erano soltanto l\'epoca d\'oro che si racconta oggi.',
    giocatori: [],
  },
  {
    type: 'book', year: 1974, link_level: 'contextual',
    title: '"500 anni di tennis" — Gianni Clerici',
    author: 'Gianni Clerici',
    body: 'La storia del gioco dalle origini a oggi, scritta e più volte aggiornata dal cronista che ha raccontato in italiano quasi tutte le partite di questo archivio. È il libro da cui parte chiunque voglia scrivere di tennis con qualche pretesa di esattezza.',
    giocatori: [],
  },
]

// ── Esecuzione ──────────────────────────────────────────────────────────

async function main() {
  const prima = await db`SELECT count(*)::int AS n FROM cultural_impacts`

  // 1. backup
  const tutte = await db`SELECT * FROM cultural_impacts ORDER BY id`
  const cartella = path.join(RADICE, 'database', 'backup')
  fs.mkdirSync(cartella, { recursive: true })
  // mai sovrascrivere una copia esistente: al secondo lancio conterrebbe lo
  // stato già ripulito, cioè esattamente quello che non serve conservare
  let file = path.join(cartella, `cultural_impacts_${new Date().toISOString().slice(0, 10)}.json`)
  for (let i = 2; fs.existsSync(file); i++) {
    file = path.join(cartella, `cultural_impacts_${new Date().toISOString().slice(0, 10)}_${i}.json`)
  }
  if (APPLICA) fs.writeFileSync(file, JSON.stringify(tutte, null, 1), 'utf8')

  // 2. eliminazioni
  const ids = DA_ELIMINARE.map(([id]) => id)
  const esistenti = await db`SELECT id, title FROM cultural_impacts WHERE id = ANY(${ids})`
  const motivo = new Map(DA_ELIMINARE)

  console.log(`\nDa eliminare: ${esistenti.length} voci (su ${ids.length} in lista)`)
  for (const r of esistenti) {
    console.log(`  - [${r.id}] ${r.title.slice(0, 62)} — ${motivo.get(r.id)}`)
  }
  if (APPLICA && esistenti.length) {
    await db`DELETE FROM cultural_impacts WHERE id = ANY(${esistenti.map((r) => r.id)})`
  }

  // 3. inserimenti
  console.log(`\nDa inserire: ${DA_INSERIRE.length} voci redazionali`)
  let inserite = 0
  for (const v of DA_INSERIRE) {
    const gia = await db`SELECT id FROM cultural_impacts WHERE title = ${v.title}`
    if (gia.length) {
      console.log(`  = ${v.title.slice(0, 62)} (già presente)`)
      continue
    }
    const pid = v.giocatori.length
      ? (await db`SELECT id, slug FROM players WHERE slug = ANY(${v.giocatori})`)
      : []
    const mancanti = v.giocatori.filter((s) => !pid.some((p) => p.slug === s))
    if (mancanti.length) console.log(`    (slug non trovati, collegamento saltato: ${mancanti.join(', ')})`)

    if (APPLICA) {
      await db`
        INSERT INTO cultural_impacts (type, emoji, title, year, author, body, url, match_ids, player_ids, link_level)
        VALUES (${v.type}, ${EMOJI[v.type]}, ${v.title}, ${v.year}, ${v.author}, ${v.body},
                ${null}, '{}'::int[], ${db.array(pid.map((p) => p.id))}::int[], ${v.link_level})`
    }
    console.log(`  + ${v.title.slice(0, 62)}${pid.length ? ` → ${pid.length} giocatori` : ''}`)
    inserite++
  }

  const dopo = APPLICA
    ? (await db`SELECT count(*)::int AS n FROM cultural_impacts`)[0].n
    : prima[0].n - esistenti.length + inserite

  console.log(`\nVoci: ${prima[0].n} → ${dopo}${APPLICA ? '' : ' (previsto)'}`)
  if (APPLICA) console.log(`Copia di sicurezza: ${path.relative(RADICE, file)}`)
  else console.log('\nAnteprima: nulla è stato scritto. Rilancia con --applica per eseguire.')
}

try {
  await main()
} finally {
  await db.end()
}
