/**
 * Esporta le card del calendario in PNG pronti per Instagram.
 *
 * Chiama /api/social sul sito (in locale `npm run dev`, oppure in produzione)
 * e salva un file per post in social/cards/, nominato con la data di
 * pubblicazione: caricandoli in ordine alfabetico si carica il feed in ordine.
 *
 * USO
 *   npm run dev            # in un altro terminale
 *   node database/genera_card_social.mjs
 *   node database/genera_card_social.mjs --base https://stopvolley.it --solo 2026-08
 */
import fs from 'node:fs'
import path from 'node:path'

const RADICE = path.join(import.meta.dirname, '..')
const CALENDARIO = path.join(RADICE, 'social', 'calendario.json')
const DESTINAZIONE = path.join(RADICE, 'social', 'cards')

const argv = process.argv.slice(2)
const arg = (nome, def) => {
  const i = argv.indexOf(`--${nome}`)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def
}
const BASE = arg('base', 'http://localhost:3000')
const SOLO = arg('solo', '') // filtro sul prefisso della data, es. "2026-08"

if (!fs.existsSync(CALENDARIO)) {
  console.error('social/calendario.json non trovato: lancia prima genera_calendario_social.mjs')
  process.exit(1)
}

const { settimane } = JSON.parse(fs.readFileSync(CALENDARIO, 'utf8'))
fs.mkdirSync(DESTINAZIONE, { recursive: true })

const post = settimane.flatMap((s) => s.post).filter((p) => !SOLO || p.data.startsWith(SOLO))

console.log(`${post.length} card da generare da ${BASE}`)

let fatti = 0
let falliti = 0

for (const p of post) {
  const nome = `${p.data}-${p.tipo}-${(p.slug ?? p.titolo ?? '').toString().slice(0, 40).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}.png`
  const dest = path.join(DESTINAZIONE, nome)

  try {
    const res = await fetch(BASE + p.card)
    if (!res.ok) {
      console.error(`  [${res.status}] ${p.data} ${p.rubrica}`)
      falliti++
      continue
    }
    fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()))
    console.log(`  ok  ${nome}`)
    fatti++
  } catch (e) {
    console.error(`  KO  ${p.data} ${p.rubrica}: ${e.message}`)
    falliti++
  }
}

console.log(`\nFatte ${fatti} card in social/cards/${falliti ? `, ${falliti} fallite` : ''}.`)
