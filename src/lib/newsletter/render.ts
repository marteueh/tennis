/**
 * Impaginazione di un numero: HTML per le email (tabelle e stili in linea,
 * che reggono anche Gmail e Outlook) e versione solo testo.
 * La stessa funzione serve l'anteprima di approvazione, l'invio e la
 * versione web dei numeri usciti.
 */
import { PUBLIC_URL, SOCIAL } from '@/lib/site'
import type { Contenuto } from './contenuti'

export interface Numero {
  month: string
  subject: string
  content: Contenuto
  editorial: string | null
  match_story: string | null
}

interface Opzioni {
  /** link personale di disiscrizione; assente nell'anteprima e sul web */
  unsubscribeUrl?: string
  /** riga in testa all'email di approvazione */
  avviso?: string
}

const CARTA = '#F3EEE3'
const INCHIOSTRO = '#1C1A17'
const TERRACOTTA = '#B54A2C'
const ORO = '#9C7C3E'
const GRIGIO = '#7C7568'
const SERIF = "Georgia, 'Times New Roman', serif"
const SANS = "'Helvetica Neue', Arial, sans-serif"

const esc = (s: string | null | undefined) =>
  (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Paragrafi da testo libero: riga vuota = nuovo paragrafo. */
const paragrafi = (t: string, stile: string) =>
  t.trim().split(/\n\s*\n/).map((p) => `<p style="${stile}">${esc(p).replace(/\n/g, '<br>')}</p>`).join('')

const utm = (path: string, mese: string) =>
  `${PUBLIC_URL}${path}?utm_source=newsletter&utm_medium=email&utm_campaign=${mese}`

const sezione = (titolo: string, corpo: string) => `
  <tr><td style="padding:28px 32px 0">
    <p style="margin:0 0 10px;font:600 11px/1.4 ${SANS};letter-spacing:.16em;text-transform:uppercase;color:${ORO}">${esc(titolo)}</p>
    ${corpo}
  </td></tr>`

const P = `margin:0 0 12px;font:16px/1.6 ${SERIF};color:${INCHIOSTRO}`
const PICCOLO = `margin:0 0 8px;font:14px/1.55 ${SANS};color:${INCHIOSTRO}`
const LINK = `color:${TERRACOTTA};text-decoration:underline`

export function renderHtml(n: Numero, o: Opzioni = {}): string {
  const c = n.content
  const blocchi: string[] = []

  if (n.editorial?.trim()) {
    blocchi.push(`<tr><td style="padding:28px 32px 0">${paragrafi(n.editorial, `${P};font-style:italic`)}</td></tr>`)
  }

  if (c.partita) {
    const p = c.partita
    const og = `${PUBLIC_URL}/api/og?type=match&winner=${encodeURIComponent(p.vincitore)}&loser=${encodeURIComponent(p.sconfitto)}&score=${encodeURIComponent(p.punteggio)}&tourn=${encodeURIComponent(p.torneo)}&year=${p.anno}`
    const dati = [
      p.durata && `Durata: ${p.durata}`,
      p.ace.vincitore != null && p.ace.sconfitto != null && `Ace: ${p.ace.vincitore} a ${p.ace.sconfitto}`,
    ].filter(Boolean).join(' · ')
    const racconto = n.match_story?.trim() || ''
    blocchi.push(sezione(
      p.motivo === 'anniversario' ? `La partita del mese · ${c.anno - p.anno} anni fa` : 'La partita del mese',
      `<a href="${utm(`/partite/${p.slug}`, n.month)}"><img src="${esc(og)}" width="536" alt="${esc(`${p.vincitore} – ${p.sconfitto}, ${p.torneo} ${p.anno}`)}" style="display:block;width:100%;max-width:536px;height:auto;border:0;margin:0 0 14px"></a>
       <p style="margin:0 0 4px;font:600 22px/1.25 ${SERIF};color:${INCHIOSTRO}">${esc(p.vincitore)} – ${esc(p.sconfitto)}</p>
       <p style="margin:0 0 12px;font:14px/1.5 ${SANS};color:${GRIGIO}">${esc(p.torneo)} ${p.anno}, ${esc(p.turno)} · ${esc(p.punteggio)}</p>
       ${racconto ? paragrafi(racconto, P) : ''}
       ${dati ? `<p style="${PICCOLO};color:${GRIGIO}">${esc(dati)}</p>` : ''}
       <p style="${PICCOLO}"><a href="${utm(`/partite/${p.slug}`, n.month)}" style="${LINK}">${p.video ? 'Scheda completa e video della partita' : 'Scheda completa della partita'}</a></p>`,
    ))
  }

  if (c.accadde.voci.length) {
    blocchi.push(sezione(c.accadde.titolo, c.accadde.voci.map((v) => `
      <p style="${PICCOLO}"><strong style="font-family:${SANS};color:${TERRACOTTA}">${v.anno}</strong>
      <span style="color:${GRIGIO}"> · ${v.anniFa} anni fa</span><br>
      ${v.slug ? `<a href="${utm(`/partite/${v.slug}`, n.month)}" style="color:${INCHIOSTRO};text-decoration:none">${esc(v.testo)}</a>` : esc(v.testo)}</p>`).join('')))
  }

  if (c.numero) {
    blocchi.push(sezione('Il numero del mese', `
      <p style="margin:0;font:700 56px/1 ${SANS};color:${TERRACOTTA}">${esc(c.numero.valore)}</p>
      <p style="margin:4px 0 10px;font:600 18px/1.3 ${SERIF};color:${INCHIOSTRO}">${esc(c.numero.titolo)}</p>
      <p style="${PICCOLO}">${esc(c.numero.testo)} <a href="${utm(`/partite/${c.numero.slug}`, n.month)}" style="${LINK}">La partita</a></p>`))
  }

  if (c.compleanni.length) {
    blocchi.push(sezione(`Nati a ${c.meseNome}`, c.compleanni.map((g) => `
      <p style="${PICCOLO}"><a href="${utm(`/giocatori/${g.slug}`, n.month)}" style="color:${INCHIOSTRO};font-weight:600;text-decoration:none">${esc(g.nome)}</a>
      <span style="color:${GRIGIO}"> · ${g.giorno} ${c.meseNome} ${g.annoNascita}${g.ranking ? ` · best ranking n. ${g.ranking}` : ''}</span></p>`).join('')))
  }

  const nv = c.novita
  if (nv.video.length || nv.fotoTotale) {
    const righe: string[] = []
    if (nv.video.length) {
      righe.push(`<p style="${PICCOLO}">Nuovi video in archivio: ${nv.video.map((v) => `<a href="${utm(`/partite/${v.slug}`, n.month)}" style="${LINK}">${esc(v.titolo)}</a>`).join(', ')}.</p>`)
    }
    if (nv.fotoTotale) {
      righe.push(`<p style="${PICCOLO}">${nv.fotoTotale === 1 ? 'Una nuova foto' : `${nv.fotoTotale} nuove foto`} nelle schede giocatore, tra cui ${nv.foto.map((f) => `<a href="${utm(`/giocatori/${f.slug}`, n.month)}" style="${LINK}">${esc(f.nome)}</a>`).join(', ')}.</p>`)
    }
    blocchi.push(sezione('Novità sul sito', righe.join('')))
  }

  // i profili social stanno sopra il piede, in chiaro: sono l'invito, il piede è la nota legale
  const seguici = `Il martedì un numero, la domenica una partita: seguici su ${SOCIAL.map((s) => `<a href="${esc(s.url)}" style="${LINK}">${s.nome}</a>`).join(' e ')}.`

  const piede = [
    `Ricevi questa email perché hai chiesto la newsletter mensile di Stopvolley.`,
    o.unsubscribeUrl ? `<a href="${esc(o.unsubscribeUrl)}" style="color:${GRIGIO}">Disiscriviti con un clic</a>.` : '',
    `Statistiche: dataset di Jeff Sackmann (CC BY-NC-SA 4.0).`,
  ].filter(Boolean).join(' ')

  return `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(n.subject)}</title></head>
<body style="margin:0;padding:0;background:${CARTA}">
${o.avviso ? `<div style="padding:14px 20px;background:${INCHIOSTRO};color:#fff;font:14px/1.5 ${SANS}">${o.avviso}</div>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CARTA}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#FFFFFF;border-top:3px solid ${TERRACOTTA}">
  <tr><td style="padding:28px 32px 0">
    <p style="margin:0;font:700 22px/1 ${SANS};letter-spacing:.18em;color:${TERRACOTTA}">STOPVOLLEY</p>
    <p style="margin:6px 0 0;font:12px/1.4 ${SANS};letter-spacing:.08em;color:${GRIGIO}">Archivio del tennis 1980–2002 · ${esc(c.meseNome)} ${c.anno}</p>
  </td></tr>
  ${blocchi.join('\n')}
  <tr><td style="padding:32px">
    <p style="${PICCOLO};margin:0 0 16px">${seguici}</p>
    <p style="margin:0;padding-top:16px;border-top:1px solid #E6E0D4;font:12px/1.6 ${SANS};color:${GRIGIO}">${piede}</p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`
}

export function renderText(n: Numero, o: Opzioni = {}): string {
  const c = n.content
  const r: string[] = [`STOPVOLLEY — ${c.meseNome} ${c.anno}`, '']
  if (n.editorial?.trim()) r.push(n.editorial.trim(), '')
  if (c.partita) {
    const p = c.partita
    r.push('LA PARTITA DEL MESE', `${p.vincitore} – ${p.sconfitto}`, `${p.torneo} ${p.anno}, ${p.turno} · ${p.punteggio}`)
    if (n.match_story?.trim()) r.push('', n.match_story.trim())
    r.push(`${PUBLIC_URL}/partite/${p.slug}`, '')
  }
  if (c.accadde.voci.length) {
    r.push(c.accadde.titolo.toUpperCase(), ...c.accadde.voci.map((v) => `${v.anno} (${v.anniFa} anni fa) — ${v.testo}`), '')
  }
  if (c.numero) r.push('IL NUMERO DEL MESE', `${c.numero.valore} ${c.numero.titolo}`, c.numero.testo, '')
  if (c.compleanni.length) {
    r.push(`NATI A ${c.meseNome.toUpperCase()}`, ...c.compleanni.map((g) => `${g.nome} — ${g.giorno} ${c.meseNome} ${g.annoNascita}`), '')
  }
  if (c.novita.video.length || c.novita.fotoTotale) {
    r.push('NOVITÀ SUL SITO')
    if (c.novita.video.length) r.push(`Nuovi video: ${c.novita.video.map((v) => v.titolo).join(', ')}`)
    if (c.novita.fotoTotale) r.push(`Nuove foto nelle schede giocatore: ${c.novita.fotoTotale}`)
    r.push('')
  }
  r.push(`Seguici: ${SOCIAL.map((s) => `${s.nome} ${s.url}`).join(' · ')}`, '')
  r.push('—', 'Ricevi questa email perché hai chiesto la newsletter mensile di Stopvolley.')
  if (o.unsubscribeUrl) r.push(`Disiscriviti: ${o.unsubscribeUrl}`)
  return r.join('\n')
}
