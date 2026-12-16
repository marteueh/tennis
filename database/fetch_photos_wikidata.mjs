/**
 * Foto libere dei giocatori da Wikidata + Wikimedia Commons.
 *
 * Seconda strada dopo fetch_player_photos.mjs (Wikipedia inglese + ricerca per
 * nome del file su Commons), che non aveva trovato nulla per 817 giocatori.
 *
 * Come funziona
 *   1. una sola interrogazione a Wikidata: tutti i tennisti uomini con
 *      un'immagine (P18) e una data di nascita (P569);
 *   2. abbinamento con i giocatori senza foto: stessa data di nascita E
 *      cognome e inizio del nome contenuti nel nome Wikidata (lettere senza accenti). Se la data
 *      manca nel nostro archivio, solo nome completo identico e unico;
 *   3. per ogni immagine abbinata, licenza letta da Commons: si accettano solo
 *      pubblico dominio, CC0, CC BY e CC BY-SA (niente NC/ND né licenze ignote);
 *   4. con --applica scarica la miniatura (600 px) in public/players/{slug}.jpg
 *      e aggiorna photo_url e photo_credit (autore / Commons (licenza)).
 *
 * USO
 *   set -a && . ./.env.local && set +a
 *   node database/fetch_photos_wikidata.mjs                 # anteprima
 *   node database/fetch_photos_wikidata.mjs --applica       # scarica e aggiorna
 *
 * L'anteprima scrive l'elenco degli abbinamenti in
 * database/backup/foto_wikidata_anteprima.json (cartella esclusa da git).
 */
import postgres from 'postgres'
import { writeFile, mkdir, access } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..')
const CARTELLA_FOTO = join(RADICE, 'public', 'players')
const ANTEPRIMA = join(RADICE, 'database', 'backup', 'foto_wikidata_anteprima.json')
const APPLICA = process.argv.includes('--applica')

// Identificativo descrittivo come chiede la policy Wikimedia, senza dati personali
const UA = 'Stopvolley/1.0 (https://stopvolley.it; archivio tennis non commerciale)'

const db = postgres(process.env.DATABASE_URL, { max: 1 })
const attendi = (ms) => new Promise((r) => setTimeout(r, ms))

const norm = (s) =>
  (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')

async function wikidata() {
  const query = `
    SELECT ?p ?nome ?nascita ?img WHERE {
      ?p wdt:P106 wd:Q10833314 ;
         wdt:P21 wd:Q6581097 ;
         wdt:P18 ?img ;
         wdt:P569 ?nascita .
      FILTER(YEAR(?nascita) >= 1940 && YEAR(?nascita) <= 1990)
      ?p rdfs:label ?nome . FILTER(LANG(?nome) = "en")
    }`
  const url = 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query)
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json' } })
  if (!res.ok) throw new Error(`Wikidata: HTTP ${res.status}`)
  const json = await res.json()
  return json.results.bindings.map((b) => ({
    qid: b.p.value.split('/').pop(),
    nome: b.nome.value,
    nascita: b.nascita.value.slice(0, 10),
    file: decodeURIComponent(b.img.value.split('/Special:FilePath/').pop()).replace(/_/g, ' '),
  }))
}

// Abbinamenti giusti ma foto inadatte come ritratto (controllate a vista il
// 16/12/2026): foto di squadra, giocatore minuscolo, due persone, una borsa.
const SCARTATE = new Set([
  'daniel-orsanic', 'michael-joyce', 'joseph-sirianni', 'alex-bogdanovic',
  'fernando-dalla-fontana', 'roger-rasheed', 'slimane-saoudi',
])

const LICENZE_OK = /^(public domain|pd|cc0|cc[ -]by(-sa)?[ -]?\d|cc[ -]by(-sa)?$)/i
const LICENZE_NO = /(nc|nd|non-commercial|noderivs|fair use)/i

const pulisciHtml = (s) => (s ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()

async function infoCommons(file) {
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo' +
    '&iiprop=url|extmetadata|mediatype&iiurlwidth=600&titles=' +
    encodeURIComponent('File:' + file)
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!res.ok) return null
  const json = await res.json()
  const pagina = Object.values(json?.query?.pages ?? {})[0]
  const info = pagina?.imageinfo?.[0]
  if (!info || (info.mediatype && info.mediatype !== 'BITMAP')) return null
  const meta = info.extmetadata ?? {}
  const licenza = pulisciHtml(meta.LicenseShortName?.value)
  const autore = pulisciHtml(meta.Artist?.value) || 'Autore sconosciuto'
  return { licenza, autore, miniatura: info.thumburl ?? info.url, pagina: info.descriptionurl }
}

const giocatori = await db`
  SELECT id, slug, first_name, last_name, birth_date::text AS nascita
  FROM players WHERE photo_url IS NULL ORDER BY id`
console.log(`Giocatori senza foto: ${giocatori.length}`)

const candidati = await wikidata()
console.log(`Tennisti con foto su Wikidata: ${candidati.length}`)

const perData = new Map()
for (const c of candidati) {
  if (!perData.has(c.nascita)) perData.set(c.nascita, [])
  perData.get(c.nascita).push(c)
}
const perNome = new Map()
for (const c of candidati) {
  const k = norm(c.nome)
  perNome.set(k, perNome.has(k) ? null : c) // null = nome ambiguo
}

const abbinati = []
for (const g of giocatori) {
  const cognome = norm(g.last_name)
  // prime tre lettere del nome: distingue i gemelli (Tom e Tim Gullikson, stessa
  // data di nascita) senza perdere le forme brevi (Alex / Alexander)
  const nome3 = norm(g.first_name).slice(0, 3)
  let trovati = []
  if (g.nascita) {
    trovati = (perData.get(g.nascita) ?? []).filter((c) => {
      const n = norm(c.nome)
      return n.includes(cognome) && n.includes(nome3)
    })
  } else {
    const c = perNome.get(norm(g.first_name + g.last_name))
    if (c) trovati = [c]
  }
  // più persone diverse per stessa data e cognome: meglio nessuna foto che quella sbagliata
  const qids = new Set(trovati.map((t) => t.qid))
  if (qids.size === 1 && !SCARTATE.has(g.slug)) abbinati.push({ ...g, wd: trovati[0] })
}
console.log(`Abbinati con certezza: ${abbinati.length}`)

const accettati = []
const scartati = { licenza: 0, info: 0 }
for (const a of abbinati) {
  const info = await infoCommons(a.wd.file)
  await attendi(150)
  if (!info) { scartati.info++; continue }
  if (!LICENZE_OK.test(info.licenza) || LICENZE_NO.test(info.licenza)) { scartati.licenza++; continue }
  accettati.push({ ...a, ...info })
}
console.log(`Con licenza libera: ${accettati.length} (scartati per licenza: ${scartati.licenza}, senza dati: ${scartati.info})`)

await mkdir(dirname(ANTEPRIMA), { recursive: true })
await writeFile(
  ANTEPRIMA,
  JSON.stringify(
    accettati.map((a) => ({ slug: a.slug, wikidata: a.wd.qid, nome_wikidata: a.wd.nome, nascita: a.nascita, file: a.wd.file, licenza: a.licenza, autore: a.autore })),
    null,
    2,
  ),
)
console.log(`Elenco: ${ANTEPRIMA}`)

if (!APPLICA) {
  console.log('\nAnteprima: nulla è stato scritto. Rilancia con --applica per scaricare.')
  await db.end()
  process.exit(0)
}

await mkdir(CARTELLA_FOTO, { recursive: true })
let fatti = 0
for (const a of accettati) {
  try {
    const file = join(CARTELLA_FOTO, `${a.slug}.jpg`)
    // sul server il file arriva già con git: basta collegarlo nel database
    const giaPresente = await access(file).then(() => true, () => false)
    if (!giaPresente) {
      const res = await fetch(a.miniatura, { headers: { 'User-Agent': UA } })
      if (!res.ok) { console.log(`  ✗ ${a.slug}: HTTP ${res.status}`); await attendi(3000); continue }
      await writeFile(file, Buffer.from(await res.arrayBuffer()))
      await attendi(1500)
    }
    const credito = `${a.autore} / Wikimedia Commons (${a.licenza})`.slice(0, 300)
    await db`
      UPDATE players
      SET photo_url = ${'/players/' + a.slug + '.jpg'}, photo_credit = ${credito}, photo_checked_at = NOW()
      WHERE id = ${a.id} AND photo_url IS NULL`
    fatti++
  } catch (e) {
    console.log(`  ✗ ${a.slug}: ${e.message}`)
  }
}
console.log(`Foto scaricate e collegate: ${fatti}`)
await db.end()
