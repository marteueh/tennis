import { proteggiPaginaAdmin } from '@/lib/admin'
import Link from 'next/link'
import { getAdminMatches, type AdminMatchRow } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

const ROUND_LABELS: Record<string, string> = {
  F: 'F', SF: 'SF', QF: 'QF', R16: 'R16', R32: 'R32', R64: 'R64', R128: 'R128',
}

const TORNEI = [
  ['australian-open', 'Australian Open'], ['roland-garros', 'Roland Garros'],
  ['wimbledon', 'Wimbledon'], ['us-open', 'US Open'],
]
const TURNI = ['F', 'SF', 'QF', 'R16', 'R32', 'R64', 'R128']

interface Props {
  searchParams: Promise<{ q?: string; year?: string; t?: string; r?: string; video?: string; tele?: string }>
}

export default async function AdminMatchesListPage({ searchParams }: Props) {
  await proteggiPaginaAdmin()   // prima di leggere qualsiasi dato
  const { q, year, t, r, video, tele } = await searchParams
  const yearNum = year ? parseInt(year, 10) : undefined
  const qualcosa = !!(q || year || t || r || video || tele)

  let matches: AdminMatchRow[] = []
  let error: string | null = null
  try {
    if (qualcosa) matches = await getAdminMatches({
      search: q, year: yearNum, tournament: t || undefined, round: r || undefined,
      video: video === 'con' || video === 'senza' ? video : undefined,
      telecronaca: tele === 'con' || tele === 'senza' ? tele : undefined,
      limit: 300,
    })
  } catch (e) {
    error = (e as Error).message
  }

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '32px 24px', fontFamily: "var(--font-sans)" }}>
      <div style={{ marginBottom: 24 }}>
        <p style={{ fontSize: 10, fontWeight: 500, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 6 }}>
          Admin · Partite
        </p>
        <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 30, color: 'var(--ink)' }}>
          Schede partite
        </h1>
      </div>

      <form method="get" style={{ marginBottom: 18, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="text" name="q" defaultValue={q ?? ''} autoFocus
          placeholder="Cognomi e anno, es. «sampras agassi 1995»"
          style={{ ...campo, flex: 1, minWidth: 260 }}
        />
        <input type="number" name="year" defaultValue={year ?? ''} placeholder="Anno" min={1980} max={2002} style={{ ...campo, width: 90 }} />
        <select name="t" defaultValue={t ?? ''} style={campo}>
          <option value="">Tutti gli Slam</option>
          {TORNEI.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
        </select>
        <select name="r" defaultValue={r ?? ''} style={campo}>
          <option value="">Tutti i turni</option>
          {TURNI.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
        <select name="video" defaultValue={video ?? ''} style={campo}>
          <option value="">Video: tutte</option>
          <option value="con">con video</option>
          <option value="senza">senza video</option>
        </select>
        <select name="tele" defaultValue={tele ?? ''} style={campo}>
          <option value="">Telecronaca: tutte</option>
          <option value="con">con telecronaca</option>
          <option value="senza">senza telecronaca</option>
        </select>
        <button type="submit" style={{
          fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase',
          padding: '9px 18px', background: 'var(--ink)', color: '#FFFFFF',
          border: 'none', borderRadius: 2, cursor: 'pointer',
        }}>Cerca</button>
        {qualcosa && <Link href="/admin/matches" style={{ fontSize: 12, color: 'var(--muted)' }}>azzera</Link>}
      </form>

      {error && (
        <div style={{ padding: '12px 16px', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 4, fontSize: 13, color: '#991B1B' }}>
          DB: {error}
        </div>
      )}

      <p style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 12 }}>
        {qualcosa
          ? <>{matches.length} risultat{matches.length === 1 ? 'o' : 'i'}{matches.length === 300 ? ' (i primi 300: restringi la ricerca)' : ''}</>
          : 'Scrivi uno o due cognomi, un anno, o scegli Slam e turno.'}
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {matches.map(m => {
          const hasVideo = !!m.youtube_video_id
          const hasTele  = !!m.youtube_tommasi_id
          const hasNote  = !!m.editorial_note_it
          return (
            <Link
              key={m.id}
              href={`/admin/matches/${m.slug}`}
              style={{
                background: '#FFFFFF',
                border: '1px solid rgba(var(--ink-rgb),0.06)',
                borderLeft: m.featured ? '3px solid var(--gold)' : '3px solid transparent',
                borderRadius: 2,
                padding: '10px 14px',
                textDecoration: 'none',
                display: 'flex',
                gap: 12,
                alignItems: 'center',
              }}
              className="hover:border-accent/30"
            >
              <span style={{
                fontFamily: "var(--font-serif)",
                fontSize: 14, fontWeight: 600, color: 'var(--ink)',
                width: 50, fontVariantNumeric: 'tabular-nums',
              }}>
                {m.year}
              </span>
              <span style={{
                fontSize: 10, fontWeight: 500, letterSpacing: '0.06em',
                color: 'var(--gold)', width: 32,
              }}>
                {ROUND_LABELS[m.round] ?? m.round}
              </span>
              <span style={{ fontSize: 13, color: 'var(--ink)', flex: 1 }}>
                <strong>{m.winner_name}</strong> b. {m.loser_name}
                {m.score && <span style={{ color: 'var(--muted)', marginLeft: 8, fontSize: 12 }}>{m.score}</span>}
              </span>
              <span style={{ fontSize: 11, color: 'var(--muted)', minWidth: 130 }}>
                {m.tournament_name}
              </span>
              <div style={{ display: 'flex', gap: 4 }}>
                <Pill ok={hasVideo} label={hasVideo ? 'VIDEO' : 'NO VID'} />
                <Pill ok={hasTele} label={hasTele ? 'TELECR.' : '—'} />
                <Pill ok={hasNote}  label={hasNote  ? 'NOTA'  : '—'} />
                {m.featured && <Pill gold label="FEAT" />}
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

const campo: React.CSSProperties = {
  fontSize: 13, padding: '8px 10px', border: '1px solid rgba(var(--ink-rgb),0.15)',
  borderRadius: 2, color: 'var(--ink)', background: '#FFFFFF',
}

function Pill({ ok, gold, label }: { ok?: boolean; gold?: boolean; label: string }) {
  const bg = gold ? 'rgba(var(--gold-rgb),0.15)' : ok ? 'rgba(34,197,94,0.1)' : 'rgba(var(--ink-rgb),0.04)'
  const fg = gold ? '#92400E' : ok ? '#16A34A' : '#9CA3AF'
  return (
    <span style={{
      fontSize: 9, fontWeight: 500, letterSpacing: '0.06em',
      padding: '2px 6px', borderRadius: 2,
      background: bg, color: fg, minWidth: 38, textAlign: 'center',
    }}>
      {label}
    </span>
  )
}
