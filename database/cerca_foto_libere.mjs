/**
 * cerca_foto_libere.mjs
 *
 * Ricerca di foto con licenza libera dei giocatori e degli Slam 1980-2002, su
 * Wikimedia Commons e Openverse (che raccoglie Flickr e altri archivi Creative
 * Commons). Non scarica niente: prepara una pagina HTML con le miniature, la
 * licenza e l'autore di ogni foto, da cui scegliere a mano.
 *
 * Licenze tenute: pubblico dominio, CC0, CC BY, CC BY-SA (niente NC, niente ND).
 * Foto piccole scartate (lato corto sotto 500 px). Le foto con un anno fuori dal
 * periodo (prima del 1975 o dopo il 2003) si scartano; quelle senza anno restano,
 * in fondo a ogni gruppo.
 *
 * Uso (sul server: Wikimedia limita le richieste dai computer di casa):
 *   node --env-file=.env.local database/cerca_foto_libere.mjs [--giocatori 70]
 * Uscita: FOTO_HTML (pagina da guardare) e FOTO_JSON (tutti i candidati, per
 * scaricare poi quelli scelti).
 */
import postgres from 'postgres'
import fs from 'node:fs'

// --solo-openverse: ripete solo Openverse (che limita le richieste) e aggiunge ai risultati precedenti
const SOLO_OV = process.argv.includes('--solo-openverse')
const N = (() => { const i = process.argv.indexOf('--giocatori'); return i >= 0 ? Number(process.argv[i + 1]) : 70 })()
const DIR = process.env.FOTO_DIR || '/home/users/tennis/files/logs'
const FOTO_HTML = `${DIR}/foto-libere.html`
const FOTO_JSON = `${DIR}/foto-libere.json`
const UA = 'StopvolleyArchivio/1.0 (https://stopvolley.it; ricerca foto libere)'
const LATO_MIN = 500
const ANNI = [1975, 2003]

const db = postgres(process.env.DATABASE_URL, { max: 1 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const testo = (html) => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

async function prendi(url, tentativi = 4) {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) }).catch((e) => ({ ok: false, status: 0, e }))
    if (r.ok) return r.json()
    if (i >= tentativi) throw new Error(`${r.status} ${url.slice(0, 120)}`)
    await sleep(r.status === 429 ? 60000 * (i + 1) : 3000 * (i + 1))
  }
}

// ── Giocatori: i più presenti negli Slam del periodo, più gli italiani ──────
const giocatori = await db`
  WITH v AS (SELECT winner_id AS id FROM matches UNION ALL SELECT loser_id FROM matches)
  SELECT p.id, p.slug, p.first_name, p.last_name, p.country_code, count(*)::int AS n
  FROM v JOIN players p ON p.id = v.id
  GROUP BY p.id
  ORDER BY (p.country_code = 'ITA') DESC, count(*) DESC`
const scelti = [
  ...giocatori.filter((g) => g.country_code !== 'ITA').slice(0, N),
  ...giocatori.filter((g) => g.country_code === 'ITA').slice(0, 15),
]
console.log(`Giocatori: ${scelti.length}`)

// ── Licenze ─────────────────────────────────────────────────────────────────
function licenzaCommons(m) {
  const l = testo(m.LicenseShortName?.value)
  if (/\bNC\b|\bND\b|non-?commercial|no ?deriv/i.test(l)) return null
  if (/public domain|^PD|CC0|CC BY(-SA)?/i.test(l)) return l
  return null
}
function annoDa(...pezzi) {
  for (const p of pezzi) {
    const a = String(p ?? '').match(/\b(19[5-9]\d|20[0-2]\d)\b/)
    if (a) return Number(a[1])
  }
  return null
}

// ── Wikimedia Commons ───────────────────────────────────────────────────────
const COMMONS = 'https://commons.wikimedia.org/w/api.php'
async function commons(parametri) {
  const q = new URLSearchParams({
    action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '320', ...parametri,
  })
  const d = await prendi(`${COMMONS}?${q}`)
  await sleep(1200)
  return Object.values(d.query?.pages ?? {})
}
function daCommons(pg, gruppo) {
  const ii = pg.imageinfo?.[0]
  if (!ii || !/\.(jpe?g|png|tiff?)$/i.test(pg.title)) return null
  const m = ii.extmetadata ?? {}
  const licenza = licenzaCommons(m)
  if (!licenza || Math.min(ii.width, ii.height) < LATO_MIN) return null
  return {
    fonte: 'Commons', gruppo, titolo: pg.title.replace(/^File:/, ''),
    anno: annoDa(testo(m.DateTimeOriginal?.value), pg.title, testo(m.ImageDescription?.value)),
    licenza, autore: testo(m.Artist?.value).slice(0, 120) || 'sconosciuto',
    larghezza: ii.width, altezza: ii.height, miniatura: ii.thumburl, originale: ii.url, pagina: ii.descriptionurl,
    categorie: testo(m.Categories?.value),
  }
}

// ── Openverse ───────────────────────────────────────────────────────────────
async function openverse(q) {
  const p = new URLSearchParams({ q, license: 'by,by-sa,cc0,pdm', page_size: '20', mature: 'false' })
  const d = await prendi(`https://api.openverse.org/v1/images/?${p}`)
  await sleep(SOLO_OV ? 15000 : 4000)   // senza registrazione Openverse concede poche richieste al minuto
  return d.results ?? []
}
function daOpenverse(r, gruppo) {
  if (!r.width || !r.height || Math.min(r.width, r.height) < LATO_MIN) return null
  if (r.source === 'wikimedia') return null   // già coperto da Commons
  const licenza = r.license === 'pdm' ? 'Public domain' : r.license === 'cc0' ? 'CC0' : `CC ${r.license.toUpperCase()} ${r.license_version ?? ''}`.trim()
  return {
    fonte: `Openverse (${r.source})`, gruppo, titolo: r.title ?? '',
    anno: annoDa(r.title, (r.tags ?? []).map((t) => t.name).join(' ')),
    licenza, autore: r.creator ?? 'sconosciuto', larghezza: r.width, altezza: r.height,
    miniatura: r.thumbnail, originale: r.url, pagina: r.foreign_landing_url, categorie: (r.tags ?? []).map((t) => t.name).join(', '),
  }
}

// ── Ricerca ─────────────────────────────────────────────────────────────────
const trovate = new Map()   // chiave: originale
const precedenti = SOLO_OV && fs.existsSync(FOTO_JSON) ? JSON.parse(fs.readFileSync(FOTO_JSON, 'utf8')) : []
for (const f of precedenti) trovate.set(f.originale, f)
const giaOV = new Set(precedenti.filter((f) => f.fonte.startsWith('Openverse')).map((f) => f.gruppo))
let scartateAnno = 0
function tieni(f, cognome) {
  if (!f) return
  if (f.anno && (f.anno < ANNI[0] || f.anno > ANNI[1])) { scartateAnno++; return }
  if (cognome && !norm(`${f.titolo} ${f.categorie}`).includes(norm(cognome))) return
  if (!trovate.has(f.originale)) trovate.set(f.originale, f)
}

let i = 0
for (const g of scelti) {
  const nome = `${g.first_name} ${g.last_name}`
  const gruppo = `${nome}`
  try {
    if (SOLO_OV) {
      if (giaOV.has(gruppo)) continue
      for (const r of await openverse(`${nome} tennis`)) tieni(daOpenverse(r, gruppo), g.last_name)
      continue
    }
    for (const pg of await commons({ generator: 'search', gsrsearch: `"${nome}" tennis filetype:bitmap`, gsrnamespace: '6', gsrlimit: '50' })) tieni(daCommons(pg, gruppo), g.last_name)
    for (const pg of await commons({ generator: 'categorymembers', gcmtitle: `Category:${nome}`, gcmtype: 'file', gcmlimit: '100' })) tieni(daCommons(pg, gruppo), g.last_name)
    for (const r of await openverse(`${nome} tennis`)) tieni(daOpenverse(r, gruppo), g.last_name)
  } catch (e) {
    console.error(`  ${nome}: ${e.message}`)
  }
  if (++i % 10 === 0) console.log(`  ${i}/${scelti.length} giocatori, foto finora: ${trovate.size}`)
}

// Le categorie degli Slam per anno («1985 Wimbledon Championships», …)
const CATEGORIE_SLAM = {
  'Australian Open': (a) => `${a} Australian Open`,
  'Roland Garros': (a) => `${a} French Open`,
  'Wimbledon': (a) => `${a} Wimbledon Championships`,
  'US Open': (a) => `${a} US Open (tennis)`,
}
for (const [slam, cat] of SOLO_OV ? [] : Object.entries(CATEGORIE_SLAM)) {
  for (let a = 1980; a <= 2002; a++) {
    try {
      for (const pg of await commons({ generator: 'categorymembers', gcmtitle: `Category:${cat(a)}`, gcmtype: 'file', gcmlimit: '100' })) {
        const f = daCommons(pg, `${slam} ${a}`)
        if (f) { f.anno ??= a; tieni(f) }
      }
    } catch (e) {
      console.error(`  ${slam} ${a}: ${e.message}`)
    }
  }
}
await db.end()

// ── Pagina da guardare ──────────────────────────────────────────────────────
const tutte = [...trovate.values()]
tutte.forEach((f, k) => { f.codice ??= `F${k + 1}` })
let ultimo = Math.max(0, ...tutte.map((f) => Number(String(f.codice).slice(1)) || 0))
for (const f of tutte) if (!f.codice) f.codice = `F${++ultimo}`
fs.writeFileSync(FOTO_JSON, JSON.stringify(tutte, null, 1), 'utf8')
const gruppi = new Map()
for (const f of tutte) {
  if (!gruppi.has(f.gruppo)) gruppi.set(f.gruppo, [])
  gruppi.get(f.gruppo).push(f)
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const scheda = (f) => `
<label class="f"><input type="checkbox" value="${f.codice}">
<a href="${esc(f.pagina)}" target="_blank"><img loading="lazy" src="${esc(f.miniatura)}"></a>
<b>${f.codice}</b> · ${f.anno ?? '<span class="nd">anno ?</span>'} · ${f.larghezza}×${f.altezza}<br>
<small>${esc(f.licenza)} · ${esc(f.autore.slice(0, 60))}<br>${esc(f.fonte)} · ${esc(f.titolo.slice(0, 70))}</small></label>`
const sezioni = [...gruppi.entries()].map(([g, lista]) => {
  lista.sort((a, b) => (a.anno ? 0 : 1) - (b.anno ? 0 : 1) || (a.anno ?? 0) - (b.anno ?? 0))
  return `<h2>${esc(g)} <small>(${lista.length})</small></h2><div class="g">${lista.map(scheda).join('')}</div>`
}).join('')
fs.writeFileSync(FOTO_HTML, `<!doctype html><meta charset="utf-8"><title>Foto libere — Stopvolley</title>
<style>body{font:14px system-ui;margin:20px 20px 120px;background:#F3EEE3;color:#1C1A17}h2{font:600 20px Georgia;margin:28px 0 8px;border-bottom:1px solid #ccc}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}.f{background:#fff;padding:8px;display:block;cursor:pointer;border:2px solid transparent}
.f:has(input:checked){border-color:#B54A2C}.f img{width:100%;height:220px;object-fit:cover;display:block;margin:4px 0}.nd{color:#B54A2C}
#scelte{position:fixed;left:0;right:0;bottom:0;background:#1C1A17;color:#fff;padding:12px 20px}#scelte textarea{width:100%;height:40px}</style>
<h1>Foto con licenza libera: ${tutte.length}</h1>
<p>Spuntate le foto da usare: i codici compaiono nel riquadro in basso, da copiare e mandare. Cliccando la miniatura si apre la pagina della foto, con licenza e autore completi.
Le foto senza anno (in rosso) sono in fondo a ogni gruppo: guardate che siano davvero degli anni giusti.</p>
${sezioni}
<div id="scelte">Scelte: <span id="n">0</span><textarea readonly></textarea></div>
<script>document.addEventListener('change',()=>{const v=[...document.querySelectorAll('input:checked')].map(x=>x.value);document.getElementById('n').textContent=v.length;document.querySelector('textarea').value=v.join(', ')})</script>`, 'utf8')

const conAnno = tutte.filter((f) => f.anno).length
console.log(`\nFoto trovate: ${tutte.length} (con anno del periodo: ${conAnno}, senza anno: ${tutte.length - conAnno}); scartate perché fuori periodo: ${scartateAnno}`)
console.log(`Gruppi con almeno una foto: ${gruppi.size}`)
console.log(`Pagina: ${FOTO_HTML}`)
