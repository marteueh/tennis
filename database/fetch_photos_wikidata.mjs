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
  'fernando-dalla-fontana', 'roger-rasheed', 'slimane-saoudi', 'jeff-simpson',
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

// L'interrogazione d'insieme a volte torna troncata (dal server di sicuro):
// in quel caso si passa direttamente alla ricerca per nome.
const candidati = await wikidata().catch((e) => {
  console.log(`Interrogazione d'insieme non riuscita (${e.message}): solo ricerca per nome`)
  return []
})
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
console.log(`Abbinati dall'interrogazione d'insieme: ${abbinati.length}`)

/**
 * Seconda passata, uno per uno: ricerca per nome su Wikidata e conferma con
 * la data di nascita identica. Recupera chi non è registrato come «tennista»
 * o non ha l'etichetta inglese. Solo giocatori con data di nascita nota.
 */
async function cercaPerNome(g) {
  const q = `${g.first_name} ${g.last_name}`
  const s = await fetch(
    'https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=en&type=item&limit=7&search=' +
      encodeURIComponent(q),
    { headers: { 'User-Agent': UA } },
  ).then((r) => r.json())
  const ids = (s.search ?? []).map((x) => x.id)
  if (ids.length === 0) return []
  const e = await fetch(
    'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|labels|sitelinks&languages=en&ids=' + ids.join('|'),
    { headers: { 'User-Agent': UA } },
  ).then((r) => r.json())
  const trovati = []
  for (const ent of Object.values(e.entities ?? {})) {
    const nascite = (ent.claims?.P569 ?? []).map((c) => c.mainsnak?.datavalue?.value?.time?.slice(1, 11))
    const foto = ent.claims?.P18?.[0]?.mainsnak?.datavalue?.value
    const nome = ent.labels?.en?.value ?? ''
    const n = norm(nome)
    if (!nascite.includes(g.nascita) || !n.includes(norm(g.last_name)) || !n.includes(norm(g.first_name).slice(0, 3))) continue
    // nessuna foto su Wikidata: si prova la foto libera della voce di Wikipedia
    const file = foto ?? (await fotoDaWikipedia(ent.sitelinks ?? {}, g.last_name))
    if (file) trovati.push({ qid: ent.id, nome, nascita: g.nascita, file })
  }
  return trovati
}

const LINGUE = ['en', 'it', 'de', 'fr', 'es', 'sv', 'nl', 'cs', 'pt', 'ca', 'pl', 'ru', 'hr', 'sk', 'fi', 'no', 'da']
// nome del file con più persone («Muster e Bruguera», «Smith vs Jones»): scartato
const PIU_PERSONE = /(\s(e|and|und|et|y|i|vs\.?|v\.?|contra|gegen|with|met|mit|avec|con)\s)|(\s-\s.*\s-\s)/i

/** Foto libera (page_image_free) della voce del giocatore nelle Wikipedia principali. */
async function fotoDaWikipedia(sitelinks, cognome) {
  for (const l of LINGUE) {
    const titolo = sitelinks[`${l}wiki`]?.title
    if (!titolo) continue
    try {
      const d = await fetch(
        `https://${l}.wikipedia.org/w/api.php?action=query&format=json&prop=pageprops&ppprop=page_image_free&redirects=1&titles=` +
          encodeURIComponent(titolo),
        { headers: { 'User-Agent': UA } },
      ).then((r) => r.json())
      const p = Object.values(d?.query?.pages ?? {})[0]
      const file = p?.pageprops?.page_image_free?.replace(/_/g, ' ')
      await attendi(150)
      if (!file) continue
      if (!norm(file).includes(norm(cognome))) continue // la foto deve nominare il giocatore
      if (PIU_PERSONE.test(file)) continue
      return file
    } catch { /* lingua successiva */ }
  }
  return null
}

const giaAbbinati = new Set(abbinati.map((a) => a.id))
const restanti = giocatori.filter((g) => g.nascita && !giaAbbinati.has(g.id) && !SCARTATE.has(g.slug))
let perNomeTrovati = 0
for (const [i, g] of restanti.entries()) {
  try {
    const t = await cercaPerNome(g)
    if (new Set(t.map((x) => x.qid)).size === 1) { abbinati.push({ ...g, wd: t[0] }); perNomeTrovati++ }
  } catch { /* errore di rete su un giocatore: si passa al successivo */ }
  if ((i + 1) % 100 === 0) console.log(`  ricerca per nome: ${i + 1}/${restanti.length}`)
  await attendi(250)
}
console.log(`Abbinati dalla ricerca per nome: ${perNomeTrovati}`)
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
