/**
 * Generatore del calendario editoriale Instagram.
 *
 * Non inventa nulla: ogni post nasce da una riga del database e la didascalia
 * usa solo campi verificabili (punteggio, anno, torneo, statistiche Sackmann).
 * Dove serve una mano umana il post riporta un campo `daRifinire`.
 *
 * USO
 *   set -a && source .env.local && set +a          # (Windows: vedi social/README)
 *   node database/genera_calendario_social.mjs --settimane 13 --da 2026-12-28
 *
 * PRODUCE
 *   social/calendario.json  — pianificazione completa (input del generatore di card)
 *   social/calendario.md    — versione leggibile, didascalie pronte da copiare
 *
 * I contenuti già usati restano in social/usati.json: rilanciandolo si ottiene
 * la coda successiva, non la stessa.
 */
import postgres from 'postgres'
import fs from 'node:fs'
import path from 'node:path'

const RADICE  = path.join(import.meta.dirname, '..')
const CARTELLA = path.join(RADICE, 'social')
const FILE_USATI = path.join(CARTELLA, 'usati.json')

const SITO = 'stopvolley.it'

// ── Argomenti ───────────────────────────────────────────────────────────

const argv = process.argv.slice(2)
const arg = (nome, def) => {
  const i = argv.indexOf(`--${nome}`)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def
}
const SETTIMANE = parseInt(arg('settimane', '50'), 10)
const DA = arg('da', prossimoLunedi())
const RESET = argv.includes('--reset')
/**
 * Stagioni: ogni settimana prende il tema dal mese del suo lunedì.
 * dicembre-febbraio Australian Open, marzo-maggio Roland Garros, giugno-metà
 * agosto Wimbledon, metà agosto-ottobre US Open, novembre i numeri uno.
 */
function temaDi(lunedi) {
  const md = lunedi.slice(5)
  if (md >= '12-01' || md <= '02-31') return 'Australian Open'
  if (md <= '05-31') return 'Roland Garros'
  if (md <= '08-14') return 'Wimbledon'
  if (md <= '10-31') return 'US Open'
  return 'numeri uno'
}

function prossimoLunedi() {
  const d = new Date()
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7))
  return d.toISOString().slice(0, 10)
}

function giorno(base, offsetGiorni) {
  const d = new Date(`${base}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + offsetGiorni)
  return d.toISOString().slice(0, 10)
}

// ── Voce editoriale ─────────────────────────────────────────────────────

const HASHTAG = {
  base: ['#Stopvolley', '#TennisHistory', '#ArchivioTennis'],
  stat: ['#TennisStats', '#GrandSlam'],
  match: ['#ClassicTennis', '#GrandSlam'],
  cultura: ['#CulturaPop', '#TennisStyle'],
  player: ['#TennisLegends', '#NumeroUno'],
}

// il decennio segue l'anno del contenuto: una finale del 1984 non è #Tennis90s
const decennio = (anno) => (anno ? [`#Tennis${String(Math.floor(anno / 10) * 10).slice(2)}s`] : [])
const HASHTAG_TORNEO = {
  'Australian Open': '#AustralianOpen', 'Roland Garros': '#RolandGarros',
  'Wimbledon': '#Wimbledon', 'US Open': '#USOpen',
}
const tag = (tipo, anno, torneo) =>
  [...new Set([...HASHTAG.base, ...decennio(anno), ...(HASHTAG_TORNEO[torneo] ? [HASHTAG_TORNEO[torneo]] : []), ...(HASHTAG[tipo] ?? [])])].join(' ')

// ── Foto ────────────────────────────────────────────────────────────────

/**
 * Foto sulle card: solo foto d'epoca (1976-2003) scelte a mano su Commons,
 * con licenza libera, ritagliate in public/foto-epoca/ (elenco e crediti in
 * database/foto_epoca.json). Le foto della scheda sul sito spesso ritraggono
 * i giocatori oggi: accanto a una finale del 1983 stonano. Dove non c'è una
 * foto d'epoca la card resta tipografica. Il credito va sulla card e in
 * didascalia.
 */
/**
 * Testi scritti a mano, post per post (social/testi.json): riga grande della
 * card, corpo della didascalia e domanda. I fatti sono verificati su fonti
 * giornalistiche; dove un post non ha testo resta quello generato.
 */
const TESTI = JSON.parse(fs.readFileSync(path.join(RADICE, 'social', 'testi.json'), 'utf8'))

// la riga del link cambia a rotazione: deve contenere «link in bio → indirizzo»,
// che su Facebook viene sostituito dall'indirizzo cliccabile
const RIGHE_LINK = {
  match: ['Scheda e video: link in bio → {u}', 'Per rivederla: link in bio → {u}', 'Il video è sul sito, link in bio → {u}'],
  stat: ['La scheda della partita: link in bio → {u}', 'Tutti i numeri: link in bio → {u}', 'Il tabellino completo, link in bio → {u}'],
  player: ['Tutte le sue partite: link in bio → {u}'],
}
const giroLink = { match: 0, stat: 0, player: 0 }

// Scambi di posizione nel calendario (18/12/2026): nelle prime settimane solo
// card con foto d'epoca, quindi Courier–Edberg e Kim–Kafelnikov escono dopo.
const SCAMBI = {
  'match:jim-courier-vs-stefan-edberg-australian-open-1992-f': 'match:ivan-lendl-vs-stefan-edberg-australian-open-1990-f',
  'stat:upset:alex-kim-vs-yevgeny-kafelnikov-australian-open-2002-r64': 'stat:upset:michiel-schapers-vs-boris-becker-australian-open-1985-r64',
}

const FOTO_EPOCA = JSON.parse(fs.readFileSync(path.join(RADICE, 'database', 'foto_epoca.json'), 'utf8'))
// più foto per lo stesso giocatore: si usano a turno, così Sampras non
// compare dieci volte con la stessa immagine
const giroFoto = {}
function fotoEpoca(slug) {
  const elenco = FOTO_EPOCA[slug]
  if (!elenco?.length) return null
  const i = (giroFoto[slug] = (giroFoto[slug] ?? -1) + 1) % elenco.length
  return { foto: `/foto-epoca/${elenco[i].file}`, credito: elenco[i].credito }
}

// Foto della scheda sul sito (spesso recente), licenza verificata il 18/12:
// si usa solo se manca una foto d'epoca. Escluse quelle non verificate e i
// crediti generici senza autore.
const FOTO_NON_VERIFICATE = new Set([
  'roger-smith', 'mahesh-bhupathi', 'ricardo-cano', 'tomas-smid', 'fernando-vicente',
  'mike-bryan', 'alex-kim', 'adriano-panatta',
])
function fotoScheda(slug, url, credito) {
  if (!url || !credito || FOTO_NON_VERIFICATE.has(slug)) return null
  const c = credito.replace(/\s+/g, ' ').trim()
  if (/\(CC-BY-SA\)$/.test(c)) return null
  return { foto: url, credito: c }
}

/**
 * Nessuna card senza foto: prima il protagonista (foto d'epoca, altrimenti
 * quella della scheda), poi l'avversario, se del protagonista non c'è nulla. Il credito porta anche il nome di chi è ritratto.
 */
function fotoDi(...giocatori) {
  for (const g of giocatori) {
    for (const cerca of [(x) => fotoEpoca(x.slug), (x) => fotoScheda(x.slug, x.url, x.cred)]) {
      const f = g.slug && cerca(g)
      if (f) return { foto: f.foto, fotoNome: g.nome, credFoto: `${g.nome} · ${f.credito}`.slice(0, 140) }
    }
  }
  return {}
}
const vincente = (r) => ({ slug: r.w_slug, url: r.w_foto, cred: r.w_cred, nome: r.vincitore })
const perdente = (r) => ({ slug: r.l_slug, url: r.l_foto, cred: r.l_cred, nome: r.sconfitto })

const CAMPI_FOTO = (db) => db`, w.slug AS w_slug, w.photo_url AS w_foto, w.photo_credit AS w_cred,
  l.slug AS l_slug, l.photo_url AS l_foto, l.photo_credit AS l_cred`

const SUPERFICI = { Hard: 'cemento', Clay: 'terra', Grass: 'erba', Carpet: 'sintetico' }
const TURNI = { F: 'finale', SF: 'semifinale', QF: 'quarti', R16: 'ottavi', R32: 'terzo turno', R64: 'secondo turno', R128: 'primo turno' }

// ── Connessione ─────────────────────────────────────────────────────────

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL non impostata. Carica .env.local prima di lanciare.')
  process.exit(1)
}
const db = postgres(process.env.DATABASE_URL, { max: 1 })

// ── Bacini di contenuto ─────────────────────────────────────────────────

/**
 * Statistiche estreme. Le colonne statistiche esistono solo dal 1991: ogni
 * primato è quindi "il massimo dell'archivio", non un record assoluto, e la
 * didascalia lo dice.
 */
async function bacinoStat(torneo = '') {
  const filtro = torneo ? db`AND t.name = ${torneo}` : db``
  const [ace, durata, bp, upset, aceSconfitto] = await Promise.all([
    db`SELECT m.slug, m.year, m.round, m.score, m.w_ace AS valore,
              w.first_name||' '||w.last_name AS vincitore,
              l.first_name||' '||l.last_name AS sconfitto, t.name AS torneo ${CAMPI_FOTO(db)}
       FROM matches m JOIN players w ON w.id=m.winner_id JOIN players l ON l.id=m.loser_id
       JOIN tournaments t ON t.id=m.tournament_id
       WHERE m.w_ace IS NOT NULL ${filtro} ORDER BY m.w_ace DESC LIMIT 12`,
    db`SELECT m.slug, m.year, m.round, m.score, m.duration_min AS valore,
              w.first_name||' '||w.last_name AS vincitore,
              l.first_name||' '||l.last_name AS sconfitto, t.name AS torneo ${CAMPI_FOTO(db)}
       FROM matches m JOIN players w ON w.id=m.winner_id JOIN players l ON l.id=m.loser_id
       JOIN tournaments t ON t.id=m.tournament_id
       WHERE m.duration_min IS NOT NULL ${filtro} ORDER BY m.duration_min DESC LIMIT 12`,
    db`SELECT m.slug, m.year, m.round, m.score, m.w_bpSaved AS valore, m.w_bpFaced AS su,
              w.first_name||' '||w.last_name AS vincitore,
              l.first_name||' '||l.last_name AS sconfitto, t.name AS torneo ${CAMPI_FOTO(db)}
       FROM matches m JOIN players w ON w.id=m.winner_id JOIN players l ON l.id=m.loser_id
       JOIN tournaments t ON t.id=m.tournament_id
       WHERE m.w_bpSaved IS NOT NULL ${filtro} ORDER BY m.w_bpSaved DESC LIMIT 12`,
    db`SELECT m.slug, m.year, m.round, m.score, m.winner_rank AS valore, m.loser_rank AS su,
              w.first_name||' '||w.last_name AS vincitore,
              l.first_name||' '||l.last_name AS sconfitto, t.name AS torneo ${CAMPI_FOTO(db)}
       FROM matches m JOIN players w ON w.id=m.winner_id JOIN players l ON l.id=m.loser_id
       JOIN tournaments t ON t.id=m.tournament_id
       WHERE m.winner_rank > 80 AND m.loser_rank <= 5 ${filtro}
       ORDER BY m.winner_rank DESC LIMIT 12`,
    db`SELECT m.slug, m.year, m.round, m.score, m.l_ace AS valore,
              w.first_name||' '||w.last_name AS vincitore,
              l.first_name||' '||l.last_name AS sconfitto, t.name AS torneo ${CAMPI_FOTO(db)}
       FROM matches m JOIN players w ON w.id=m.winner_id JOIN players l ON l.id=m.loser_id
       JOIN tournaments t ON t.id=m.tournament_id
       WHERE m.l_ace IS NOT NULL ${filtro} ORDER BY m.l_ace DESC LIMIT 12`,
  ])

  // posizione nell'archivio: quante partite hanno un valore più alto.
  // Serve a non scrivere «il massimo» su chi è terzo.
  const card = (r, chiave, lista) => ({
    chiave: `stat:${chiave}:${r.slug}`,
    tipo: 'stat',
    slug: r.slug,
    anno: r.year,
    ...costruisciStat(chiave, r, lista.filter((x) => Number(x.valore) > Number(r.valore)).length, torneo),
    ...(chiave === 'ace_sconfitto' ? fotoDi(perdente(r), vincente(r)) : fotoDi(vincente(r), perdente(r))),
  })

  // alterno le famiglie di statistica: cinque lunedì di fila sugli ace stancano
  const famiglie = [
    ace.map((r) => card(r, 'ace', ace)),
    durata.map((r) => card(r, 'durata', durata)),
    bp.map((r) => card(r, 'bp', bp)),
    upset.map((r) => card(r, 'upset', upset)),
    aceSconfitto.map((r) => card(r, 'ace_sconfitto', aceSconfitto)),
  ]
  // a tema escono prima le storie più forti del torneo: chi ha perso con più
  // ace, la partita più lunga, la sorpresa di classifica
  if (torneo) return intreccia([famiglie[4], famiglie[1], famiglie[3], famiglie[0], famiglie[2]])
  return intreccia(famiglie)
}

/**
 * Se il set decisivo si è chiuso oltre il 7-5 significa che quel torneo, in
 * quell'anno, non prevedeva il tie-break al set finale: è un fatto che si
 * legge nel punteggio, non un'ipotesi. Se non è così, meglio non dire nulla.
 */
function notaSetLungo(score) {
  const set = score.trim().split(/\s+/).filter((s) => /^\d+-\d+/.test(s))
  const ultimo = set.at(-1)
  if (!ultimo || ultimo.includes('(')) return ''
  const [a, b] = ultimo.split('-').map((n) => parseInt(n, 10))
  if (!Number.isFinite(a) || !Number.isFinite(b)) return ''
  if (Math.max(a, b) < 8) return ''
  return `Il set decisivo si è chiuso ${ultimo}: al quinto non si giocava il tie-break, si andava avanti finché uno dei due non cedeva di due game.`
}

// preposizioni articolate per i quattro Slam: «agli Australian Open», «al Roland Garros»
const PREP = {
  'Australian Open': { a: 'agli', di: 'degli' }, 'US Open': { a: 'agli', di: 'degli' },
  'Wimbledon': { a: 'a', di: 'di' }, 'Roland Garros': { a: 'al', di: 'del' },
}

function costruisciStat(chiave, r, sopra = 0, torneo = '') {
  const res = costruisciStatBase(chiave, r, sopra, torneo)
  return { ...res, didascalia: `${res.didascalia}\n\nLa partita sul sito: link in bio → ${SITO}/partite/${r.slug}` }
}

function costruisciStatBase(chiave, r, sopra = 0, torneo = '') {
  const p = PREP[torneo]
  const dove = `${r.torneo} ${r.year}`
  const turno = TURNI[r.round] ?? r.round
  const comune = { vincitore: r.vincitore, sconfitto: r.sconfitto, torneo: r.torneo, turno, punteggio: r.score }

  if (chiave === 'ace') {
    return {
      ...comune,
      numero: String(r.valore),
      titolo: 'ace in una sola partita',
      sottotitolo: `${r.vincitore} — ${dove}, ${turno}`,
      didascalia: [
        `${r.valore} ace. In una partita sola.`,
        ``,
        `${r.vincitore} contro ${r.sconfitto}, ${dove}, ${turno}. Finita ${r.score}.`,
        p
          ? (sopra === 0
              ? `Nessuna partita ${p.di} ${torneo} dell'archivio ne conta di più (statistiche di servizio registrate dal 1991 al 2002).`
              : `Tra le partite ${p.di} ${torneo} dell'archivio (statistiche di servizio dal 1991 al 2002) solo ${sopra === 1 ? 'una ne conta' : `${sopra} ne contano`} di più.`)
          : sopra === 0
            ? `Nessuna partita dell'archivio ne conta di più: Grandi Slam dal 1991 al 2002, gli anni in cui le statistiche di servizio si registrano partita per partita.`
            : `Nell'archivio (Grandi Slam dal 1991 al 2002, gli anni in cui le statistiche di servizio si registrano partita per partita) solo ${sopra === 1 ? 'una partita ne conta' : `${sopra} partite ne contano`} di più.`,
      ].join('\n'),
    }
  }
  if (chiave === 'durata') {
    const ore = Math.floor(r.valore / 60)
    const min = r.valore % 60
    return {
      ...comune,
      numero: `${ore}h${String(min).padStart(2, '0')}`,
      titolo: 'in campo, una partita sola',
      sottotitolo: `${r.vincitore} b. ${r.sconfitto} — ${dove}`,
      didascalia: [
        `${ore} ore e ${min} minuti.`,
        `${r.vincitore} batte ${r.sconfitto} ${r.score}, ${dove}, ${turno}.`,
        p && sopra === 0 ? `È la partita più lunga ${p.di} ${torneo} nell'archivio.` : '',
        notaSetLungo(r.score),
      ].filter(Boolean).join('\n\n'),
    }
  }
  if (chiave === 'bp') {
    return {
      ...comune,
      numero: String(r.valore),
      titolo: `palle break annullate su ${r.su}`,
      sottotitolo: `${r.vincitore} — ${dove}, ${turno}`,
      didascalia: [
        `${r.valore} palle break annullate su ${r.su} affrontate.`,
        ``,
        `${r.vincitore} contro ${r.sconfitto}, ${dove}, ${turno}: ${r.score}.`,
        `Ha perso il servizio ${r.su - r.valore} volte su ${r.su} occasioni concesse. La partita, però, l'ha vinta lui.`,
      ].join('\n'),
    }
  }
  if (chiave === 'upset') {
    return {
      ...comune,
      numero: `n.${r.valore}`,
      titolo: `batte il numero ${r.su} del mondo`,
      sottotitolo: `${r.vincitore} — ${dove}, ${turno}`,
      didascalia: [
        `Numero ${r.valore} del mondo contro numero ${r.su}.`,
        ``,
        `${dove}, ${turno}: ${r.vincitore} batte ${r.sconfitto} ${r.score}.`,
        `${r.valore - r.su} posizioni di classifica saltate in un pomeriggio.`,
      ].join('\n'),
    }
  }
  // ace_sconfitto
  return {
    ...comune,
    numero: String(r.valore),
    titolo: 'ace. E ha perso.',
    sottotitolo: `${r.sconfitto} — ${dove}, ${turno}`,
    didascalia: [
      `${r.valore} ace non sono bastati.`,
      ``,
      `${r.sconfitto} li serve ${PREP[r.torneo]?.a ?? 'a'} ${dove}, ${turno}. Vince ${r.vincitore}: ${r.score}.`,
      `La statistica che nessuno ricorda: il servizio vince i punti, non le partite.`,
    ].join('\n'),
  }
}

/** Il ritiro va detto, non nascosto dentro un punteggio che finisce 5-2. */
function esitoPartita(r) {
  const durata = r.duration_min
    ? ` in ${Math.floor(r.duration_min / 60)}h${String(r.duration_min % 60).padStart(2, '0')}`
    : ''
  if (/RET/i.test(r.score)) {
    const parziale = r.score.replace(/\s*RET\.?/i, '').trim()
    return `${r.vincitore} è avanti ${parziale} quando ${r.sconfitto} si ritira.`
  }
  return `${r.vincitore} batte ${r.sconfitto} ${r.score}${durata}.`
}

/**
 * Sede e superficie degli Australian Open cambiano proprio negli anni
 * dell'archivio: fino al 1985 a dicembre sull'erba di Kooyong, nessuna
 * edizione nel 1986, a gennaio 1987 l'ultima sull'erba, dal 1988 il cemento
 * di Flinders Park (oggi Melbourne Park).
 */
function notaSede(r) {
  if (r.torneo !== 'Australian Open') return ''
  if (r.year <= 1985) return "Allora l'Australian Open si giocava a dicembre, sull'erba di Kooyong."
  if (r.year === 1987) return "È l'ultima edizione sull'erba di Kooyong: dall'anno dopo si gioca sul cemento di Flinders Park."
  if (r.year === 1988) return 'È il primo anno a Flinders Park, sul cemento: fino al 1987 si giocava sull\'erba di Kooyong.'
  return ''
}

/** Partite in evidenza: quelle su cui il sito ha già video e scheda completa. */
async function bacinoPartite() {
  const righe = await db`
    SELECT m.slug, m.year, m.round, m.score, m.surface, m.duration_min,
           m.youtube_video_id, m.w_ace, m.l_ace,
           w.first_name||' '||w.last_name AS vincitore,
           l.first_name||' '||l.last_name AS sconfitto,
           t.name AS torneo, m.featured ${CAMPI_FOTO(db)},
           COALESCE(w.grand_slams,0) + COALESCE(l.grand_slams,0) AS richiamo
    FROM matches m
    JOIN players w ON w.id=m.winner_id
    JOIN players l ON l.id=m.loser_id
    JOIN tournaments t ON t.id=m.tournament_id
    WHERE m.youtube_video_id IS NOT NULL AND (m.featured OR m.round IN ('F', 'SF'))
    ORDER BY m.featured DESC, richiamo DESC, m.year`
  // Ordine del feed: dentro i vincoli escono prima i nomi più riconoscibili
  // (quello che serve a un profilo appena aperto), ma un giocatore non torna
  // prima di 3 partite e la stessa coppia non prima di 10. Senza questi
  // vincoli il richiamo mette Sampras in 9 post su 13.
  const restanti = [...righe]
  const ordinate = []
  const coppia = (r) => [r.vincitore, r.sconfitto].sort().join('|')
  while (restanti.length) {
    const recenti = ordinate.slice(-3).flatMap((r) => [r.vincitore, r.sconfitto])
    const coppieRecenti = ordinate.slice(-10).map(coppia)
    const libera = (r, conCoppie) =>
      !recenti.includes(r.vincitore) && !recenti.includes(r.sconfitto) &&
      (!conCoppie || !coppieRecenti.includes(coppia(r)))
    let i = restanti.findIndex((r) => libera(r, true))
    if (i < 0) i = restanti.findIndex((r) => libera(r, false))
    if (i < 0) i = 0
    ordinate.push(restanti.splice(i, 1)[0])
  }
  return ordinate.map((r) => ({
    chiave: `match:${r.slug}`,
    tipo: 'match',
    richiamo: Number(r.richiamo),
    evidenza: r.featured,
    ...fotoDi(vincente(r), perdente(r)),
    slug: r.slug,
    anno: r.year,
    vincitore: r.vincitore,
    sconfitto: r.sconfitto,
    punteggio: r.score,
    torneo: r.torneo,
    turno: TURNI[r.round] ?? r.round,
    superficie: SUPERFICI[r.surface] ?? r.surface,
    titolo: '',
    sottotitolo: [
      SUPERFICI[r.surface] ?? r.surface,
      r.duration_min ? `${Math.floor(r.duration_min / 60)}h${String(r.duration_min % 60).padStart(2, '0')}` : '',
    ].filter(Boolean).join(' · '),
    didascalia: [
      `${r.torneo} ${r.year}, ${TURNI[r.round] ?? r.round}.`,
      ``,
      esitoPartita(r),
      ...(notaSede(r) ? [notaSede(r)] : []),
      r.w_ace != null
        ? `Sul sito la scheda completa: le statistiche della partita e il video.`
        : `Sul sito la scheda completa e il video della partita.`,
      ``,
      `Link in bio → ${SITO}/partite/${r.slug}`,
    ].join('\n'),
    daRifinire: 'una riga di contesto narrativo sulla partita, se la conosci: il generatore non inventa il racconto',
  }))
}

/**
 * Il tennis fuori dal campo.
 *
 * Delle 146 voci di impatto culturale solo una parte è pubblicabile: le voci
 * `ad` arrivano da una raccolta automatica su YouTube e contengono sia testi
 * di servizio ("Spot pubblicitario del 1990") sia materiale fuori periodo
 * (Federer, Nadal, sneaker del 2014) finito lì per omonimia. Teniamo quindi
 * tutte le voci redazionali e, tra le pubblicità, solo quelle datate
 * nell'arco dell'archivio e con un testo vero.
 */
async function bacinoCultura() {
  const righe = await db`
    SELECT id, type, title, year, author, body, url
    FROM cultural_impacts
    WHERE body IS NOT NULL
      AND char_length(body) >= 90
      AND body NOT ILIKE 'Spot pubblicitario%'
      AND body NOT ILIKE 'Maggiori informazioni%'
      AND body NOT ILIKE 'Spot Nike%'
      AND (type <> 'ad' OR (year IS NOT NULL AND year BETWEEN 1978 AND 2004))
    ORDER BY year NULLS LAST, id`
  const perTipo = new Map()
  for (const r of righe) {
    if (!perTipo.has(r.type)) perTipo.set(r.type, [])
    perTipo.get(r.type).push(r)
  }
  const ETICHETTE = {
    ad: 'Lo spot', film: 'Il film', book: 'Il libro',
    documentary: 'Il documentario', article: "L'articolo",
    moment: 'Il momento', quote: 'La frase',
  }
  // i titoli raccolti da YouTube si portano dietro il nome del canale dopo la pipe
  const pulisci = (t) => t.split('|')[0].replace(/\.(mp4|mov)$/i, '').trim()

  const CHIUSA = "Il tennis di quegli anni non stava solo dentro il campo. Le altre voci dell'archivio: link in bio."

  return intreccia([...perTipo.values()]).map((r) => {
    const titolo = pulisci(r.title)
    const etichetta = ETICHETTE[r.type] ?? 'Il documento'
    // molti titoli redazionali contengono già l'anno: ripeterlo tra parentesi
    // fa "Wimbledon 1980 (1980)"
    const anno = r.year && !titolo.includes(String(r.year)) ? ` (${r.year})` : ''

    // Le voci redazionali (libri, film, documentari, momenti) hanno un testo
    // scritto in italiano e si pubblicano così come sono. Le pubblicità invece
    // conservano la descrizione originale di YouTube: la usiamo come materiale
    // di partenza, non come didascalia.
    const daYoutube = r.type === 'ad'

    const didascalia = daYoutube
      ? [
          `${etichetta}: ${titolo}${anno}.`,
          '',
          r.author ? `Canale d'archivio: ${r.author}.` : '',
          CHIUSA,
        ].filter((x) => x !== '').join('\n')
      : [
          `${etichetta}: ${titolo}${anno}.`,
          r.body,
          // la firma si mette solo se aggiunge qualcosa: nei libri l'autore
          // è già dentro al titolo
          r.author && !titolo.includes(r.author) ? `— ${r.author}` : '',
          CHIUSA,
        ].filter((x) => x !== undefined && x !== null && x !== '').join('\n\n')

    return {
      chiave: `cultura:${r.id}`,
      tipo: 'cultura',
      anno: r.year,
      titolo,
      numero: r.year ? String(r.year) : '',
      sottotitolo: daYoutube ? '' : (r.author ?? ''),
      corpo: r.body,
      url: r.url,
      didascalia,
      ...(daYoutube
        ? { daRifinire: `didascalia da riscrivere: in archivio c'è la descrizione originale di YouTube — «${r.body.slice(0, 120)}…»` }
        : {}),
    }
  })
}

/** Ritratti: solo giocatori con biografia e foto già pubblicate sul sito. */
async function bacinoGiocatori(soloNumeriUno = false) {
  const righe = await db`
    SELECT p.slug, p.first_name||' '||p.last_name AS nome, p.country_code, p.atp_peak_rank,
           p.photo_url, p.photo_credit,
           p.grand_slams, p.active_from, p.active_to,
           (SELECT count(*) FROM matches m WHERE m.winner_id = p.id) AS vinte,
           (SELECT count(*) FROM matches m WHERE m.loser_id  = p.id) AS perse,
           (SELECT count(*) FROM matches m WHERE m.winner_id = p.id AND m.round='F') AS titoli_archivio
    FROM players p
    WHERE p.bio_it IS NOT NULL AND p.photo_url IS NOT NULL
      ${soloNumeriUno ? db`AND p.atp_peak_rank = 1` : db``}
    ORDER BY p.grand_slams DESC NULLS LAST, p.atp_peak_rank ASC NULLS LAST`
  return righe
    .filter((r) => Number(r.vinte) + Number(r.perse) >= 20)
    .map((r) => {
      const v = Number(r.vinte)
      const p = Number(r.perse)
      const pct = Math.round((v / (v + p)) * 100)
      const titoli = Number(r.titoli_archivio)
      const rigaTitoli =
        titoli === 0 ? 'Nessuna finale Slam vinta in questi anni.'
        : titoli === 1 ? "Una finale Slam vinta, nell'archivio."
        : `${titoli} finali Slam vinte nell'archivio.`
      return {
        chiave: `player:${r.slug}`,
        tipo: 'player',
        slug: r.slug,
        vincitore: r.nome,
        ...fotoDi({ slug: r.slug, url: r.photo_url, cred: r.photo_credit, nome: r.nome }),
        titolo: r.nome,
        numero: `${v}-${p}`,
        sottotitolo: `Slam 1980–2002 · ${pct}% di vittorie`,
        didascalia: [
          `${r.nome}, nei Grandi Slam dal 1980 al 2002: ${v} vittorie, ${p} sconfitte.`,
          [rigaTitoli, r.atp_peak_rank === 1 ? 'Numero 1 del mondo.' : r.atp_peak_rank ? `Best ranking: n.${r.atp_peak_rank}.` : ''].filter(Boolean).join(' '),
          `Scheda completa e tutte le partite: link in bio → ${SITO}/giocatori/${r.slug}`,
        ].join('\n\n'),
      }
    })
}

/** Alterna elementi da più liste: [[a1,a2],[b1,b2]] → a1,b1,a2,b2. */
function intreccia(liste) {
  const out = []
  const max = Math.max(...liste.map((l) => l.length), 0)
  for (let i = 0; i < max; i++) {
    for (const l of liste) if (l[i]) out.push(l[i])
  }
  return out
}

// ── Pianificazione ──────────────────────────────────────────────────────

// Dal 18/12/2026 due uscite a settimana, le due rubriche più forti.
// «Fuori dal campo» e «Il ritratto» sono sospese: i bacini restano, basta
// rimettere qui le righe per riattivarle.
const SCHEMA = [
  { offset: 1, giorno: 'martedì',  ora: '19:30', rubrica: 'Il numero',  bacino: 'stat',  formato: '1x1' },
  { offset: 6, giorno: 'domenica', ora: '11:00', rubrica: 'La partita', bacino: 'match', formato: '4x5' },
  // { offset: 4, giorno: 'venerdì',  ora: '18:30', rubrica: 'Fuori dal campo', bacino: 'cultura', formato: '1x1' },
  // { offset: 6, giorno: 'domenica', ora: '11:00', rubrica: 'Il ritratto',     bacino: 'player',  formato: '4x5' },
]

// ── Interazione ─────────────────────────────────────────────────────────

/** Domande in chiusura di didascalia, a rotazione per rubrica. */
const DOMANDE = {
  match: [
    'Dove eravate quel giorno? Raccontatecelo nei commenti.',
    "L'avete vista in diretta? Con chi, e dove?",
    'Per chi tifavate, quel giorno?',
    'Qual è la prima immagine che vi torna in mente di questa partita?',
  ],
  stat: [
    'Ve lo ricordavate? Ditecelo nei commenti.',
    'Quale altro numero di quegli anni vi è rimasto in testa?',
    'Lo sapevate? Taggate chi se lo ricorda.',
  ],
  player: [
    'Qual è la sua partita che non dimenticate?',
    'Era il vostro giocatore? Raccontateci perché.',
  ],
}

const pagina = (p) => `https://${SITO}/${p.tipo === 'player' ? 'giocatori' : 'partite'}/${p.slug}`
const conUtm = (url, fonte, mezzo, campagna) =>
  `${url}?utm_source=${fonte}&utm_medium=${mezzo}&utm_campaign=${campagna}`

/** Storia del giorno: un adesivo per far rispondere, poi la card con il link. */
function storia(p) {
  const link = conUtm(pagina(p), 'instagram', 'story', p.data)
  if (p.tipo === 'match') return `Sondaggio «Chi la vinse?»: ${p.vincitore} / ${p.sconfitto}. Poi la card con adesivo link → ${link}`
  if (p.tipo === 'stat') return `Quiz «Indovinate il numero» (risposta: ${p.numero}). Poi la card con adesivo link → ${link}`
  return `Domanda aperta «${DOMANDE.player[0]}». Poi la card con adesivo link → ${link}`
}

function urlCard(post) {
  const p = new URLSearchParams()
  p.set('t', post.tipo)
  p.set('f', post.formato)
  p.set('k', post.rubrica.toUpperCase())
  if (post.numero)      p.set('n', post.numero)
  if (post.titolo)      p.set('h', post.titolo)
  if (post.sottotitolo) p.set('s', post.sottotitolo)
  if (post.tipo === 'match') {
    p.set('winner', post.vincitore)
    p.set('loser', post.sconfitto)
    // sigle per esteso: sulla card «RET» non lo capisce chi non segue il tennis
    p.set('score', post.punteggio.replace(/\bRET\b/, 'ritiro').replace(/\bW\/O\b/, 'a tavolino').replace(/\bDEF\b/, 'squalifica'))
    p.set('tourn', post.torneo)
    p.set('year', String(post.anno))
    p.set('round', post.turno)
  }
  if (post.foto) {
    p.set('foto', post.foto)
    p.set('cred', post.credFoto)
  }
  return `/api/social?${p.toString()}`
}

async function main() {
  fs.mkdirSync(CARTELLA, { recursive: true })

  const usati = !RESET && fs.existsSync(FILE_USATI)
    ? new Set(JSON.parse(fs.readFileSync(FILE_USATI, 'utf8')))
    : new Set()

  // una partita esce una volta sola, come statistica o come partita
  const partiteUscite = new Set()
  const libero = (x) => !usati.has(x.chiave) && !(x.slug && x.tipo !== 'player' && partiteUscite.has(x.slug))
  const TORNEI = ['Australian Open', 'Roland Garros', 'Wimbledon', 'US Open']
  const statPer = Object.fromEntries(
    await Promise.all(TORNEI.map(async (t) => [t, (await bacinoStat(t)).filter(libero)]))
  )
  const partite = (await bacinoPartite()).filter(libero)
  const numeriUno = (await bacinoGiocatori(true)).filter(libero)

  const settimane = []
  const fatti = []
  const conta = { match: 0, stat: 0, player: 0 }

  // la partita più nota del tema che non ripeta giocatori dei quattro post
  // precedenti; prima quelle in evidenza (video e scheda curata)
  function scegliPartita(filtro) {
    const occupati = new Set(fatti.slice(-4).flatMap((x) => [x.vincitore, x.sconfitto]))
    const coppia = (x) => [x.vincitore, x.sconfitto].sort().join('|')
    const coppieRecenti = new Set(fatti.filter((x) => x.tipo === 'match').slice(-4).map(coppia))
    const candidate = partite
      .filter((x) => libero(x) && x.foto && filtro(x))
      .sort((a, b) => Number(b.evidenza) - Number(a.evidenza) || b.richiamo - a.richiamo)
    const senzaGiocatori = (x) => !occupati.has(x.vincitore) && !occupati.has(x.sconfitto)
    return candidate.find((x) => senzaGiocatori(x) && !coppieRecenti.has(coppia(x)))
      ?? candidate.find((x) => !coppieRecenti.has(coppia(x)))
      ?? candidate[0]
  }

  for (let s = 0; s < SETTIMANE; s++) {
    const lunedi = giorno(DA, s * 7)
    const tema = temaDi(lunedi)
    const post = []
    for (const voce of SCHEMA) {
      let contenuto, rubrica = voce.rubrica, formato = voce.formato
      if (tema === 'numeri uno') {
        if (voce.bacino === 'stat') {
          // martedì di novembre: il ritratto di un numero uno
          contenuto = numeriUno.find(libero)
          rubrica = 'Il numero uno'
          formato = '4x5'
        } else {
          // domenica: una sua partita, la più nota tra quelle vinte
          const n1 = [...fatti].reverse().find((x) => x.tipo === 'player')
          contenuto = scegliPartita((x) => n1 && x.vincitore === n1.titolo)
        }
      } else if (voce.bacino === 'stat') {
        // nessuna card senza foto: si salta la statistica di chi non ne ha una
        contenuto = statPer[tema].find((x) => libero(x) && x.foto)
      } else {
        contenuto = scegliPartita((x) => x.torneo === tema)
      }
      // scambi decisi a mano: al posto di un contenuto ne esce un altro dello
      // stesso bacino, e il primo slitta più avanti
      const altro = contenuto && SCAMBI[contenuto.chiave]
      if (altro) {
        const bacino = contenuto.tipo === 'stat' ? statPer[tema] : partite
        contenuto = bacino.find((x) => x.chiave === altro && libero(x)) ?? contenuto
      }
      if (!contenuto) {
        console.warn(`[avviso] settimana ${s + 1} (${tema}): nessun contenuto libero per ${rubrica}`)
        continue
      }
      usati.add(contenuto.chiave)
      if (contenuto.tipo !== 'player') partiteUscite.add(contenuto.slug)
      const p = {
        data: giorno(lunedi, voce.offset),
        giorno: voce.giorno,
        ora: voce.ora,
        rubrica,
        formato,
        tema,
        ...contenuto,
        hashtag: tag(contenuto.tipo, contenuto.anno, contenuto.torneo),
      }
      const scritto = TESTI[p.chiave]
      if (scritto) {
        if (scritto.titolo && p.tipo === 'stat') p.titolo = scritto.titolo
        // foto scelta a mano (giocatore diverso dal protagonista, se più adatto)
        if (scritto.foto) {
          const f = fotoEpoca(scritto.foto.slug)
          if (f) Object.assign(p, { foto: f.foto, fotoNome: scritto.foto.nome, credFoto: `${scritto.foto.nome} · ${f.credito}`.slice(0, 140) })
        }
        const righe = RIGHE_LINK[p.tipo]
        const riga = righe[giroLink[p.tipo]++ % righe.length].replace('{u}', pagina(p).replace('https://', ''))
        p.didascalia = `${scritto.testo}\n\n${riga}`
      }
      const domande = DOMANDE[p.tipo]
      const domandaGirata = domande[conta[p.tipo]++ % domande.length]
      p.domanda = scritto?.domanda ?? domandaGirata
      const crediti = p.foto ? `Foto: ${p.credFoto}.` : ''
      const base = p.didascalia
      p.didascalia = [base, p.domanda, crediti].filter(Boolean).join('\n\n')
      // su Facebook i link nel testo sono cliccabili: al posto di «link in bio» l'indirizzo vero
      p.didascaliaFacebook = [
        base.replace(/[Ll]ink in bio → \S+/, conUtm(pagina(p), 'facebook', 'social', p.data)),
        p.domanda, crediti,
      ].filter(Boolean).join('\n\n')
      p.linkBio = conUtm(pagina(p), 'instagram', 'bio', p.data)
      p.storia = storia(p)
      p.card = urlCard(p)
      post.push(p)
      fatti.push(p)
    }
    settimane.push({ numero: s + 1, lunedi, tema, post })
  }

  fs.writeFileSync(FILE_USATI, JSON.stringify([...usati], null, 1), 'utf8')
  fs.writeFileSync(
    path.join(CARTELLA, 'calendario.json'),
    JSON.stringify({ generato: new Date().toISOString(), da: DA, settimane }, null, 1),
    'utf8'
  )
  // BOM: il calendario si apre e si copia a mano su Windows, e senza marcatore
  // gli editor che assumono ANSI mostrano le accentate come caratteri strani
  fs.writeFileSync(path.join(CARTELLA, 'calendario.md'), '﻿' + markdown(settimane), 'utf8')

  const totale = settimane.reduce((n, s) => n + s.post.length, 0)
  console.log(`Calendario generato: ${settimane.length} settimane, ${totale} post.`)
  console.log(`  social/calendario.md   — didascalie pronte`)
  console.log(`  social/calendario.json — input per genera_card_social.mjs`)
}

function markdown(settimane) {
  const righe = [
    '# Calendario social — Stopvolley',
    '',
    `Generato il ${new Date().toISOString().slice(0, 10)} da \`database/genera_calendario_social.mjs\`.`,
    'Ogni didascalia usa solo dati presenti in archivio. Dove serve una rifinitura umana è segnalato.',
    '',
  ]
  for (const s of settimane) {
    righe.push(`## Settimana ${s.numero} — dal ${s.lunedi} · ${s.tema}`, '')
    for (const p of s.post) {
      righe.push(`### ${p.data} · ${p.giorno} ${p.ora} · ${p.rubrica}`)
      righe.push('')
      righe.push(`**Card**: \`${p.card}\` (${p.formato})`)
      righe.push('')
      righe.push('```')
      righe.push(p.didascalia)
      righe.push('')
      righe.push(p.hashtag)
      righe.push('```')
      righe.push('', '**Facebook** (link cliccabile):', '', '```', p.didascaliaFacebook, '', p.hashtag, '```')
      righe.push('', `**Link in bio** (Instagram, da mettere in cima quel giorno): ${p.linkBio}`)
      righe.push('', `**Storia**: ${p.storia}`)
      if (p.daRifinire) righe.push('', `> Da rifinire: ${p.daRifinire}`)
      righe.push('')
    }
  }
  return righe.join('\n')
}

try {
  await main()
} finally {
  await db.end()
}
