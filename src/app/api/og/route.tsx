import { ImageResponse } from '@vercel/og'
import type { NextRequest } from 'next/server'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ANTEPRIMA, RIQUADRO_FOTO, leggiFoto } from '@/lib/anteprima'

/**
 * Immagine di anteprima dei link condivisi (1200×630).
 *
 * Sul telefono si vede larga circa un terzo: per questo nessun testo sta sotto
 * i 30 px, tranne il credito della foto. Esce in JPEG e non in PNG, perché con
 * la foto un PNG peserebbe diverse centinaia di KB e WhatsApp scarta le
 * anteprime troppo pesanti.
 *
 * Gli indirizzi li compone src/lib/anteprima.ts; quelli vecchi, senza foto,
 * restano validi (li usa anche la newsletter).
 */
export const runtime = 'nodejs'

const PAPER  = '#F3EEE3'
const INK    = '#1C1A17'
const ACCENT = '#B54A2C'
const MUTED  = '#6B6559'
const CHIARO = '#E07A57' // terracotta schiarita: leggibile sul fondo scuro

const M = 56 // margine

/**
 * I font si leggono dal disco, non via HTTP dal sito stesso: dietro il proxy
 * Apache la richiesta all'indirizzo pubblico falliva, nessun font veniva
 * caricato e la generazione dell'immagine si interrompeva (errore 502).
 */
async function caricaFont(nome: string): Promise<ArrayBuffer | null> {
  try {
    const b = await readFile(path.join(process.cwd(), 'public', 'fonts', nome))
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
  } catch {
    return null
  }
}

/**
 * Foto già ritagliata alla misura esatta: sharp riduce molto meglio del
 * motore che compone l'immagine. Il taglio tiene la parte alta, dove sta il volto.
 */
async function preparaFoto(percorso: string): Promise<string | null> {
  const dati = await leggiFoto(percorso)
  if (!dati) return null
  try {
    const { default: sharp } = await import('sharp')
    const { w, h } = RIQUADRO_FOTO
    const { width = 0, height = 0 } = await sharp(dati).metadata()
    const scala = Math.max(w / width, h / height)
    const L = Math.max(w, Math.round(width * scala))
    const H = Math.max(h, Math.round(height * scala))
    const pronta = await sharp(dati)
      .resize(L, H, { fit: 'fill', kernel: 'lanczos3' })
      .extract({ left: Math.round((L - w) / 2), top: Math.round((H - h) * 0.15), width: w, height: h })
      .flatten({ background: PAPER })
      .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
      .toBuffer()
    return `data:image/jpeg;base64,${pronta.toString('base64')}`
  } catch {
    return null
  }
}

/** Corpo più grande che fa stare il testo su una riga (Bebas: circa 0,41 em a lettera). */
const corpo = (testo: string, larghezza: number, massimo: number, spaziatura = 0) =>
  Math.min(massimo, Math.floor(larghezza / (Math.max(testo.length, 1) * (0.41 + spaziatura))))

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const campo = (nome: string, max = 80) => (searchParams.get(nome) ?? '').slice(0, max)

  const type   = searchParams.get('type') ?? 'section'
  const winner = campo('winner').toUpperCase()
  const loser  = campo('loser').toUpperCase()
  const score  = campo('score', 60)
  const player = campo('player')
  const sub    = campo('sub')
  const cred   = campo('cred', 180)
  // la foto si mostra solo con il suo credito
  const foto   = cred ? await preparaFoto(searchParams.get('foto') ?? '') : null

  const [bebasData, serifData] = await Promise.all([
    caricaFont('BebasNeue-Regular.ttf'),
    caricaFont('SourceSerif4-Regular.ttf'),
  ])
  const fonts = [
    bebasData && { name: 'Bebas', data: bebasData, weight: 400 as const, style: 'normal' as const },
    serifData && { name: 'Serif', data: serifData, weight: 400 as const, style: 'normal' as const },
  ].filter(Boolean) as { name: string; data: ArrayBuffer; weight: 400; style: 'normal' }[]
  const bebas = bebasData ? '"Bebas"' : 'sans-serif'
  const serif = serifData ? '"Serif"' : 'serif'

  const partita = type === 'match' && winner !== ''
  const fondo   = partita ? PAPER : INK
  const testo   = partita ? INK : '#FFFFFF'
  const smorzato = partita ? MUTED : 'rgba(255,255,255,0.75)'
  const accento = partita ? ACCENT : CHIARO
  const largo   = ANTEPRIMA.width - 2 * M - (foto ? RIQUADRO_FOTO.w : 0)

  let centro: React.ReactNode
  if (partita) {
    const contesto = [[campo('tourn'), campo('year', 4)].filter(Boolean).join(' '), campo('round')].filter(Boolean).join(' · ').toUpperCase()
    const nomi = Math.min(corpo(winner, largo, 112), corpo(loser, largo, 112))
    centro = (
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: corpo(contesto, largo, 40, 0.05), letterSpacing: '0.05em', color: MUTED, fontFamily: bebas, lineHeight: 1, marginBottom: 22 }}>{contesto}</span>
        <span style={{ fontSize: nomi, color: ACCENT, fontFamily: bebas, lineHeight: 0.95 }}>{winner}</span>
        <span style={{ fontSize: 34, color: MUTED, fontFamily: serif, lineHeight: 1, margin: '4px 0 12px' }}>batte</span>
        <span style={{ fontSize: nomi, color: INK, fontFamily: bebas, lineHeight: 0.95 }}>{loser}</span>
        {score !== '' && (
          <span style={{ fontSize: corpo(score, largo, 64, 0.04), letterSpacing: '0.04em', color: INK, fontFamily: bebas, lineHeight: 1, marginTop: 20 }}>{score}</span>
        )}
      </div>
    )
  } else if (type === 'player' && player !== '') {
    const parti = player.toUpperCase().split(' ')
    const nome = parti.slice(0, -1).join(' ')
    const cognome = parti.at(-1) ?? ''
    centro = (
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {nome !== '' && <span style={{ fontSize: corpo(nome, largo, 80), color: smorzato, fontFamily: bebas, lineHeight: 1 }}>{nome}</span>}
        <span style={{ fontSize: corpo(cognome, largo, foto ? 190 : 230), color: testo, fontFamily: bebas, lineHeight: 0.95 }}>{cognome}</span>
        {sub !== '' && <span style={{ fontSize: corpo(sub, largo, 48, 0.03), letterSpacing: '0.03em', color: accento, fontFamily: bebas, lineHeight: 1, marginTop: 26 }}>{sub.toUpperCase()}</span>}
      </div>
    )
  } else {
    // «winner» è il campo usato dai vecchi indirizzi dei tornei
    const titolo = (campo('title') || campo('winner') || 'Archivio del tennis 1980–2002').toUpperCase()
    const righe = titolo.length > 16 ? 2 : 1
    centro = (
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: righe === 2 ? (foto ? 116 : 140) : corpo(titolo, largo, 190), color: testo, fontFamily: bebas, lineHeight: 0.95 }}>{titolo}</span>
        {sub !== '' && <span style={{ fontSize: corpo(sub, largo, 46, 0.03), letterSpacing: '0.03em', color: accento, fontFamily: bebas, lineHeight: 1, marginTop: 26 }}>{sub.toUpperCase()}</span>}
      </div>
    )
  }

  const png = new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: fondo, position: 'relative' }}>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between', padding: `${M}px ${M}px 44px` }}>
          <span style={{ fontSize: 42, letterSpacing: '0.2em', color: accento, fontFamily: bebas, lineHeight: 1 }}>STOPVOLLEY</span>
          {centro}
          <span style={{ fontSize: 30, letterSpacing: '0.06em', color: smorzato, fontFamily: bebas, lineHeight: 1 }}>ARCHIVIO DEL TENNIS 1980–2002</span>
        </div>
        {foto && (
          <div style={{ display: 'flex', width: RIQUADRO_FOTO.w, height: RIQUADRO_FOTO.h, position: 'relative' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={foto} width={RIQUADRO_FOTO.w} height={RIQUADRO_FOTO.h} alt="" />
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, display: 'flex', padding: '36px 16px 10px', backgroundImage: 'linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.7))' }}>
              <span style={{ fontSize: 15, lineHeight: 1.3, color: 'rgba(255,255,255,0.92)', fontFamily: serif }}>{`Foto: ${cred}`}</span>
            </div>
          </div>
        )}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 10, background: ACCENT, display: 'flex' }} />
      </div>
    ),
    { ...ANTEPRIMA, fonts },
  )

  try {
    const { default: sharp } = await import('sharp')
    // 4:4:4: senza, i bordi delle scritte rosse sbavano
    const jpg = await sharp(Buffer.from(await png.clone().arrayBuffer()))
      .jpeg({ quality: 90, chromaSubsampling: '4:4:4', mozjpeg: true })
      .toBuffer()
    return new Response(new Uint8Array(jpg), {
      headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, immutable, no-transform, max-age=31536000' },
    })
  } catch {
    return png
  }
}
