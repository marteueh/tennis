/**
 * Configura sul server la pubblicazione automatica, partendo dal token utente
 * di Meta che hai messo in .meta-token.txt (nella cartella del progetto).
 *
 * Il token non passa mai sullo schermo né in chat: lo script lo legge dal
 * file, ricava la Pagina Stopvolley, il suo token (senza scadenza) e l'id
 * dell'account Instagram collegato, li scrive in .env.local sul server via
 * ssh e alla fine cancella .meta-token.txt.
 *
 * USO (dal PC, nella cartella del progetto)
 *   node database/imposta_meta.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const RADICE = path.join(import.meta.dirname, '..')
const FILE = path.join(RADICE, '.meta-token.txt')
const API = 'https://graph.facebook.com/v24.0'
const SERVER = 'root@217.114.212.30'
const ENV = '/home/users/tennis/files/app/.env.local'

const esci = (msg) => { console.error(msg); process.exit(1) }
if (!fs.existsSync(FILE)) esci('Manca .meta-token.txt nella cartella del progetto.')
const utente = fs.readFileSync(FILE, 'utf8').trim()
if (!/^[A-Za-z0-9]{50,}$/.test(utente)) esci('.meta-token.txt non sembra contenere un token di Meta (solo il token, su una riga).')

async function graph(percorso, campi, token) {
  const q = new URLSearchParams({ ...campi, access_token: token })
  const r = await fetch(`${API}/${percorso}?${q}`)
  const d = await r.json()
  if (d.error) esci(`Meta risponde: ${d.error.message}`)
  return d
}

const scadenza = async (t) => {
  const d = (await graph('debug_token', { input_token: t }, t)).data || {}
  return { scade: d.expires_at || 0, permessi: d.scopes || [] }
}

const u = await scadenza(utente)
const giorni = u.scade ? Math.round((u.scade * 1000 - Date.now()) / 86400e3) : Infinity
if (giorni < 7) esci(`Il token dura ancora ${giorni <= 0 ? 'meno di un giorno' : giorni + ' giorni'}: serve quello «esteso» (Strumento di debug del token → Estendi il token d'accesso).`)
const servono = ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts', 'instagram_basic', 'instagram_content_publish']
const mancano = servono.filter((p) => !u.permessi.includes(p))
if (mancano.length) esci(`Al token mancano le autorizzazioni: ${mancano.join(', ')}`)

const { data: pagine = [] } = await graph('me/accounts', { fields: 'id,name,access_token,instagram_business_account{id,username}' }, utente)
// può esserci più di una Pagina «Stopvolley» (una creata per sbaglio): vale
// solo quella con Instagram collegato, e deve essere una sola
const candidate = pagine.filter((p) => /stopvolley/i.test(p.name))
if (!candidate.length) esci(`Nessuna Pagina «Stopvolley» tra quelle del token (${pagine.map((p) => p.name).join(', ') || 'nessuna'}).`)
const collegate = candidate.filter((p) => p.instagram_business_account)
if (!collegate.length) esci(`Nessuna Pagina «Stopvolley» ha un account Instagram professionale collegato (id: ${candidate.map((p) => p.id).join(', ')}).`)
if (collegate.length > 1) esci(`Più Pagine «Stopvolley» con Instagram collegato (id: ${collegate.map((p) => p.id).join(', ')}): lasciane una sola.`)
const pagina = collegate[0]
const ig = pagina.instagram_business_account
if (candidate.length > 1) console.log(`Attenzione: ${candidate.length} Pagine «Stopvolley»; uso ${pagina.id}, quella con Instagram.`)

const p = await scadenza(pagina.access_token)
console.log(`Pagina: ${pagina.name} · Instagram: @${ig.username} · token della Pagina ${p.scade ? 'con scadenza (!)' : 'senza scadenza'}`)

// sostituisce le righe META_ in .env.local sul server, senza mostrarle
const righe = `META_PAGE_TOKEN=${pagina.access_token}\nMETA_PAGE_ID=${pagina.id}\nMETA_IG_USER_ID=${ig.id}\n`
const remoto = `set -e; f=${ENV}; t=$(mktemp); grep -v -E '^META_(PAGE_TOKEN|PAGE_ID|IG_USER_ID)=' "$f" > "$t" || true; cat >> "$t"; cat "$t" > "$f"; rm -f "$t"; grep -c '^META_' "$f"`
const r = spawnSync('ssh', ['-o', 'BatchMode=yes', SERVER, remoto], { input: righe, encoding: 'utf8' })
if (r.status !== 0) esci(`Scrittura sul server non riuscita: ${r.stderr.trim()}`)
console.log(`Scritte sul server ${r.stdout.trim()} variabili META_.`)

fs.rmSync(FILE)
console.log('Cancellato .meta-token.txt.')
