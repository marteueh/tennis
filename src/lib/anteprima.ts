import { readFile } from 'node:fs/promises'
import path from 'node:path'
import FOTO_EPOCA from '../../database/foto_epoca.json'
import type { Match, Player } from '@/lib/types'
import { ROUND_LABELS } from '@/lib/types'
import { playerFullName } from '@/lib/utils'

/**
 * Immagini di anteprima dei link (Open Graph): quelle che WhatsApp, Facebook,
 * X e Telegram mostrano quando si condivide una pagina. Le disegna /api/og;
 * qui si sceglie la foto e si compone l'indirizzo.
 *
 * VERSIONE va aumentata a ogni modifica della grafica: le immagini restano in
 * cache un anno e i social le riscaricano solo se l'indirizzo cambia.
 */
const VERSIONE = '3'

export const ANTEPRIMA = { width: 1200, height: 630 }
/** Riquadro della foto dentro l'anteprima. */
export const RIQUADRO_FOTO = { w: 450, h: 630 }
/** Oltre questo ingrandimento la foto si sgrana: meglio la grafica senza foto. */
const INGRANDIMENTO_MASSIMO = 1.5
/** Una foto d'epoca un po' granulosa stona meno di un ritratto di oggi. */
const INGRANDIMENTO_MASSIMO_EPOCA = 1.8

type Foto = { file: string; credito: string }
type ConFoto = Pick<Player, 'slug' | 'first_name' | 'last_name' | 'photo_url' | 'photo_credit'>

const EPOCA = FOTO_EPOCA as Record<string, { file: string; credito: string }[]>

// Stesso criterio delle card social (database/genera_calendario_social.mjs):
// fuori le foto con licenza non verificata.
const FOTO_NON_VERIFICATE = new Set([
  'roger-smith', 'mahesh-bhupathi', 'ricardo-cano', 'tomas-smid', 'fernando-vicente',
  'mike-bryan', 'alex-kim', 'adriano-panatta',
])

/** Legge una foto di public/players o public/foto-epoca: nessun altro percorso. */
export async function leggiFoto(percorso: string): Promise<Buffer | null> {
  const m = percorso.match(/^\/(players|foto-epoca)\/([a-z0-9-]+\.(?:jpg|png))$/)
  if (!m) return null
  try {
    return await readFile(path.join(process.cwd(), 'public', m[1], m[2]))
  } catch {
    return null
  }
}

/**
 * Larghezza e altezza lette dall'intestazione del file. Niente sharp: sul
 * server non si carica (processore senza le istruzioni che richiede).
 */
function misure(b: Buffer): { width: number; height: number } | null {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) {
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
  }
  if (b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return null
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null
    const segno = b[i + 1]
    if (segno === 0xff) { i++; continue } // byte di riempimento
    // SOF0–SOF15, esclusi DHT (C4), JPG (C8) e DAC (CC)
    if (segno >= 0xc0 && segno <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(segno)) {
      return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) }
    }
    i += 2 + b.readUInt16BE(i + 2)
  }
  return null
}

const esiti = new Map<string, Promise<boolean>>()
/** La foto riempie il riquadro senza sgranarsi? (risposta tenuta in memoria) */
function abbastanzaGrande(percorso: string): Promise<boolean> {
  let esito = esiti.get(percorso)
  if (!esito) {
    esito = (async () => {
      const dati = await leggiFoto(percorso)
      if (!dati) return false
      const m = misure(dati)
      if (!m?.width || !m.height) return false
      return Math.max(RIQUADRO_FOTO.w / m.width, RIQUADRO_FOTO.h / m.height)
        <= (percorso.startsWith('/foto-epoca/') ? INGRANDIMENTO_MASSIMO_EPOCA : INGRANDIMENTO_MASSIMO)
    })().catch(() => false)
    esiti.set(percorso, esito)
  }
  return esito
}

/** Prima foto utilizzabile: d'epoca, poi della scheda; giocatori nell'ordine dato. */
async function scegliFoto(giocatori: (ConFoto | null | undefined)[]): Promise<Foto | null> {
  for (const g of giocatori) {
    if (!g) continue
    const candidate: Foto[] = (EPOCA[g.slug] ?? []).map((f) => ({ file: `/foto-epoca/${f.file}`, credito: f.credito }))
    if (g.photo_url && g.photo_credit && !FOTO_NON_VERIFICATE.has(g.slug)) {
      candidate.push({ file: g.photo_url, credito: g.photo_credit.replace(/\s+/g, ' ').trim() })
    }
    for (const f of candidate) {
      if (await abbastanzaGrande(f.file)) {
        return { file: f.file, credito: `${g.first_name} ${g.last_name} · ${f.credito}` }
      }
    }
  }
  return null
}

function immagine(campi: Record<string, string>, foto: Foto | null, alt: string) {
  const q = new URLSearchParams({ v: VERSIONE, ...campi })
  if (foto) {
    q.set('foto', foto.file)
    q.set('cred', foto.credito)
  }
  return { url: `/api/og?${q}`, ...ANTEPRIMA, type: 'image/jpeg', alt }
}

export async function anteprimaPartita(m: Match, alt: string) {
  return immagine({
    type:   'match',
    winner: m.winner ? playerFullName(m.winner) : 'N/D',
    loser:  m.loser ? playerFullName(m.loser) : 'N/D',
    score:  m.score ?? '',
    tourn:  m.tournament?.name ?? '',
    year:   String(m.year),
    round:  ROUND_LABELS[m.round] ?? m.round,
  }, await scegliFoto([m.winner, m.loser]), alt)
}

export async function anteprimaGiocatore(p: Player) {
  const nome = playerFullName(p)
  const anni = p.active_from && p.active_to ? `${p.active_from}–${p.active_to}` : ''
  const merito = p.grand_slams > 0
    ? `${p.grand_slams} ${p.grand_slams === 1 ? 'titolo' : 'titoli'} dello Slam`
    : p.atp_peak_rank ? `N. ${p.atp_peak_rank} del mondo` : ''
  return immagine({ type: 'player', player: nome, sub: [merito, anni].filter(Boolean).join(' · ') }, await scegliFoto([p]), nome)
}

/** Per ogni Slam la foto di un suo campione fra il 1980 e il 2002. */
const CAMPIONE: Record<string, [slug: string, nome: string, cognome: string]> = {
  'australian-open': ['ivan-lendl', 'Ivan', 'Lendl'],
  'roland-garros':   ['bjorn-borg', 'Björn', 'Borg'],
  'wimbledon':       ['boris-becker', 'Boris', 'Becker'],
  'us-open':         ['john-mcenroe', 'John', 'McEnroe'],
}

export async function anteprimaTorneo(slug: string, nome: string, sotto: string) {
  const c = CAMPIONE[slug]
  const foto = c
    ? await scegliFoto([{ slug: c[0], first_name: c[1], last_name: c[2], photo_url: null, photo_credit: null }])
    : null
  return immagine({ type: 'section', title: nome, sub: sotto }, foto, nome)
}

/** Edizione di un torneo: la foto è quella di chi l'ha vinta. */
export async function anteprimaEdizione(nome: string, vincitore: Player | null | undefined) {
  const sotto = vincitore ? `Vince ${playerFullName(vincitore)}` : 'Il tabellone completo'
  return immagine({ type: 'section', title: nome, sub: sotto }, await scegliFoto([vincitore]), nome)
}

/** Home e pagine senza un'immagine propria (usata dal layout). */
export const ANTEPRIMA_SITO = immagine(
  { type: 'section', title: 'Il tennis dal 1980 al 2002', sub: 'Partite, statistiche e video degli Slam' },
  { file: `/foto-epoca/${EPOCA['boris-becker'][0].file}`, credito: `Boris Becker · ${EPOCA['boris-becker'][0].credito}` },
  'Stopvolley — archivio del tennis 1980–2002',
)
