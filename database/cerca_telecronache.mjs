/**
 * cerca_telecronache.mjs
 *
 * Ricerca «al contrario» delle telecronache italiane (Rino Tommasi, Gianni
 * Clerici): invece di una ricerca per partita (fetch_youtube.mjs, solo partite
 * in evidenza e già con video), si cercano su YouTube i video con la loro voce
 * per Slam, anno e giocatore, e poi si abbinano alle partite dell'archivio.
 *
 * Abbinamento (prudente: meglio un video in meno che uno sbagliato):
 *   - titolo o descrizione con Tommasi / Clerici / telecronaca italiana / Tele+
 *   - nel titolo i cognomi di entrambi i giocatori e un solo anno, quello giusto
 *   - se il titolo nomina uno Slam deve essere quello della partita; se i due
 *     si sono affrontati più volte quell'anno negli Slam, il titolo deve dire quale
 *   - video pubblico e incorporabile (videos.list)
 *   - né il video né la partita hanno già una telecronaca assegnata
 *
 * Quota YouTube: ogni search.list costa 100 unità (10.000 al giorno), le
 * videos.list 1 unità ogni 50 video. Con le ricerche qui sotto ~5.500 unità.
 *
 * Uso (sul server, dove ci sono la chiave e il database):
 *   node --env-file=.env.local database/cerca_telecronache.mjs            # solo resoconto
 *   node --env-file=.env.local database/cerca_telecronache.mjs --applica  # scrive gli abbinamenti
 *   … --cache   riusa i video dell'ultima ricerca (file CACHE), senza quota
 *
 * Si scrivono solo i video in cui Tommasi o Clerici sono nominati: «telecronaca
 * italiana» da sola non basta (ci sono anche Scanagatta, Lombardi, la RAI…).
 * Con --anche-parziali si accettano i video divisi in parti («2/3»).
 */
import postgres from 'postgres'
import fs from 'node:fs'

const APPLICA = process.argv.includes('--applica')
const DA_CACHE = process.argv.includes('--cache')
const ANCHE_PARZIALI = process.argv.includes('--anche-parziali')
const CACHE = process.env.TELECRONACHE_CACHE || '/home/users/tennis/files/logs/telecronache-youtube.json'
const KEY = process.env.YOUTUBE_API_KEY
if (!KEY || !process.env.DATABASE_URL) {
  console.error('Mancano YOUTUBE_API_KEY o DATABASE_URL')
  process.exit(1)
}
const db = postgres(process.env.DATABASE_URL, { max: 1 })

const ITALIANO = /\b(tommasi|clerici|tele\s*\+|tele\s*piu|telepiù|telecronaca|commento italiano|in italiano)\b/i
const SLAM = {
  'Australian Open': /australian\s*open|melbourne|kooyong|flinders/i,
  'Roland Garros': /roland[- ]?garros|french\s*open|parigi|\bparis\b/i,
  'Wimbledon': /wimbledon/i,
  'US Open': /\bus\s*open|u\.s\.?\s*open|flushing/i,
}
const ALTRI_TORNEI = /\b(masters|coppa davis|davis cup|roma|internazionali|monte[- ]?carlo|barcellona|barcelona|amburgo|hamburg|indian wells|miami|key biscayne|cincinnati|stoccarda|stuttgart|bercy|olimpiadi|olympic|grand slam cup|atp finals|esibizione|exhibition)\b/i

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

async function yt(percorso, parametri) {
  const q = new URLSearchParams({ ...parametri, key: KEY })
  for (let tentativo = 0; ; tentativo++) {
    const res = await fetch(`https://www.googleapis.com/youtube/v3/${percorso}?${q}`, { signal: AbortSignal.timeout(15000) })
    const d = await res.json()
    if (!d.error) return d
    const motivo = d.error.errors?.[0]?.reason
    if (['quotaExceeded', 'dailyLimitExceeded'].includes(motivo)) throw new Error('quota YouTube esaurita per oggi')
    if (tentativo < 3) { await sleep(1500 * (tentativo + 1)); continue }
    throw new Error(`${d.error.message} (${motivo ?? d.error.code})`)
  }
}

// ── 1. Ricerche ───────────────────────────────────────────────────────────
const GIOCATORI = ['Sampras', 'Agassi', 'Becker', 'Edberg', 'Lendl', 'McEnroe', 'Borg', 'Connors', 'Wilander',
  'Courier', 'Ivanisevic', 'Chang', 'Muster', 'Kuerten', 'Rafter', 'Kafelnikov', 'Krajicek', 'Stich',
  'Camporese', 'Cane', 'Panatta', 'Gaudenzi', 'Furlan', 'Pescosolido', 'Noah', 'Mecir', 'Cash', 'Safin', 'Hewitt', 'Federer']
const ricerche = [
  'Tommasi Clerici telecronaca tennis',
  'telecronaca Tommasi Clerici finale',
  'Rino Tommasi Gianni Clerici partita completa',
  'Tele+ tennis Tommasi Clerici',
  ...Object.keys(SLAM).map((s) => `Tommasi Clerici ${s}`),
  ...Object.keys(SLAM).map((s) => `telecronaca italiana ${s} finale`),
  ...GIOCATORI.map((g) => `Tommasi Clerici ${g}`),
  ...['anni 80', '1990', '1992', '1994', '1996', '1998', '2000'].map((a) => `Tommasi Clerici tennis ${a}`),
]

let video = new Map()
let usate = 0
if (DA_CACHE && fs.existsSync(CACHE)) {
  video = new Map(JSON.parse(fs.readFileSync(CACHE, 'utf8')).map((v) => [v.id, v]))
  console.log(`Video dalla ricerca precedente (${CACHE}): ${video.size}`)
} else console.log(`Ricerche su YouTube: ${ricerche.length}`)
for (const q of DA_CACHE && video.size ? [] : ricerche) {
  try {
    const d = await yt('search', { part: 'snippet', q, type: 'video', maxResults: '50', relevanceLanguage: 'it' })
    usate += 100
    for (const it of d.items ?? []) {
      const id = it.id?.videoId
      if (id && !video.has(id)) {
        video.set(id, { id, titolo: it.snippet.title, desc: it.snippet.description ?? '', canale: it.snippet.channelTitle })
      }
    }
  } catch (e) {
    console.error(`  ricerca «${q}»: ${e.message}`)
    if (/quota/.test(e.message)) break
  }
  await sleep(300)
}
if (!DA_CACHE) fs.writeFileSync(CACHE, JSON.stringify([...video.values()]), 'utf8')
const italiani = [...video.values()].filter((v) => ITALIANO.test(`${v.titolo} ${v.desc}`))
console.log(`Video trovati: ${video.size}, con indizi di telecronaca italiana: ${italiani.length}`)

// ── 2. Abbinamento alle partite ───────────────────────────────────────────
const partite = await db`
  SELECT m.id, m.slug, m.year, m.round, m.youtube_tommasi_id,
         w.last_name AS w, l.last_name AS l, t.name AS torneo
  FROM matches m
  JOIN players w ON w.id = m.winner_id
  JOIN players l ON l.id = m.loser_id
  JOIN tournaments t ON t.id = m.tournament_id`
const giaUsati = new Set(partite.map((p) => p.youtube_tommasi_id).filter(Boolean))
const perAnno = new Map()
for (const p of partite) {
  if (!perAnno.has(p.year)) perAnno.set(p.year, [])
  perAnno.get(p.year).push(p)
}

const TURNI = { F: /\bfinal[ei]?\b/i, SF: /semi[- ]?final[ei]?/i, QF: /quart[io]|quarter/i }
const abbinati = []
const scartati = { giaAssegnato: 0, nessunaPartita: 0, ambigui: 0, altroTorneo: 0, anni: 0 }

for (const v of italiani) {
  if (giaUsati.has(v.id)) { scartati.giaAssegnato++; continue }
  const t = norm(v.titolo)
  if (ALTRI_TORNEI.test(t)) { scartati.altroTorneo++; continue }
  const anni = [...new Set(t.match(/\b(19[89]\d|200[0-2])\b/g) ?? [])]
  if (anni.length !== 1) { scartati.anni++; continue }
  const anno = Number(anni[0])
  const slamNelTitolo = Object.entries(SLAM).filter(([, re]) => re.test(t)).map(([n]) => n)
  let candidate = (perAnno.get(anno) ?? []).filter((p) => t.includes(norm(p.w)) && t.includes(norm(p.l)))
  if (slamNelTitolo.length) candidate = candidate.filter((p) => slamNelTitolo.includes(p.torneo))
  if (candidate.length > 1) {
    const perTurno = candidate.filter((p) => TURNI[p.round]?.test(t))
    if (perTurno.length === 1) candidate = perTurno
  }
  if (candidate.length === 0) { scartati.nessunaPartita++; continue }
  if (candidate.length > 1) { scartati.ambigui++; continue }
  abbinati.push({ video: v, partita: candidate[0] })
}

// un video per partita, una partita per video; niente partite già con telecronaca
const visti = new Set()
// chi commenta e se è solo una parte della partita
for (const a of abbinati) {
  const tutto = `${a.video.titolo} ${a.video.desc}`
  a.voci = [/tommasi/i.test(tutto) && 'Tommasi', /clerici/i.test(tutto) && 'Clerici'].filter(Boolean)
  const parte = a.video.titolo.match(/\(?\b(\d)\s*\/\s*(\d)\b\)?/)
  a.parte = parte && parte[2] !== '1' ? `${parte[1]}/${parte[2]}` : null
}
// sul sito il blocco si chiama «Tommasi · Clerici»: servono tutti e due
// (con --anche-solo-tommasi basta uno dei due)
const SOLO_UNO = process.argv.includes('--anche-solo-tommasi')
const esclusi = abbinati.filter((a) => a.voci.length < (SOLO_UNO ? 1 : 2) || (a.parte && !ANCHE_PARZIALI))
const nuovi = abbinati.filter((a) => !esclusi.includes(a)).filter(({ partita: p }) => {
  if (p.youtube_tommasi_id || visti.has(p.id)) return false
  visti.add(p.id)
  return true
})

// ── 3. Video pubblici e incorporabili ─────────────────────────────────────
const validi = []
for (let i = 0; i < nuovi.length; i += 50) {
  const blocco = nuovi.slice(i, i + 50)
  const d = await yt('videos', { part: 'status', id: blocco.map((x) => x.video.id).join(',') })
  usate += 1
  const ok = new Set((d.items ?? []).filter((x) => x.status?.privacyStatus === 'public' && x.status?.embeddable).map((x) => x.id))
  validi.push(...blocco.filter((x) => ok.has(x.video.id)))
}

console.log(`\nScartati: ${JSON.stringify(scartati)}`)
console.log(`Nuove telecronache abbinate: ${validi.length} (non incorporabili o private: ${nuovi.length - validi.length})\n`)
for (const { video: v, partita: p, voci } of validi.sort((a, b) => a.partita.year - b.partita.year)) {
  console.log(`  ${p.year} ${p.torneo} ${p.round} ${p.w}–${p.l}  [${voci.join(' + ')}]  ←  «${v.titolo}»`)
}
console.log(`\nEsclusi (${esclusi.length}): senza la coppia Tommasi e Clerici, o solo una parte della partita`)
for (const { video: v, partita: p, voci, parte } of esclusi) {
  console.log(`  ${p.year} ${p.torneo} ${p.round} ${p.w}–${p.l}  [${voci.join(' + ') || 'altre voci'}${parte ? `, parte ${parte}` : ''}]  «${v.titolo}»`)
}

if (APPLICA && validi.length) {
  for (const { video: v, partita: p } of validi) {
    await db`
      UPDATE matches
      SET youtube_tommasi_id = ${v.id}, youtube_tommasi_channel = ${v.canale}, youtube_tommasi_searched_at = NOW()
      WHERE id = ${p.id} AND youtube_tommasi_id IS NULL`
  }
  console.log(`\nScritte ${validi.length} telecronache nel database.`)
} else if (validi.length) {
  console.log('\nSolo resoconto: rilancia con --applica per scriverle.')
}
console.log(`Quota YouTube usata: circa ${usate} unità su 10.000.`)
await db.end()
