import { ImageResponse } from '@vercel/og'
import type { NextRequest } from 'next/server'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * Generatore delle card Instagram.
 *
 * Stessa lingua visiva di /api/og (carta, terracotta, Bebas per i numeri) ma
 * nei formati del feed: 1080×1080 e 1080×1350. Le card del piano editoriale si
 * producono da qui con database/genera_card_social.mjs, così l'identità del
 * sito e quella del profilo restano la stessa cosa e non due lavori paralleli.
 *
 * Esempi:
 *   /api/social?t=stat&f=1x1&k=LA%20STATISTICA&n=42&h=ace%20in%20una%20partita&s=Goran%20Ivanisevic…
 *   /api/social?t=match&f=4x5&winner=Andre%20Agassi&loser=Pete%20Sampras&score=…&tourn=Australian%20Open&year=1995
 */

export const runtime = 'nodejs'

const PAPER  = '#F3EEE3'
const INK    = '#1C1A17'
const ACCENT = '#B54A2C'
const GOLD   = '#9C7C3E'
const MUTED  = '#7C7568'

const FORMATI: Record<string, { w: number; h: number }> = {
  '1x1':  { w: 1080, h: 1080 },
  '4x5':  { w: 1080, h: 1350 },
  '9x16': { w: 1080, h: 1920 },
}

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
 * Foto del giocatore, letta dal disco come per i font. Si accettano solo i
 * file di public/players e public/foto-epoca: il parametro arriva dall'URL e non deve poter
 * puntare altrove.
 */
async function caricaFoto(percorso: string): Promise<string | null> {
  const m = percorso.match(/^\/(players|foto-epoca)\/([a-z0-9-]+\.(jpg|png))$/)
  if (!m) return null
  try {
    const b = await readFile(path.join(process.cwd(), 'public', m[1], m[2]))
    return `data:image/${m[3] === 'png' ? 'png' : 'jpeg'};base64,${b.toString('base64')}`
  } catch {
    return null
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)

  const tipo    = searchParams.get('t') ?? 'stat'
  const formato = FORMATI[searchParams.get('f') ?? '1x1'] ?? FORMATI['1x1']

  const kicker  = searchParams.get('k') ?? ''
  const numero  = searchParams.get('n') ?? ''
  const titolo  = searchParams.get('h') ?? ''
  const sotto   = searchParams.get('s') ?? ''
  const nota    = searchParams.get('nota') ?? ''
  // messaggio: la frase del post, grande, al centro della card (formato editoriale)
  const messaggio = (searchParams.get('m') ?? '').slice(0, 160)

  const winner  = searchParams.get('winner') ?? ''
  const loser   = searchParams.get('loser')  ?? ''
  const score   = searchParams.get('score')  ?? ''
  const tourn   = searchParams.get('tourn')  ?? ''
  const year    = searchParams.get('year')   ?? ''
  const round   = searchParams.get('round')  ?? ''
  // foto: percorso /players/… e credito (autore e licenza), obbligatorio con la foto
  const credito = (searchParams.get('cred') ?? '').slice(0, 140)
  const foto    = credito ? await caricaFoto(searchParams.get('foto') ?? '') : null

  const [bebasData, serifData, serifBoldData] = await Promise.all([
    caricaFont('BebasNeue-Regular.ttf'),
    caricaFont('SourceSerif4-Regular.ttf'),
    caricaFont('SourceSerif4-SemiBold.ttf'),
  ])

  const fonts = [
    bebasData     && { name: 'Bebas', data: bebasData,     weight: 400 as const, style: 'normal' as const },
    serifData     && { name: 'Serif', data: serifData,     weight: 400 as const, style: 'normal' as const },
    serifBoldData && { name: 'Serif', data: serifBoldData, weight: 600 as const, style: 'normal' as const },
  ].filter(Boolean) as { name: string; data: ArrayBuffer; weight: 400 | 600; style: 'normal' }[]

  // Satori conosce solo i font che gli passiamo: qui i ruoli sono due,
  // Bebas per etichette e numeri, Source Serif per i testi da leggere.
  // Un fontFamily "sans-serif" ricadrebbe comunque sul primo font caricato,
  // quindi lo evitiamo e diciamo sempre quale dei due vogliamo.
  const bebas = bebasData ? '"Bebas"' : 'sans-serif'
  const serif = serifData ? '"Serif"' : 'serif'

  // scala: le misure sono pensate su 1080 di lato, il 4x5 respira di più in altezza
  const P = 84 // padding
  const scuro = tipo === 'player' || tipo === 'cover'

  const sfondo = scuro ? INK : PAPER
  const testo  = scuro ? '#FFFFFF' : INK
  const tenue  = scuro ? 'rgba(255,255,255,0.35)' : MUTED

  const Griglia = () => (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        backgroundImage: scuro
          ? 'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)'
          : 'linear-gradient(rgba(28,26,23,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(28,26,23,0.045) 1px, transparent 1px)',
        backgroundSize: '60px 60px',
      }}
    />
  )

  const Testata = () => (
    <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
      <span style={{ fontSize: 26, letterSpacing: '0.24em', color: ACCENT, fontFamily: bebas }}>
        STOPVOLLEY
      </span>
      <div style={{ flex: 1, display: 'flex' }} />
      {kicker !== '' && (
        <span
          style={{
            fontSize: 18,
            letterSpacing: '0.16em',
            color: tenue,
            fontFamily: bebas,
            textTransform: 'uppercase',
          }}
        >
          {kicker}
        </span>
      )}
    </div>
  )

  const PiePagina = () => (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        borderTop: scuro ? '1px solid rgba(255,255,255,0.12)' : '1px solid rgba(28,26,23,0.12)',
        paddingTop: 26,
      }}
    >
      <span style={{ fontSize: 20, color: tenue, fontFamily: bebas }}>stopvolley.it</span>
      <span style={{ fontSize: 18, color: GOLD, fontFamily: bebas, letterSpacing: '0.1em' }}>
        {nota || 'ARCHIVIO TENNIS 1980–2002'}
      </span>
    </div>
  )

  const Foto = ({ w, h }: { w: number; h: number }) =>
    foto ? (
      <div style={{ display: 'flex', flexDirection: 'column', width: w }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={foto} width={w} height={h} style={{ objectFit: 'cover', objectPosition: 'center 25%' }} alt="" />
        <span style={{ fontSize: 15, color: tenue, fontFamily: serif, marginTop: 8, lineHeight: 1.3 }}>
          {`Foto: ${credito}`}
        </span>
      </div>
    ) : null

  let corpo: React.ReactNode

  // con la foto: testo a sinistra, foto verticale a destra (i ritratti sono
  // quasi tutti verticali: una fascia orizzontale taglierebbe i volti)
  const conFoto = (testo: React.ReactNode) =>
    foto ? (
      <div style={{ display: 'flex', flex: 1, alignItems: 'center', gap: 44 }}>
        {testo}
        <Foto w={formato.h > formato.w ? 380 : 320} h={formato.h > formato.w ? 640 : 470} />
      </div>
    ) : testo

  if (tipo === 'match') {
    corpo = conFoto(
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center' }}>
        <span
          style={{
            fontSize: 22,
            letterSpacing: '0.14em',
            color: MUTED,
            fontFamily: bebas,
            textTransform: 'uppercase',
            marginBottom: 40,
          }}
        >
          {[tourn, year, round].filter(Boolean).join(' · ')}
        </span>

        <span style={{ fontSize: foto ? 78 : 104, color: ACCENT, lineHeight: 1, fontFamily: bebas, letterSpacing: '0.02em' }}>
          {winner.toUpperCase()}
        </span>

        <span
          style={{
            fontSize: 26,
            color: MUTED,
            fontFamily: serif,
            fontStyle: 'italic',
            marginTop: 22,
            marginBottom: 22,
          }}
        >
          batte
        </span>

        <span style={{ fontSize: foto ? 54 : 68, color: 'rgba(28,26,23,0.32)', lineHeight: 1, fontFamily: bebas, letterSpacing: '0.02em' }}>
          {loser.toUpperCase()}
        </span>

        {score !== '' && (
          <span
            style={{
              fontSize: 44,
              color: INK,
              fontFamily: bebas,
              letterSpacing: '0.08em',
              marginTop: 44,
            }}
          >
            {score}
          </span>
        )}

        {sotto !== '' && (
          <span
            style={{
              fontSize: 24,
              color: MUTED,
              fontFamily: bebas,
              letterSpacing: '0.14em',
              marginTop: 22,
            }}
          >
            {sotto.toUpperCase()}
          </span>
        )}

        {titolo !== '' && (
          <span
            style={{
              fontSize: 34,
              lineHeight: 1.45,
              color: INK,
              fontFamily: serif,
              fontStyle: 'italic',
              marginTop: 40,
            }}
          >
            {titolo}
          </span>
        )}
      </div>
    )
  } else if (tipo === 'player') {
    const parti = titolo.split(' ')
    const nome    = parti.length > 1 ? parti.slice(0, -1).join(' ') : ''
    const cognome = parti.at(-1) ?? titolo

    corpo = conFoto(
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center' }}>
        {nome !== '' && (
          <span style={{ fontSize: foto ? 44 : 54, color: 'rgba(255,255,255,0.4)', lineHeight: 1, fontFamily: bebas, letterSpacing: '0.05em' }}>
            {nome.toUpperCase()}
          </span>
        )}
        <span style={{ fontSize: foto ? 96 : 132, color: '#FFFFFF', lineHeight: 0.92, fontFamily: bebas, letterSpacing: '0.02em' }}>
          {cognome.toUpperCase()}
        </span>
        {numero !== '' && (
          <span style={{ fontSize: foto ? 80 : 96, color: ACCENT, lineHeight: 1, fontFamily: bebas, marginTop: 48 }}>
            {numero}
          </span>
        )}
        {sotto !== '' && (
          <span style={{ fontSize: foto ? 26 : 30, color: 'rgba(255,255,255,0.75)', fontFamily: serif, lineHeight: 1.5, marginTop: 18 }}>
            {sotto}
          </span>
        )}
      </div>
    )
  } else if (tipo === 'quote' || tipo === 'cultura') {
    corpo = (
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center' }}>
        {numero !== '' && (
          <span style={{ fontSize: 88, color: GOLD, lineHeight: 1, fontFamily: bebas, marginBottom: 28 }}>
            {numero}
          </span>
        )}
        <span
          style={{
            fontSize: tipo === 'quote' ? 46 : 52,
            lineHeight: 1.35,
            color: INK,
            fontFamily: serif,
            fontStyle: tipo === 'quote' ? 'italic' : 'normal',
            fontWeight: tipo === 'quote' ? 400 : 600,
          }}
        >
          {tipo === 'quote' ? `«${titolo}»` : titolo}
        </span>
        {sotto !== '' && (
          <span style={{ fontSize: 28, lineHeight: 1.6, color: MUTED, fontFamily: bebas, marginTop: 36 }}>
            {sotto}
          </span>
        )}
      </div>
    )
  } else if (tipo === 'cover') {
    corpo = (
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center' }}>
        <span style={{ fontSize: 120, color: '#FFFFFF', lineHeight: 0.95, fontFamily: bebas }}>
          {titolo.toUpperCase()}
        </span>
        {sotto !== '' && (
          <span style={{ fontSize: 32, color: 'rgba(255,255,255,0.6)', fontFamily: serif, fontStyle: 'italic', marginTop: 28 }}>
            {sotto}
          </span>
        )}
      </div>
    )
  } else {
    // stat — il formato base: un numero enorme e una frase che lo qualifica;
    // con la foto il testo sta a sinistra e la foto in colonna a destra
    const testoStat = (
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center' }}>
        <span
          style={{
            fontSize: foto ? (numero.length > 3 ? 170 : 220) : numero.length > 5 ? 190 : 260,
            color: ACCENT,
            lineHeight: 0.86,
            fontFamily: bebas,
            letterSpacing: '-0.01em',
          }}
        >
          {numero}
        </span>
        <span style={{ fontSize: foto ? 44 : 52, lineHeight: 1.3, color: INK, fontFamily: serif, fontWeight: 600, marginTop: 36 }}>
          {titolo}
        </span>
        {sotto !== '' && (
          <span style={{ fontSize: 28, lineHeight: 1.6, color: MUTED, fontFamily: bebas, marginTop: 28 }}>
            {sotto}
          </span>
        )}
      </div>
    )
    corpo = conFoto(testoStat)
  }

  // ── Formato editoriale (dal 24/12/2026) ────────────────────────────────
  // Con il messaggio: foto a tutta larghezza in alto, poi il fatto (numero o
  // risultato) e la frase in corpo grande, in fondo l'invito a commentare.
  // Pensato per lo schermo del telefono: nessun testo sotto i 30 px.
  if (messaggio !== '' && (tipo === 'stat' || tipo === 'match' || tipo === 'player')) {
    const W = formato.w, H = formato.h
    const M = 68
    const corpoMsg = messaggio.length <= 60 ? 72 : messaggio.length <= 100 ? 62 : 54
    const scuroEd = tipo === 'player'
    const fondo = scuroEd ? INK : PAPER
    const inchiostro = scuroEd ? '#FFFFFF' : INK
    const smorzato = scuroEd ? 'rgba(255,255,255,0.6)' : MUTED
    const contesto = tipo === 'match' ? [tourn, year, round].filter(Boolean).join(' · ') : sotto

    let fatto: React.ReactNode
    if (tipo === 'stat') {
      fatto = (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: numero.length > 4 ? 150 : 200, color: ACCENT, lineHeight: 0.82, fontFamily: bebas }}>{numero}</span>
          {titolo !== '' && (
            <span style={{ fontSize: 48, color: inchiostro, lineHeight: 1.02, fontFamily: bebas, letterSpacing: '0.02em', marginTop: 14 }}>
              {titolo.toUpperCase()}
            </span>
          )}
        </div>
      )
    } else if (tipo === 'match') {
      const cognome = (n: string) => n.split(' ').slice(-1)[0] ?? n
      fatto = (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 100, color: ACCENT, lineHeight: 0.92, fontFamily: bebas }}>{cognome(winner).toUpperCase()}</span>
          <span style={{ fontSize: 38, color: smorzato, fontFamily: serif, fontStyle: 'italic', margin: '6px 0 4px' }}>batte</span>
          <span style={{ fontSize: 100, color: inchiostro, lineHeight: 0.92, fontFamily: bebas }}>{cognome(loser).toUpperCase()}</span>
          {score !== '' && (
            <span style={{ fontSize: 56, color: inchiostro, fontFamily: bebas, letterSpacing: '0.06em', marginTop: 10 }}>{score}</span>
          )}
        </div>
      )
    } else {
      fatto = (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 104, color: '#FFFFFF', lineHeight: 0.9, fontFamily: bebas }}>{titolo.toUpperCase()}</span>
          {numero !== '' && <span style={{ fontSize: 104, color: ACCENT, lineHeight: 0.9, fontFamily: bebas }}>{numero}</span>}
        </div>
      )
    }

    // in alto: a sinistra il fatto, a destra la foto in verticale (i ritratti
    // d'epoca sono verticali: una fascia orizzontale taglierebbe i volti)
    const altoTesta = foto ? Math.round(H * 0.5) : 0
    const largFoto = 430
    return new ImageResponse(
      (
        <div style={{ display: 'flex', flexDirection: 'column', width: W, height: H, background: fondo, position: 'relative' }}>
          <div style={{ display: 'flex', position: 'absolute', top: 0, left: 0, right: 0, height: 10, background: ACCENT }} />
          <div style={{ display: 'flex', minHeight: altoTesta }}>
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: `64px ${M}px 0 ${M}px`, justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: 30, letterSpacing: '0.24em', color: ACCENT, fontFamily: bebas }}>STOPVOLLEY</span>
                <span style={{ fontSize: 36, letterSpacing: '0.14em', color: inchiostro, fontFamily: bebas, marginTop: 6 }}>{kicker}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', paddingBottom: 8 }}>
                {contesto !== '' && (
                  <span style={{ fontSize: 30, lineHeight: 1.15, letterSpacing: '0.06em', color: smorzato, fontFamily: bebas, marginBottom: 16 }}>{contesto.toUpperCase()}</span>
                )}
                {fatto}
              </div>
            </div>
            {foto && (
              <div style={{ display: 'flex', flexDirection: 'column', width: largFoto, height: altoTesta, position: 'relative' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={foto} width={largFoto} height={altoTesta} style={{ objectFit: 'cover', objectPosition: 'center 20%' }} alt="" />
                <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, display: 'flex', padding: '30px 16px 10px', backgroundImage: 'linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.6))' }}>
                  <span style={{ fontSize: 15, lineHeight: 1.3, color: 'rgba(255,255,255,0.9)', fontFamily: serif }}>{`Foto: ${credito}`}</span>
                </div>
              </div>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: `0 ${M}px`, justifyContent: 'center' }}>
            <div style={{ display: 'flex', width: 120, height: 6, background: ACCENT, marginBottom: 30 }} />
            <span style={{ fontSize: corpoMsg, lineHeight: 1.22, color: inchiostro, fontFamily: serif, fontWeight: 600 }}>{messaggio}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 104, padding: `0 ${M}px`, background: scuroEd ? ACCENT : INK }}>
            <span style={{ fontSize: 38, color: '#FFFFFF', fontFamily: bebas, letterSpacing: '0.06em' }}>VOI COSA RICORDATE? SCRIVETELO NEI COMMENTI</span>
            <span style={{ fontSize: 30, color: scuroEd ? '#FFFFFF' : 'rgba(255,255,255,0.55)', fontFamily: bebas, letterSpacing: '0.1em' }}>STOPVOLLEY.IT</span>
          </div>
        </div>
      ),
      { width: W, height: H, fonts }
    )
  }

  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          height: '100%',
          background: sfondo,
          color: testo,
          padding: P,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 8, background: ACCENT, display: 'flex' }} />
        <Griglia />
        <Testata />
        {corpo}
        <PiePagina />
      </div>
    ),
    { width: formato.w, height: formato.h, fonts }
  )
}
