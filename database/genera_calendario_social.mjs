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
const SETTIMANE = parseInt(arg('settimane', '8'), 10)
const DA = arg('da', prossimoLunedi())
const RESET = argv.includes('--reset')
// Tema stagionale: per le prime N settimane si pesca solo dal torneo indicato
// (es. --tema "Australian Open" --settimane-tema 3 a ridosso del torneo vero).
const TEMA = arg('tema', '')
const SETTIMANE_TEMA = parseInt(arg('settimane-tema', '0'), 10)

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
  player: ['#TennisLegends', '#Tennis80s'],
}

// il decennio segue l'anno del contenuto: una finale del 1984 non è #Tennis90s
const decennio = (anno) => (anno ? [`#Tennis${String(Math.floor(anno / 10) * 10).slice(2)}s`] : [])
const tag = (tipo, anno) =>
  [...new Set([...HASHTAG.base, ...decennio(anno), ...(HASHTAG[tipo] ?? [])])].join(' ')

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
              l.first_name||' '||l.last_name AS sconfitto, t.name AS torneo
       FROM matches m JOIN players w ON w.id=m.winner_id JOIN players l ON l.id=m.loser_id
       JOIN tournaments t ON t.id=m.tournament_id
       WHERE m.w_ace IS NOT NULL ${filtro} ORDER BY m.w_ace DESC LIMIT 12`,
    db`SELECT m.slug, m.year, m.round, m.score, m.duration_min AS valore,
              w.first_name||' '||w.last_name AS vincitore,
              l.first_name||' '||l.last_name AS sconfitto, t.name AS torneo
       FROM matches m JOIN players w ON w.id=m.winner_id JOIN players l ON l.id=m.loser_id
       JOIN tournaments t ON t.id=m.tournament_id
       WHERE m.duration_min IS NOT NULL ${filtro} ORDER BY m.duration_min DESC LIMIT 12`,
    db`SELECT m.slug, m.year, m.round, m.score, m.w_bpSaved AS valore, m.w_bpFaced AS su,
              w.first_name||' '||w.last_name AS vincitore,
              l.first_name||' '||l.last_name AS sconfitto, t.name AS torneo
       FROM matches m JOIN players w ON w.id=m.winner_id JOIN players l ON l.id=m.loser_id
       JOIN tournaments t ON t.id=m.tournament_id
       WHERE m.w_bpSaved IS NOT NULL ${filtro} ORDER BY m.w_bpSaved DESC LIMIT 12`,
    db`SELECT m.slug, m.year, m.round, m.score, m.winner_rank AS valore, m.loser_rank AS su,
              w.first_name||' '||w.last_name AS vincitore,
              l.first_name||' '||l.last_name AS sconfitto, t.name AS torneo
       FROM matches m JOIN players w ON w.id=m.winner_id JOIN players l ON l.id=m.loser_id
       JOIN tournaments t ON t.id=m.tournament_id
       WHERE m.winner_rank > 80 AND m.loser_rank <= 5 ${filtro}
       ORDER BY m.winner_rank DESC LIMIT 12`,
    db`SELECT m.slug, m.year, m.round, m.score, m.l_ace AS valore,
              w.first_name||' '||w.last_name AS vincitore,
              l.first_name||' '||l.last_name AS sconfitto, t.name AS torneo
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
           t.name AS torneo,
           COALESCE(w.grand_slams,0) + COALESCE(l.grand_slams,0) AS richiamo
    FROM matches m
    JOIN players w ON w.id=m.winner_id
    JOIN players l ON l.id=m.loser_id
    JOIN tournaments t ON t.id=m.tournament_id
    WHERE m.featured AND m.youtube_video_id IS NOT NULL
    ORDER BY richiamo DESC, m.year`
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
async function bacinoGiocatori() {
  const righe = await db`
    SELECT p.slug, p.first_name||' '||p.last_name AS nome, p.country_code, p.atp_peak_rank,
           p.grand_slams, p.active_from, p.active_to,
           (SELECT count(*) FROM matches m WHERE m.winner_id = p.id) AS vinte,
           (SELECT count(*) FROM matches m WHERE m.loser_id  = p.id) AS perse,
           (SELECT count(*) FROM matches m WHERE m.winner_id = p.id AND m.round='F') AS titoli_archivio
    FROM players p
    WHERE p.bio_it IS NOT NULL AND p.photo_url IS NOT NULL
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
        titolo: r.nome,
        numero: `${v}-${p}`,
        sottotitolo: `Slam 1980–2002 · ${pct}% di vittorie`,
        didascalia: [
          `${r.nome}, nei Grandi Slam dal 1980 al 2002: ${v} vittorie, ${p} sconfitte.`,
          [rigaTitoli, r.atp_peak_rank ? `Best ranking: n.${r.atp_peak_rank}.` : ''].filter(Boolean).join(' '),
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
    p.set('score', post.punteggio)
    p.set('tourn', post.torneo)
    p.set('year', String(post.anno))
    p.set('round', post.turno)
  }
  return `/api/social?${p.toString()}`
}

async function main() {
  fs.mkdirSync(CARTELLA, { recursive: true })

  const usati = !RESET && fs.existsSync(FILE_USATI)
    ? new Set(JSON.parse(fs.readFileSync(FILE_USATI, 'utf8')))
    : new Set()

  const bacini = {
    statTema: TEMA ? (await bacinoStat(TEMA)).filter((x) => !usati.has(x.chiave)) : [],
    stat:    (await bacinoStat()).filter((x) => !usati.has(x.chiave)),
    match:   (await bacinoPartite()).filter((x) => !usati.has(x.chiave)),
    cultura: (await bacinoCultura()).filter((x) => !usati.has(x.chiave)),
    player:  (await bacinoGiocatori()).filter((x) => !usati.has(x.chiave)),
  }

  for (const [nome, lista] of Object.entries(bacini)) {
    if (!SCHEMA.some((v) => v.bacino === nome)) continue
    if (nome === 'statTema') continue
    if (lista.length < SETTIMANE) {
      console.warn(`[avviso] bacino "${nome}": ${lista.length} contenuti liberi per ${SETTIMANE} settimane richieste`)
    }
  }

  const settimane = []
  const fatti = []
  for (let s = 0; s < SETTIMANE; s++) {
    const lunedi = giorno(DA, s * 7)
    const post = []
    for (const voce of SCHEMA) {
      const inTema = TEMA && s < SETTIMANE_TEMA
      // nelle settimane a tema le statistiche vengono dai primati del torneo
      const lista = inTema && voce.bacino === 'stat' ? bacini.statTema : bacini[voce.bacino]
      // una stessa partita può stare in più bacini: si salta ciò che è già uscito
      while (lista.length && usati.has(lista[0].chiave)) lista.shift()
      let iTema = -1
      if (inTema && voce.bacino === 'match') {
        // partite a tema: la più nota del torneo che non ripeta giocatori dei
        // tre post precedenti né delle partite a tema già uscite
        const occupati = new Set([
          ...fatti.slice(-3).flatMap((x) => [x.vincitore, x.sconfitto]),
          ...fatti.filter((x) => x.tipo === 'match' && x.torneo === TEMA).flatMap((x) => [x.vincitore, x.sconfitto]),
        ])
        const candidate = lista
          .map((x, i) => ({ x, i }))
          .filter(({ x }) => x.torneo === TEMA && !usati.has(x.chiave))
          .sort((a, b) => b.x.richiamo - a.x.richiamo)
        const libera = candidate.find(({ x }) => !occupati.has(x.vincitore) && !occupati.has(x.sconfitto))
        iTema = (libera ?? candidate[0])?.i ?? -1
      } else if (inTema) {
        iTema = lista.findIndex((x) => x.torneo === TEMA && !usati.has(x.chiave))
      }
      if (inTema && iTema < 0) console.warn(`[avviso] nessun contenuto "${TEMA}" libero per ${voce.rubrica}, settimana ${s + 1}`)
      const contenuto = iTema >= 0 ? lista.splice(iTema, 1)[0] : lista.shift()
      if (!contenuto) continue
      usati.add(contenuto.chiave)
      const p = {
        data: giorno(lunedi, voce.offset),
        giorno: voce.giorno,
        ora: voce.ora,
        rubrica: voce.rubrica,
        formato: voce.formato,
        ...contenuto,
        hashtag: tag(contenuto.tipo, contenuto.anno),
      }
      p.card = urlCard(p)
      post.push(p)
      fatti.push(p)
    }
    settimane.push({ numero: s + 1, lunedi, post })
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
    '# Calendario Instagram — Stopvolley',
    '',
    `Generato il ${new Date().toISOString().slice(0, 10)} da \`database/genera_calendario_social.mjs\`.`,
    'Ogni didascalia usa solo dati presenti in archivio. Dove serve una rifinitura umana è segnalato.',
    '',
  ]
  for (const s of settimane) {
    righe.push(`## Settimana ${s.numero} — dal ${s.lunedi}${TEMA && s.numero <= SETTIMANE_TEMA ? ` · tema ${TEMA}` : ''}`, '')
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
