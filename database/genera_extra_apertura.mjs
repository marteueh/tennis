/**
 * Post extra per il giorno di apertura (social/apertura-extra.json).
 *
 * Scrive social/apertura-extra.md con didascalie Instagram e Facebook, link in
 * bio e storia, e con --base scarica le card in social/cards/. Non tocca il
 * calendario: questi post escono tutti lunedì 21/12, prima dell'apertura.
 *
 *   node database/genera_extra_apertura.mjs --base https://stopvolley.it
 */
import fs from 'node:fs'
import path from 'node:path'

const RADICE = path.join(import.meta.dirname, '..')
const SITO = 'stopvolley.it'
const DATA = '2026-12-21'
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null }
const BASE = arg('--base')

const { post } = JSON.parse(fs.readFileSync(path.join(RADICE, 'social', 'apertura-extra.json'), 'utf8'))
const epoca = JSON.parse(fs.readFileSync(path.join(RADICE, 'database', 'foto_epoca.json'), 'utf8'))

// credito della foto dal registro delle foto d'epoca, come nel calendario
function credito(p) {
  const voce = (epoca[p.fotoSlug] ?? []).find((x) => p.foto.endsWith(x.file))
  if (!voce) throw new Error(`foto senza credito: ${p.foto}`)
  return `${p.fotoNome} · ${voce.credito}`
}

function urlCard(p) {
  const q = new URLSearchParams()
  q.set('t', p.tipo)
  q.set('f', p.formato)
  q.set('k', p.rubrica.toUpperCase())
  if (p.numero) q.set('n', p.numero)
  if (p.titolo) q.set('h', p.titolo)
  if (p.sottotitolo) q.set('s', p.sottotitolo)
  if (p.tipo === 'match') {
    q.set('winner', p.vincitore)
    q.set('loser', p.sconfitto)
    q.set('score', p.punteggio.replace(/\bRET\b/, 'ritiro').replace(/\bDEF\b/, 'squalifica'))
    q.set('tourn', p.torneo)
    q.set('year', String(p.anno))
    q.set('round', p.turno)
  }
  q.set('foto', p.foto)
  q.set('cred', credito(p).slice(0, 140))
  return `/api/social?${q.toString()}`
}

const utm = (u, fonte, mezzo) => `https://${u}?utm_source=${fonte}&utm_medium=${mezzo}&utm_campaign=${DATA}`

const righe = [
  '\uFEFF# Lunedì 21 dicembre — cinque post prima dell\'apertura',
  '',
  'Pubblicali in quest\'ordine, a qualche minuto l\'uno dall\'altro. Per ultimo il post di apertura (`cards/2026-12-21-apertura.png`, testo in APERTURA-ACCOUNT.md), da fissare in alto. Sulla griglia l\'apertura comparirà per prima e questi cinque sotto: due righe piene.',
  '',
]
for (const [i, p] of post.entries()) {
  const u = `${SITO}/${p.link}`
  const cred = `Foto: ${credito(p)}.`
  const ig = [p.testo, p.rigaLink.replace('{u}', u), p.domanda, cred, p.hashtag].join('\n\n')
  const fb = [p.testo, p.rigaLink.replace(/link in bio → \{u\}/, utm(u, 'facebook', 'social')), p.domanda, cred, p.hashtag].join('\n\n')
  p.file = `${DATA}-${p.id}.png`
  p.ig = ig
  p.fb = fb
  righe.push(
    `## ${i + 1}. ${p.rubrica}${p.numero ? ` · ${p.numero}` : ` · ${p.vincitore}–${p.sconfitto} ${p.anno}`}`, '',
    `**Card**: \`cards/${p.file}\``, '',
    '```', ig, '```', '',
    '**Facebook** (link cliccabile):', '', '```', fb, '```', '',
    `**Storia** (facoltativa): ${p.storia} Poi la card con adesivo link → ${utm(u, 'instagram', 'story')}`, '',
  )
}
fs.writeFileSync(path.join(RADICE, 'social', 'apertura-extra.md'), righe.join('\n'), 'utf8')

// versione per la pubblicazione automatica (pubblica_apertura.mjs): post extra
// nell'ordine, poi l'apertura; stesso testo del .md, card in JPG sul server
const guida = fs.readFileSync(path.join(RADICE, 'social', 'APERTURA-ACCOUNT.md'), 'utf8')
const testoApertura = guida.replace(/\r\n/g, '\n').match(/Didascalia del post di apertura:\n\n```\n([\s\S]*?)\n```/)[1]
const daPubblicare = [
  ...post.map((p) => ({ id: p.id, jpg: p.file.replace(/\.png$/, '.jpg'), ig: p.ig, fb: p.fb })),
  {
    id: 'apertura', jpg: `${DATA}-apertura.jpg`, ig: testoApertura,
    fb: testoApertura.replace("Tutto l'archivio: link in bio.", `Tutto l'archivio: ${utm(SITO + '/', 'facebook', 'social')}`),
  },
]
fs.writeFileSync(path.join(RADICE, 'social', 'apertura-extra-post.json'), JSON.stringify(daPubblicare, null, 1), 'utf8')
console.log('Scritto social/apertura-extra.md')

if (BASE) {
  for (const p of post) {
    const r = await fetch(BASE + urlCard(p))
    if (!r.ok) { console.error(`  ERRORE ${r.status} ${p.id}`); continue }
    fs.writeFileSync(path.join(RADICE, 'social', 'cards', p.file), Buffer.from(await r.arrayBuffer()))
    console.log(`  ok  ${p.file}`)
  }
}
