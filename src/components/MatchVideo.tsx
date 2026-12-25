'use client'

import { useState } from 'react'
import { trackVideoPlay } from '@/lib/analytics'

interface MatchVideoProps {
  videoId: string | null
  tommasiVideoId?: string | null
  tommasiChannel?: string | null
  tommasiParti?: { id: string; n: number; di: number | null }[] | null
  /** chi commenta; null = Tommasi e Clerici */
  tommasiVoci?: string | null
  title: string
  tournament?: string
  year?: number
}

export function MatchVideo({
  videoId, tommasiVideoId, tommasiChannel, tommasiParti, tommasiVoci,
  title, tournament = '', year = 0,
}: MatchVideoProps) {
  // Se è disponibile la versione italiana, di default mostriamo quella (esperienza editoriale italiana)
  const hasTommasi = !!tommasiVideoId
  const [version, setVersion] = useState<'main' | 'tommasi'>(hasTommasi ? 'tommasi' : 'main')

  // telecronaca divisa in più video: si sceglie la parte
  const parti = tommasiParti && tommasiParti.length > 0 ? tommasiParti : null
  const [parte, setParte] = useState(0)
  const tommasiAttivo = parti ? parti[Math.min(parte, parti.length - 1)].id : tommasiVideoId
  const totale = parti?.[0]?.di ?? null
  const mancanti = !!parti && !!totale && parti.length < totale

  const activeVideoId = version === 'tommasi' && tommasiAttivo ? tommasiAttivo : videoId

  // Il player YouTube si carica solo al clic: l'evento video_play misura chi
  // avvia davvero il video (non chi apre la scheda) e fino a quel momento la
  // pagina non si collega a YouTube. Cambiare versione riporta all'anteprima.
  const [avviato, setAvviato] = useState<string | null>(null)
  const inRiproduzione = !!activeVideoId && avviato === activeVideoId

  function avvia() {
    if (!activeVideoId) return
    setAvviato(activeVideoId)
    trackVideoPlay(activeVideoId, title, tournament, year)
  }

  return (
    <div>
      {/* Toggle versioni — solo se entrambe disponibili */}
      {videoId && tommasiVideoId && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
          <button
            onClick={() => setVersion('main')}
            style={{
              fontFamily: "var(--font-sans)",
              fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
              padding: '6px 14px',
              background: version === 'main' ? 'var(--ink)' : 'transparent',
              color: version === 'main' ? '#FFFFFF' : 'var(--muted)',
              border: '1px solid',
              borderColor: version === 'main' ? 'var(--ink)' : 'rgba(var(--ink-rgb),0.15)',
              borderRadius: 2, cursor: 'pointer',
            }}
          >
            Versione originale
          </button>
          <button
            onClick={() => setVersion('tommasi')}
            style={{
              fontFamily: "var(--font-sans)",
              fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
              padding: '6px 14px',
              background: version === 'tommasi' ? 'var(--accent)' : 'transparent',
              color: version === 'tommasi' ? '#FFFFFF' : 'var(--accent)',
              border: '1px solid var(--accent)',
              borderRadius: 2, cursor: 'pointer',
            }}
          >
            {tommasiVoci ? 'Telecronaca italiana' : 'Telecronaca Tommasi/Clerici'}
          </button>
        </div>
      )}

      {/* Parti della telecronaca, se su YouTube è divisa in più video */}
      {version === 'tommasi' && parti && (parti.length > 1 || mancanti) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--muted)', marginRight: 4 }}>
            Parte
          </span>
          {parti.map((x, i) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setParte(i)}
              aria-pressed={i === parte}
              aria-label={`Parte ${x.n}${totale ? ` di ${totale}` : ''}`}
              style={{
                fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 600, minWidth: 34, padding: '5px 10px',
                background: i === parte ? 'var(--accent)' : 'transparent',
                color: i === parte ? '#FFFFFF' : 'var(--accent)',
                border: '1px solid var(--accent)', borderRadius: 2, cursor: 'pointer',
              }}
            >
              {x.n}
            </button>
          ))}
          {totale && (
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--muted)', marginLeft: 4 }}>
              di {totale}{mancanti ? ' · alcune parti non sono disponibili su YouTube' : ''}
            </span>
          )}
        </div>
      )}

      <div className="video-wrapper" style={{ borderRadius: 2, overflow: 'hidden' }}>
        {inRiproduzione ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${activeVideoId}?autoplay=1`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            style={{ border: 0 }}
          />
        ) : (
          <button
            type="button"
            onClick={avvia}
            aria-label={`Guarda il video: ${title}`}
            className="video-anteprima"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://i.ytimg.com/vi/${activeVideoId}/hqdefault.jpg`}
              alt=""
              loading="lazy"
            />
            <span className="video-play" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="28" height="28"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
            </span>
          </button>
        )}
      </div>
      <p style={{
        marginTop: 8, fontFamily: "var(--font-sans)",
        fontSize: 11, color: 'rgba(var(--ink-rgb),0.35)', letterSpacing: '0.04em',
      }}>
        {version === 'tommasi' && tommasiVideoId
          ? <>Telecronaca di {tommasiVoci ?? 'Rino Tommasi e Gianni Clerici'} · canale {tommasiChannel ?? 'YouTube'} · embed in Privacy Enhanced Mode</>
          : <>Video: canale YouTube ufficiale · embedato tramite YouTube IFrame API (Privacy Enhanced Mode)</>}
      </p>
    </div>
  )
}
