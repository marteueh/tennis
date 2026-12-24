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
 *   … --ampia   ricerche per Slam e anno (1980-2002): ~9.300 unità, un giorno di quota
 *   … --mail    manda resoconto ed elenco dei dubbi a NEWSLETTER_ADMIN_EMAIL (Brevo)
 * I video trovati si aggiungono sempre a quelli delle ricerche precedenti (CACHE).
 *
 * Si scrivono solo i video in cui Tommasi e Clerici sono nominati: «telecronaca
 * italiana» da sola non basta (ci sono anche Scanagatta, Lombardi, la RAI…).
 * Le partite divise in più video («2/3») si salvano con tutte le parti trovate.
 * I video che non nominano lo Slam (né nel titolo né nella descrizione) non si
 * scrivono: finiscono in una pagina HTML da controllare a mano (DUBBI), e quelli
 * giusti si aggiungono con --conferma <videoId>,<videoId>.
 */
import postgres from 'postgres'
import fs from 'node:fs'

const APPLICA = process.argv.includes('--applica')
const AMPIA = process.argv.includes('--ampia')
const MAIL = process.argv.includes('--mail')
// il resoconto si tiene anche in memoria, per la mail
const resoconto = []
for (const k of ['log', 'error']) {
  const orig = console[k].bind(console)
  console[k] = (...a) => { resoconto.push(a.join(' ')); orig(...a) }
}
const DA_CACHE = process.argv.includes('--cache')
const CACHE = process.env.TELECRONACHE_CACHE || '/home/users/tennis/files/logs/telecronache-youtube.json'
const DUBBI = process.env.TELECRONACHE_DUBBI || '/home/users/tennis/files/logs/telecronache-da-verificare.html'
// sul sito il blocco si chiama «Tommasi · Clerici»: servono tutti e due (con --anche-solo-tommasi basta uno)
const SOLO_UNO = process.argv.includes('--anche-solo-tommasi')
// --conferma id1,id2: video dei dubbi controllati a mano e giudicati giusti
const CONFERMATI = new Set((() => { const i = process.argv.indexOf('--conferma'); return i >= 0 ? process.argv[i + 1].split(',') : [] })())
const KEY = process.env.YOUTUBE_API_KEY
if (!KEY || !process.env.DATABASE_URL) {
  console.error('Mancano YOUTUBE_API_KEY o DATABASE_URL')
  process.exit(1)
}
const db = postgres(process.env.DATABASE_URL, { max: 1 })

const ITALIANO = /\b(tommasi|clerici|tele\s*\+|tele\s*piu|telepiù|telecronaca|commento italiano|in italiano)\b/i
const SLAM = {
  'Australian Open': /australian\s*open|melbourne|kooyong|flinders|\bao\s*(19|20)?\d\d\b/i,
  'Roland Garros': /roland[- ]?garros|french\s*open|parigi|\bparis\b/i,
  'Wimbledon': /wimbledon/i,
  'US Open': /\bus\s*open|u\.s\.?\s*open|flushing|\buso\s*(19|20)?\d\d\b/i,
}
const ALTRI_TORNEI = /\b(masters?|nabisco|coppa davis|davis cup|roma|internazionali|monte[- ]?carlo|barcellona|barcelona|amburgo|hamburg|indian wells|miami|key biscayne|cincinnati|stoccarda|stuttgart|bercy|olimpiadi|olympic|grand slam cup|atp finals|esibizione|exhibition|los angeles|washington|indianapolis|queen'?s|halle|rotterdam|milano|milan|firenze|bologna|palermo|san marino|tokyo|stoccolma|stockholm|basilea|basel|vienna|lione|lyon|philadelphia|memphis|dubai|doha|kitzbuhel|gstaad|umag|toronto|montreal|canada|madrid|essen|munich|monaco|wct|dallas|compaq|world team cup|hopman|antwerp|anversa|sydney|adelaide|auckland|marsiglia|marseille|san jose|scottsdale|atlanta|long island|new haven|boston)\b/i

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
const ANNI = Array.from({ length: 23 }, (_, i) => 1980 + i)
const ricerche = AMPIA ? Object.keys(SLAM).flatMap((s) => ANNI.map((a) => `Tommasi Clerici ${s} ${a}`)) : [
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
if (fs.existsSync(CACHE)) {
  video = new Map(JSON.parse(fs.readFileSync(CACHE, 'utf8')).map((v) => [v.id, v]))
  console.log(`Video dalle ricerche precedenti: ${video.size}`)
}
const primaDellaRicerca = video.size
if (!DA_CACHE) console.log(`Ricerche su YouTube: ${ricerche.length}`)
for (const q of DA_CACHE ? [] : ricerche) {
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
if (!DA_CACHE) {
  fs.writeFileSync(CACHE, JSON.stringify([...video.values()]), 'utf8')
  console.log(`Video nuovi trovati da questa ricerca: ${video.size - primaDellaRicerca}`)
}

// ── 2. Le telecronache già in archivio ─────────────────────────────────────
const partite = await db`
  SELECT m.id, m.slug, m.year, m.round, m.youtube_tommasi_id, m.youtube_tommasi_parti,
         w.last_name AS w, l.last_name AS l, t.name AS torneo
  FROM matches m
  JOIN players w ON w.id = m.winner_id
  JOIN players l ON l.id = m.loser_id
  JOIN tournaments t ON t.id = m.tournament_id`
const nome = (p) => `${p.year} ${p.torneo} ${p.round} ${p.w}–${p.l}`
// titolo e descrizione dei video già assegnati: entrano nell'abbinamento come gli
// altri (così si completano le parti) e si scoprono quelli sulla partita sbagliata
const conVideo = partite.filter((p) => p.youtube_tommasi_id)
const titoloEsistente = new Map()
for (let i = 0; i < conVideo.length; i += 50) {
  const ids = [...new Set(conVideo.slice(i, i + 50).flatMap((p) => [p.youtube_tommasi_id, ...(p.youtube_tommasi_parti ?? []).map((x) => x.id)]))]
  const d = await yt('videos', { part: 'snippet', id: ids.join(',') })
  usate += 1
  for (const x of d.items ?? []) {
    titoloEsistente.set(x.id, x.snippet.title)
    video.set(x.id, { id: x.id, titolo: x.snippet.title, desc: x.snippet.description ?? '', canale: x.snippet.channelTitle })
  }
}
const sbagliate = []   // video che nominano un altro Slam o un altro anno
const sparite = []     // video non più su YouTube
for (const p of conVideo) {
  const titolo = titoloEsistente.get(p.youtube_tommasi_id)
  if (!titolo) { sparite.push(p); continue }
  const t = norm(titolo)
  const slam = Object.entries(SLAM).filter(([, re]) => re.test(t)).map(([n]) => n)
  const anni = t.match(/\b(19[89]\d|200[0-2])\b/g) ?? []
  if ((slam.length && !slam.includes(p.torneo)) || (anni.length && !anni.includes(String(p.year)))) sbagliate.push({ partita: p, titolo })
}
const daTogliere = new Set(sbagliate.map((x) => x.partita.id))
for (const p of partite) if (daTogliere.has(p.id)) { p.youtube_tommasi_id = null; p.youtube_tommasi_parti = null }

const italiani = [...video.values()].filter((v) => ITALIANO.test(`${v.titolo} ${v.desc}`))
console.log(`Video trovati: ${video.size}, con indizi di telecronaca italiana: ${italiani.length}`)

const perAnno = new Map()
for (const p of partite) {
  if (!perAnno.has(p.year)) perAnno.set(p.year, [])
  perAnno.get(p.year).push(p)
}
const partitaDelVideo = new Map()
for (const p of partite) {
  if (p.youtube_tommasi_id) partitaDelVideo.set(p.youtube_tommasi_id, p.id)
  for (const x of p.youtube_tommasi_parti ?? []) partitaDelVideo.set(x.id, p.id)
}

const TURNI = { F: /\bfinal[ei]?\b/i, SF: /semi[- ]?final[ei]?/i, QF: /quart[io]|quarter/i }
const scartati = { altroTorneo: 0, anni: 0, nessunaPartita: 0, voci: 0, giaAltrove: 0 }
const accettati = []   // { video, partita, parte }
const dubbi = []       // { video, candidate, motivo, parte }

function leggiParte(titolo) {
  const a = titolo.match(/\(?\b(\d{1,2})\s*\/\s*(\d{1,2})\b\)?/)
  if (a && Number(a[2]) > 1 && Number(a[1]) <= Number(a[2])) return { n: Number(a[1]), di: Number(a[2]) }
  const b = titolo.match(/\b(?:parte|part|pt\.?)\s*(\d{1,2})\b/i)
  if (b) return { n: Number(b[1]), di: null }
  return null
}

for (const v of italiani) {
  const t = norm(v.titolo)
  const d = norm(v.desc)
  if (ALTRI_TORNEI.test(t)) { scartati.altroTorneo++; continue }
  const anni = [...new Set(t.match(/\b(19[89]\d|200[0-2])\b/g) ?? [])]
  if (anni.length !== 1) { scartati.anni++; continue }
  const anno = Number(anni[0])
  const tutto = `${v.titolo} ${v.desc}`
  const voci = [/tommasi/i.test(tutto) && 'Tommasi', /clerici/i.test(tutto) && 'Clerici'].filter(Boolean)
  if (voci.length < (SOLO_UNO ? 1 : 2)) { scartati.voci++; continue }

  let candidate = (perAnno.get(anno) ?? []).filter((p) => t.includes(norm(p.w)) && t.includes(norm(p.l)))
  if (candidate.length === 0) { scartati.nessunaPartita++; continue }
  // lo Slam si cerca nel titolo e poi nella descrizione
  const slamTitolo = Object.entries(SLAM).filter(([, re]) => re.test(t)).map(([n]) => n)
  const slamDesc = Object.entries(SLAM).filter(([, re]) => re.test(d)).map(([n]) => n)
  const slam = slamTitolo.length ? slamTitolo : slamDesc.length === 1 ? slamDesc : []
  if (slam.length) candidate = candidate.filter((p) => slam.includes(p.torneo))
  if (candidate.length > 1) {
    const perTurno = candidate.filter((p) => TURNI[p.round]?.test(t))
    if (perTurno.length === 1) candidate = perTurno
  }
  if (candidate.length === 0) { scartati.nessunaPartita++; continue }
  const parte = leggiParte(v.titolo)
  const giaDi = partitaDelVideo.get(v.id)
  if (giaDi && !candidate.some((p) => p.id === giaDi)) { scartati.giaAltrove++; continue }

  const confermato = CONFERMATI.has(v.id) && candidate.length === 1
  if (!slam.length && !confermato) dubbi.push({ video: v, candidate, voci, parte, motivo: 'nessuno Slam nominato nel titolo o nella descrizione' })
  else if (candidate.length > 1) dubbi.push({ video: v, candidate, voci, parte, motivo: 'più partite possibili tra gli stessi giocatori' })
  else accettati.push({ video: v, partita: candidate[0], voci, parte })
}

// ── 3. Per ogni partita: un video intero, oppure le parti di uno stesso caricamento
const perPartita = new Map()
for (const a of accettati) {
  if (!perPartita.has(a.partita.id)) perPartita.set(a.partita.id, [])
  perPartita.get(a.partita.id).push(a)
}
const proposte = []   // { partita, parti: [{id,n,di,titolo}], canale, tipo }
for (const lista of perPartita.values()) {
  const p = lista[0].partita
  // una partita che ha già una telecronaca in più parti si completa con le sue
  // parti; per le altre si preferisce un video intero
  const giaParte = p.youtube_tommasi_id && lista.find((a) => a.video.id === p.youtube_tommasi_id && a.parte)
  const intero = !giaParte && lista.find((a) => !a.parte)
  let scelta
  if (intero) scelta = { parti: [{ id: intero.video.id, n: 1, di: 1, titolo: intero.video.titolo }], canale: intero.video.canale }
  else {
    // stesso canale e stesso numero di parti; si sceglie il gruppo più completo
    const gruppi = new Map()
    for (const a of lista.filter((x) => x.parte)) {
      const k = `${a.video.canale}|${a.parte.di ?? '?'}`
      if (!gruppi.has(k)) gruppi.set(k, new Map())
      if (!gruppi.get(k).has(a.parte.n)) gruppi.get(k).set(a.parte.n, a)
    }
    const ordinati = [...gruppi.entries()].sort((x, y) => y[1].size - x[1].size)
    const [, migliore] = (giaParte && ordinati.find(([k]) => k === `${giaParte.video.canale}|${giaParte.parte.di ?? '?'}`)) || ordinati[0]
    const parti = [...migliore.values()].sort((x, y) => x.parte.n - y.parte.n)
    scelta = { parti: parti.map((a) => ({ id: a.video.id, n: a.parte.n, di: a.parte.di, titolo: a.video.titolo })), canale: parti[0].video.canale }
  }
  // partita che ha già una telecronaca: si tocca solo per completarne le parti
  if (p.youtube_tommasi_id) {
    const giaTutte = (p.youtube_tommasi_parti ?? [{ id: p.youtube_tommasi_id }]).map((x) => x.id)
    const stessa = scelta.parti.some((x) => giaTutte.includes(x.id))
    if (!stessa || scelta.parti.length <= giaTutte.length) continue
    proposte.push({ partita: p, ...scelta, tipo: 'completata' })
  } else proposte.push({ partita: p, ...scelta, tipo: 'nuova' })
}

// ── 4. Video pubblici e incorporabili ─────────────────────────────────────
async function incorporabili(ids) {
  const ok = new Set()
  for (let i = 0; i < ids.length; i += 50) {
    const d = await yt('videos', { part: 'status', id: ids.slice(i, i + 50).join(',') })
    usate += 1
    for (const x of d.items ?? []) if (x.status?.privacyStatus === 'public' && x.status?.embeddable) ok.add(x.id)
  }
  return ok
}
const ok = await incorporabili(proposte.flatMap((x) => x.parti.map((y) => y.id)))
for (const x of proposte) x.parti = x.parti.filter((y) => ok.has(y.id))
const validi = proposte.filter((x) => x.parti.length > 0)

// ── 5. Telecronache in archivio che restano una parte sola ────────────────
const sospette = partite
  .filter((p) => p.youtube_tommasi_id && !p.youtube_tommasi_parti && !validi.some((x) => x.partita.id === p.id))
  .map((p) => ({ partita: p, titolo: titoloEsistente.get(p.youtube_tommasi_id) }))
  .filter((x) => x.titolo && leggiParte(x.titolo))

// ── Resoconto ─────────────────────────────────────────────────────────────
console.log(`\nTelecronache in archivio sulla partita sbagliata (${sbagliate.length}), da togliere:`)
for (const x of sbagliate) console.log(`  ${nome(x.partita)}  ←  «${x.titolo}»`)
console.log(`Telecronache in archivio non più su YouTube: ${sparite.length}`)
for (const p of sparite) console.log(`  ${nome(p)}`)
const etichettaParti = (parti) => parti.length === 1 && parti[0].di === 1 ? 'intera'
  : `parti ${parti.map((y) => y.n).join(', ')}${parti[0].di ? ` di ${parti[0].di}` : ''}`
console.log(`\nScartati: ${JSON.stringify(scartati)}`)
console.log(`\nDa scrivere (${validi.length}):`)
for (const x of validi.sort((a, b) => a.partita.year - b.partita.year)) {
  console.log(`  ${x.tipo === 'nuova' ? 'NUOVA     ' : 'COMPLETATA'} ${nome(x.partita)}  [${etichettaParti(x.parti)}]  «${x.parti[0].titolo}»`)
}
console.log(`\nDubbi da controllare a mano: ${dubbi.length}`)
console.log(`In archivio, solo una parte e le altre non trovate: ${sospette.length}`)
for (const s of sospette) console.log(`  ${nome(s.partita)}  «${s.titolo}»`)

// elenco dei dubbi in una pagina HTML, da aprire nel browser
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const righe = dubbi.sort((a, b) => a.video.titolo.localeCompare(b.video.titolo)).map((x, i) => `
<tr><td>${i + 1}</td>
<td><a href="https://www.youtube.com/watch?v=${x.video.id}" target="_blank"><img src="https://i.ytimg.com/vi/${x.video.id}/mqdefault.jpg" width="200"></a></td>
<td><b>${esc(x.video.titolo)}</b><br><small>canale: ${esc(x.video.canale)} · voci: ${x.voci.join(' + ')}${x.parte ? ` · parte ${x.parte.n}${x.parte.di ? '/' + x.parte.di : ''}` : ''}</small>
<details><summary>descrizione</summary><pre>${esc(x.video.desc.slice(0, 600))}</pre></details>
<br><code>${x.video.id}</code></td>
<td>${x.candidate.map((p) => `<a href="https://stopvolley.it/partite/${p.slug}" target="_blank">${esc(nome(p))}</a>${p.youtube_tommasi_id ? ' <small>(ha già una telecronaca)</small>' : ''}`).join('<br>')}<br><small>${esc(x.motivo)}</small></td></tr>`).join('')
const tabellaDubbi = `<meta charset="utf-8"><title>Telecronache da verificare</title>
<style>body{font:14px system-ui;margin:24px;max-width:1200px}td{vertical-align:top;padding:10px;border-bottom:1px solid #ddd}pre{white-space:pre-wrap;font-size:12px}</style>
<h1>Telecronache Tommasi–Clerici da verificare (${dubbi.length})</h1>
<p>Video con Tommasi e Clerici in cui il titolo non dice di quale Slam si tratti, o che corrispondono a più partite. Aprite il video e dite quali numeri sono giusti (e, se le partite possibili sono più di una, quale).</p>
<table>${righe}</table>`
fs.writeFileSync(DUBBI, `<!doctype html>${tabellaDubbi}`, 'utf8')
console.log(`Elenco dei dubbi: ${DUBBI}`)

if (APPLICA) {
  for (const x of sbagliate) {
    if (validi.some((v) => v.partita.id === x.partita.id)) continue
    await db`UPDATE matches SET youtube_tommasi_id = NULL, youtube_tommasi_channel = NULL, youtube_tommasi_parti = NULL
             WHERE id = ${x.partita.id}`
  }
  if (sbagliate.length) console.log(`\nTolte ${sbagliate.length} telecronache dalla partita sbagliata.`)
}
if (APPLICA && validi.length) {
  for (const x of validi) {
    const parti = x.parti.length === 1 && x.parti[0].di === 1 ? null : x.parti.map(({ id, n, di }) => ({ id, n, di }))
    await db`
      UPDATE matches
      SET youtube_tommasi_id = ${x.parti[0].id}, youtube_tommasi_channel = ${x.canale},
          youtube_tommasi_parti = ${parti ? db.json(parti) : null}, youtube_tommasi_searched_at = NOW()
      WHERE id = ${x.partita.id}`
  }
  console.log(`\nScritte ${validi.length} telecronache nel database.`)
} else if (validi.length) {
  console.log('\nSolo resoconto: rilancia con --applica per scriverle.')
}
console.log(`Quota YouTube usata: circa ${usate} unità su 10.000.`)
await db.end()

if (MAIL) {
  const a = process.env.NEWSLETTER_ADMIN_EMAIL, k = process.env.BREVO_API_KEY, da = process.env.NEWSLETTER_FROM_EMAIL
  if (!a || !k || !da) console.error('mail non inviata: mancano destinatario o Brevo')
  else {
    const testo = resoconto.join('\n')
    const html = `<h2>Ricerca telecronache Tommasi–Clerici</h2><pre style="font-size:12px;white-space:pre-wrap">${esc(testo)}</pre>`
      + (dubbi.length ? tabellaDubbi.replace(/<title>.*?<\/title>/, '') : '<p>Nessun dubbio da controllare.</p>')
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': k, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: da, name: 'Stopvolley archivio' }, to: [{ email: a }],
        subject: `Telecronache Tommasi–Clerici: ${validi.length} scritte, ${dubbi.length} da controllare`,
        textContent: testo, htmlContent: html, tags: ['telecronache'],
      }),
    }).catch((e) => ({ ok: false, statusText: e.message }))
    console.log(res.ok ? 'Mail inviata.' : `mail non inviata: ${res.status ?? ''} ${res.statusText}`)
  }
}
