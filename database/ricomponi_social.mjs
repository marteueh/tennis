/**
 * ricomponi_social.mjs
 *
 * Riscrive didascalie, messaggio e indirizzo della card dei post di
 * social/calendario.json secondo le regole di social_testi.mjs, senza
 * cambiare la scelta dei contenuti e senza database. Si usa quando cambiano i
 * testi (social/testi.json) o la forma dei post.
 *
 * I post già usciti (data < --da) restano come sono: il calendario è anche
 * il registro di quello che è stato pubblicato.
 *
 * Uso: node database/ricomponi_social.mjs --da 2026-12-25
 */
import fs from 'node:fs'
import path from 'node:path'
import { componi, urlCard, markdown } from './social_testi.mjs'

const RADICE = path.join(import.meta.dirname, '..')
const FILE = path.join(RADICE, 'social', 'calendario.json')
const TESTI = JSON.parse(fs.readFileSync(path.join(RADICE, 'social', 'testi.json'), 'utf8'))

const i = process.argv.indexOf('--da')
const DA = i > 0 ? process.argv[i + 1] : null
if (!DA || !/^\d{4}-\d{2}-\d{2}$/.test(DA)) {
  console.error('Uso: node database/ricomponi_social.mjs --da AAAA-MM-GG')
  process.exit(1)
}

const cal = JSON.parse(fs.readFileSync(FILE, 'utf8'))
// le rotazioni partono dall'inizio del calendario, così ogni post ha sempre
// la stessa domanda e lo stesso invito chiunque rilanci lo script
const giro = {}
let riscritti = 0
for (const s of cal.settimane) {
  for (const p of s.post) {
    const copia = { ...p }
    // hashtag italiani aggiunti il 24/12/2026 (prima il calendario ne aveva solo inglesi)
    if (!/(^| )#tennis( |$)/.test(copia.hashtag)) copia.hashtag = copia.hashtag.replace('#Stopvolley', '#Stopvolley #tennis #TennisVintage')
    componi(copia, TESTI[p.chiave], giro)
    if (p.data < DA) continue
    Object.assign(p, copia)
    p.card = urlCard(p)
    p.formato = '4x5'
    riscritti++
  }
}
cal.ricomposto = new Date().toISOString()
fs.writeFileSync(FILE, JSON.stringify(cal, null, 1), 'utf8')
fs.writeFileSync(path.join(RADICE, 'social', 'calendario.md'), '﻿' + markdown(cal.settimane), 'utf8')
console.log(`Ricomposti ${riscritti} post dal ${DA}.`)
