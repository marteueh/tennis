/**
 * Pubblicazione automatica del calendario social su Instagram e Facebook.
 *
 * Gira sul server ogni 10 minuti (bin/cron-social.sh). A ogni giro guarda
 * social/calendario.json e pubblica i post la cui ora (ora italiana) è
 * passata da meno di FINESTRA_ORE e che non risultano ancora pubblicati.
 * Instagram e Facebook sono indipendenti: se uno fallisce, l'altro esce lo
 * stesso e il giro dopo si riprova solo quello mancante, fino a 3 tentativi.
 * Dopo ogni pubblicazione, e dopo ogni errore definitivo, arriva una mail.
 *
 * Usa l'API ufficiale di Meta (Graph API): Instagram scarica la card dal
 * nostro sito (/api/social/card/<nome>.jpg), quindi i JPG devono essere già
 * sul server (database/prepara_card_jpg.py + scp).
 *
 * VARIABILI (in .env.local, lette con node --env-file)
 *   META_PAGE_TOKEN     token della Pagina Facebook (senza scadenza)
 *   META_PAGE_ID        id della Pagina
 *   META_IG_USER_ID     id dell'account Instagram professionale collegato
 *   META_GRAPH_VERSION  versione dell'API (predefinita v24.0)
 *   SOCIAL_ATTIVO       1 = pubblica davvero; altrimenti il cron non fa nulla
 *   SOCIAL_DA           data (AAAA-MM-GG) da cui iniziare a pubblicare
 *   SOCIAL_PIATTAFORME  instagram,facebook (predefinito: entrambe)
 *   SOCIAL_STATO        file dello stato (predefinito ../social/pubblicati.json)
 *   SOCIAL_AVVISI_EMAIL destinatario delle mail (predefinito NEWSLETTER_ADMIN_EMAIL)
 *
 * USO
 *   node --env-file=.env.local database/pubblica_social.mjs              giro normale (cron)
 *   node --env-file=.env.local database/pubblica_social.mjs --verifica   controlla token, account e card dei prossimi 14 giorni
 *   node --env-file=.env.local database/pubblica_social.mjs --prova [--ora 2026-12-27T11:05]
 *                                                                        mostra cosa pubblicherebbe, senza pubblicare
 *   node --env-file=.env.local database/pubblica_social.mjs --apertura [--prova]
 *                                                                        pubblica SUBITO i post del giorno di apertura
 *                                                                        (social/apertura-extra-post.json), uno ogni 90 s
 */
import fs from 'node:fs'
import path from 'node:path'
import { nomeCard } from './social_nomi.mjs'

const RADICE = path.join(import.meta.dirname, '..')
const CALENDARIO = path.join(RADICE, 'social', 'calendario.json')
const STATO = process.env.SOCIAL_STATO || path.join(RADICE, '..', 'social', 'pubblicati.json')
const SITO = 'https://stopvolley.it'
const API = `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || 'v24.0'}`
const FINESTRA_ORE = 6 // oltre questo ritardo un post non esce più da solo
const MAX_TENTATIVI = 3

const argv = process.argv.slice(2)
const ha = (n) => argv.includes(`--${n}`)
const arg = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : null }

const TOKEN = process.env.META_PAGE_TOKEN
const PAGINA = process.env.META_PAGE_ID
const IG = process.env.META_IG_USER_ID
const PIATTAFORME = (process.env.SOCIAL_PIATTAFORME || 'instagram,facebook').split(',').map((x) => x.trim())

const log = (...a) => console.log(`[${new Date().toISOString()}]`, ...a)

// ---------------------------------------------------------------------------
// Ora italiana → istante UTC (gestisce l'ora legale senza librerie)
function istanteRoma(data, ora) {
  const comeUtc = new Date(`${data}T${ora}:00Z`)
  const parti = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Rome', hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(comeUtc).map((x) => [x.type, x.value]),
  )
  const vistoARoma = new Date(`${parti.year}-${parti.month}-${parti.day}T${parti.hour}:${parti.minute}:00Z`)
  return new Date(comeUtc.getTime() - (vistoARoma.getTime() - comeUtc.getTime()))
}

// ---------------------------------------------------------------------------
// Graph API: il token va nel corpo della richiesta, mai nell'indirizzo
async function graph(metodo, percorso, campi = {}) {
  const corpo = new URLSearchParams({ ...campi, access_token: TOKEN })
  const url = metodo === 'GET' ? `${API}/${percorso}?${corpo}` : `${API}/${percorso}`
  const res = await fetch(url, metodo === 'GET' ? {} : { method: 'POST', body: corpo })
  const dati = await res.json().catch(() => ({}))
  if (!res.ok || dati.error) {
    const e = dati.error || {}
    throw new Error(`${e.message || res.statusText} (codice ${e.code ?? res.status}${e.error_subcode ? '/' + e.error_subcode : ''})`)
  }
  return dati
}

const attesa = (ms) => new Promise((r) => setTimeout(r, ms))

async function pubblicaInstagram(p, immagine) {
  const { id: contenitore } = await graph('POST', `${IG}/media`, { image_url: immagine, caption: p.didascalia })
  // Instagram scarica ed elabora l'immagine: si aspetta che sia pronta
  for (let i = 0; i < 20; i++) {
    const { status_code: s } = await graph('GET', contenitore, { fields: 'status_code' })
    if (s === 'FINISHED') break
    if (s === 'ERROR' || s === 'EXPIRED') throw new Error(`Instagram non ha accettato l'immagine (${s})`)
    await attesa(3000)
  }
  const { id } = await graph('POST', `${IG}/media_publish`, { creation_id: contenitore })
  const { permalink } = await graph('GET', id, { fields: 'permalink' }).catch(() => ({}))
  return { id, link: permalink || 'https://www.instagram.com/' }
}

async function pubblicaFacebook(p, immagine) {
  const { id, post_id } = await graph('POST', `${PAGINA}/photos`, { url: immagine, message: p.didascaliaFacebook || p.didascalia, published: 'true' })
  return { id: post_id || id, link: `https://www.facebook.com/${post_id || id}` }
}

const PUBBLICA = { instagram: pubblicaInstagram, facebook: pubblicaFacebook }

// ---------------------------------------------------------------------------
async function avvisa(oggetto, testo) {
  const a = process.env.SOCIAL_AVVISI_EMAIL || process.env.NEWSLETTER_ADMIN_EMAIL
  const k = process.env.BREVO_API_KEY
  const da = process.env.NEWSLETTER_FROM_EMAIL
  if (!a || !k || !da) return log('mail non inviata: mancano destinatario o Brevo')
  const html = `<pre style="font-family:inherit;white-space:pre-wrap">${testo.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])}</pre>`
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': k, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { email: da, name: 'Stopvolley social' },
      to: [{ email: a }],
      subject: oggetto,
      textContent: testo,
      htmlContent: html,
      tags: ['social'],
    }),
  }).catch((e) => ({ ok: false, statusText: e.message }))
  if (!res.ok) log('mail non inviata:', res.status ?? '', res.statusText)
}

// ---------------------------------------------------------------------------
const tuttiPost = () => JSON.parse(fs.readFileSync(CALENDARIO, 'utf8')).settimane.flatMap((s) => s.post)
const leggiStato = () => (fs.existsSync(STATO) ? JSON.parse(fs.readFileSync(STATO, 'utf8')) : {})
function scriviStato(s) {
  fs.mkdirSync(path.dirname(STATO), { recursive: true })
  fs.writeFileSync(STATO + '.tmp', JSON.stringify(s, null, 1))
  fs.renameSync(STATO + '.tmp', STATO)
}
const chiaveStato = (p) => `${p.data} ${p.ora} ${p.chiave}`
const urlImmagine = (p) => `${SITO}/api/social/card/${nomeCard(p)}.jpg`

async function immagineRaggiungibile(url) {
  const r = await fetch(url, { method: 'HEAD' }).catch(() => null)
  return Boolean(r?.ok && (r.headers.get('content-type') || '').includes('jpeg'))
}

// ---------------------------------------------------------------------------
async function verifica() {
  let ok = true
  const segna = (bene, msg) => { console.log(`${bene ? ' ok ' : ' KO '} ${msg}`); if (!bene) ok = false }
  segna(Boolean(TOKEN && PAGINA && IG), 'variabili META_PAGE_TOKEN, META_PAGE_ID, META_IG_USER_ID presenti')
  if (TOKEN && PAGINA && IG) {
    try {
      const pag = await graph('GET', PAGINA, { fields: 'name,instagram_business_account' })
      segna(true, `Pagina Facebook: ${pag.name}`)
      segna(pag.instagram_business_account?.id === IG, 'Instagram collegato alla Pagina è quello configurato')
      const ig = await graph('GET', IG, { fields: 'username' })
      segna(true, `Instagram: @${ig.username}`)
      const lim = await graph('GET', `${IG}/content_publishing_limit`, { fields: 'quota_usage,config' })
      const q = lim.data?.[0]
      segna(true, `pubblicazioni via API nelle ultime 24 ore: ${q?.quota_usage ?? '?'} su ${q?.config?.quota_total ?? '?'}`)
    } catch (e) {
      segna(false, `Graph API: ${e.message}`)
    }
  }
  segna(process.env.SOCIAL_ATTIVO === '1', `SOCIAL_ATTIVO=${process.env.SOCIAL_ATTIVO ?? '(vuoto)'} — con 1 il cron pubblica davvero`)
  console.log(`     si parte da: ${process.env.SOCIAL_DA || '(nessun limite)'} · piattaforme: ${PIATTAFORME.join(', ')}`)

  const ora = Date.now()
  const prossimi = tuttiPost().filter((p) => {
    const t = istanteRoma(p.data, p.ora).getTime()
    return t > ora - FINESTRA_ORE * 3600e3 && t < ora + 14 * 86400e3
  })
  for (const p of prossimi) {
    const img = await immagineRaggiungibile(urlImmagine(p))
    const lung = p.didascalia.length <= 2200 && (p.didascalia.match(/#/g) || []).length <= 30
    segna(img && lung, `${p.data} ${p.ora} ${p.rubrica}: ${img ? 'card online' : 'CARD MANCANTE ' + nomeCard(p) + '.jpg'}${lung ? '' : ', DIDASCALIA TROPPO LUNGA'}`)
  }
  process.exit(ok ? 0 : 1)
}

// ---------------------------------------------------------------------------
async function giro() {
  const prova = ha('prova')
  if (!prova && process.env.SOCIAL_ATTIVO !== '1') return // non ancora acceso: silenzio
  if (!prova && !(TOKEN && PAGINA && IG)) return log('SOCIAL_ATTIVO=1 ma mancano le variabili META_*')

  const adesso = arg('ora') ? istanteRoma(...arg('ora').split('T')) : new Date()
  const da = process.env.SOCIAL_DA || '0000-00-00'
  const stato = leggiStato()

  const dovuti = tuttiPost().filter((p) => {
    const t = istanteRoma(p.data, p.ora)
    return p.data >= da && t <= adesso && adesso - t < FINESTRA_ORE * 3600e3
  })

  for (const p of dovuti) {
    const k = chiaveStato(p)
    const voce = (stato[k] ??= {})
    const immagine = urlImmagine(p)
    for (const pf of PIATTAFORME) {
      const v = (voce[pf] ??= { tentativi: 0 })
      if (v.id || v.tentativi >= MAX_TENTATIVI) continue
      if (prova) { log(`[prova] ${pf}: ${p.data} ${p.ora} ${p.rubrica} — ${immagine}`); continue }

      try {
        if (!(await immagineRaggiungibile(immagine))) throw new Error(`card non trovata sul sito: ${immagine}`)
        const r = await PUBBLICA[pf](p, immagine)
        Object.assign(v, { id: r.id, link: r.link, quando: new Date().toISOString() })
        log(`${pf} ok: ${p.data} ${p.ora} ${p.rubrica} → ${r.link}`)
        scriviStato(stato)
        await avvisa(`Stopvolley: pubblicato su ${pf} — ${p.rubrica}`, `${p.data} ${p.ora} · ${p.rubrica}\n${r.link}\n\nPer la Storia (a mano, con adesivo link): ${p.storia || '-'}\nLink: ${p.linkBio}`)
      } catch (e) {
        v.tentativi++
        v.errore = e.message
        log(`${pf} ERRORE (${v.tentativi}/${MAX_TENTATIVI}): ${p.data} ${p.ora} ${p.rubrica}: ${e.message}`)
        scriviStato(stato)
        if (v.tentativi >= MAX_TENTATIVI) {
          await avvisa(`Stopvolley: NON pubblicato su ${pf} — ${p.rubrica}`, `${p.data} ${p.ora} · ${p.rubrica}\nErrore: ${e.message}\n\nDopo ${MAX_TENTATIVI} tentativi il programma si ferma su questo post: va pubblicato a mano.\nCard: ${immagine}`)
        }
      }
    }
  }
  if (prova && !dovuti.length) log(`[prova] nessun post da pubblicare alle ${adesso.toISOString()}`)
}

// ---------------------------------------------------------------------------
// Giorno di apertura: post extra e apertura, pubblicati subito e in ordine
// (su Instagram l'ultimo pubblicato compare per primo: l'apertura va per ultima)
async function apertura() {
  const prova = ha('prova')
  if (!(TOKEN && PAGINA && IG)) return log('mancano le variabili META_*')
  const lista = JSON.parse(fs.readFileSync(path.join(RADICE, 'social', 'apertura-extra-post.json'), 'utf8'))
  const stato = leggiStato()
  for (const [i, x] of lista.entries()) {
    const immagine = `${SITO}/api/social/card/${x.jpg}`
    const voce = (stato[`apertura ${x.id}`] ??= {})
    if (!(await immagineRaggiungibile(immagine))) return log(`STOP: card non trovata ${immagine}`)
    for (const pf of PIATTAFORME) {
      if (voce[pf]?.id) { log(`${pf} già fatto: ${x.id}`); continue }
      if (prova) { log(`[prova] ${pf}: ${x.id} — ${immagine}`); continue }
      try {
        const r = await PUBBLICA[pf]({ didascalia: x.ig, didascaliaFacebook: x.fb }, immagine)
        voce[pf] = { id: r.id, link: r.link, quando: new Date().toISOString() }
        scriviStato(stato)
        log(`${pf} ok: ${x.id} → ${r.link}`)
      } catch (e) {
        // ci si ferma: proseguire romperebbe l'ordine della griglia
        return log(`STOP ${pf} ${x.id}: ${e.message}`)
      }
    }
    if (!prova && i < lista.length - 1) await attesa(90e3)
  }
  log('apertura completata')
}

// il giro del cron non deve sovrapporsi a se stesso
const LUCCHETTO = STATO + '.lock'
if (ha('verifica')) {
  await verifica()
} else if (ha('apertura')) {
  await apertura()
} else {
  try {
    const st = fs.statSync(LUCCHETTO)
    if (Date.now() - st.mtimeMs < 30 * 60e3) process.exit(0)
  } catch {}
  fs.mkdirSync(path.dirname(LUCCHETTO), { recursive: true })
  fs.writeFileSync(LUCCHETTO, String(process.pid))
  try {
    await giro()
  } finally {
    fs.rmSync(LUCCHETTO, { force: true })
  }
}
