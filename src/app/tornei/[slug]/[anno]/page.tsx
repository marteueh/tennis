import type { Metadata } from 'next'
import { JsonLd } from '@/components/JsonLd'
import { schedaEdizione } from '@/lib/jsonld'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { anteprimaEdizione } from '@/lib/anteprima'
import { ScoreCard } from '@/components/ScoreCard'
import { CulturalImpactSection } from '@/components/CulturalImpactCard'
import { getTournamentBySlug, getMatchesByTournament, getCulturalImpactsForTournamentYear, getTournamentYears } from '@/lib/supabase'
import type { Tournament, Match, CulturalImpact } from '@/lib/types'
import { ROUND_LABELS } from '@/lib/types'

// Metadati e pagina leggono le stesse partite: una sola interrogazione per visita
const partiteEdizione = cache((slug: string, anno: number) => getMatchesByTournament(slug, anno))

const ROUND_ORDER = ['F', 'SF', 'QF', 'R16', 'R32', 'R64', 'R128']

const MOCK_TOURNAMENT: Tournament = {
  id: 4, slug: 'us-open', name: 'US Open', name_it: 'US Open',
  surface: 'Hard', category: 'GrandSlam', country_code: 'USA', city: 'New York',
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; anno: string }>
}): Promise<Metadata> {
  const { slug, anno } = await params
  const t = await getTournamentBySlug(slug).catch(() => null)
  const name = t?.name_it ?? t?.name ?? slug
  const partite = t && /^\d{4}$/.test(anno) ? await partiteEdizione(slug, Number(anno)).catch(() => []) : []
  const immagine = await anteprimaEdizione(`${name} ${anno}`, partite.find((m) => m.round === 'F')?.winner)
  return {
    title: `${name} ${anno} — Tabellone completo`,
    alternates: { canonical: `/tornei/${slug}/${anno}` },
    description: `${name} ${anno}: il tabellone completo dal primo turno alla finale, con risultati, statistiche e video.`,
    openGraph: { siteName: 'Stopvolley', locale: 'it_IT', type: 'website', images: [immagine] },
    twitter: { card: 'summary_large_image', images: [immagine] },
  }
}

export default async function TorneoAnnoPage({
  params,
}: {
  params: Promise<{ slug: string; anno: string }>
}) {
  const { slug, anno } = await params
  const year = parseInt(anno)

  if (isNaN(year) || year < 1968 || year > 2030) notFound()

  let tournament: Tournament | null = null
  let matches: Match[] = []
  let culturalItems: CulturalImpact[] = []
  let years: number[] = []

  try {
    tournament = await getTournamentBySlug(slug)
    if (tournament) {
      matches = await partiteEdizione(slug, year)
      years = await getTournamentYears(slug)
    }
  } catch {
    // fall through
  }

  const sortedYears = [...years].sort((a, b) => a - b)
  const yearIdx = sortedYears.indexOf(year)
  const prevYear = yearIdx > 0 ? sortedYears[yearIdx - 1] : null
  const nextYear = yearIdx >= 0 && yearIdx < sortedYears.length - 1 ? sortedYears[yearIdx + 1] : null

  try {
    if (tournament) {
      culturalItems = await getCulturalImpactsForTournamentYear(slug, year)
    }
  } catch { /* cultural impacts non bloccanti */ }

  if (!tournament) {
    if (slug === MOCK_TOURNAMENT.slug) tournament = MOCK_TOURNAMENT
    else notFound()
  }

  const name = tournament.name_it ?? tournament.name

  // Raggruppa per turno nell'ordine corretto
  const byRound: Record<string, Match[]> = {}
  for (const round of ROUND_ORDER) {
    const ms = matches.filter(m => m.round === round)
    if (ms.length > 0) byRound[round] = ms
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <JsonLd nodi={schedaEdizione(tournament, year, matches)} />
      <nav style={{ marginBottom: 32, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <Link href="/tornei" style={{ fontFamily: "var(--font-sans)", fontSize: 12, color: 'var(--muted)', textDecoration: 'none' }}>Tornei</Link>
        <span style={{ color: 'rgba(var(--ink-rgb),0.2)', fontSize: 12 }}>›</span>
        <Link href={`/tornei/${slug}`} style={{ fontFamily: "var(--font-sans)", fontSize: 12, color: 'var(--muted)', textDecoration: 'none' }}>{name}</Link>
        <span style={{ color: 'rgba(var(--ink-rgb),0.2)', fontSize: 12 }}>›</span>
        <span style={{ fontFamily: "var(--font-sans)", fontSize: 12, color: 'var(--ink)' }}>{anno}</span>
      </nav>

      <div style={{ marginBottom: 40, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap' }}>
        <div>
          <p style={{ fontFamily: "var(--font-sans)", fontSize: 10, fontWeight: 500, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--gold)', marginBottom: 8 }}>
            Tabellone completo
          </p>
          <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 38, lineHeight: 1.1, color: 'var(--ink)' }}>
            {name} <span style={{ color: 'var(--accent)' }}>{anno}</span>
          </h1>
          <p style={{ marginTop: 8, fontFamily: "var(--font-sans)", fontSize: 14, color: 'var(--muted)' }}>
            {matches.length} partite in archivio
          </p>
        </div>

        {/* Navigazione tra le edizioni */}
        {sortedYears.length > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            <YearNavButton href={prevYear ? `/tornei/${slug}/${prevYear}` : null} direction="prev" label={prevYear ? String(prevYear) : undefined} />
            <div
              style={{
                fontFamily: "'Bebas Neue', Impact, sans-serif",
                fontSize: 22,
                letterSpacing: '0.04em',
                color: 'var(--ink)',
                padding: '0 14px',
                minWidth: 56,
                textAlign: 'center',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {anno}
            </div>
            <YearNavButton href={nextYear ? `/tornei/${slug}/${nextYear}` : null} direction="next" label={nextYear ? String(nextYear) : undefined} />
          </div>
        )}
      </div>

      <CulturalImpactSection items={culturalItems} title="Eco culturale" />

      {matches.length === 0 ? (
        <div style={{ padding: '48px 0', textAlign: 'center' }}>
          <p style={{ fontFamily: "var(--font-serif)", fontStyle: 'italic', fontSize: 16, color: 'var(--muted)', marginBottom: 8 }}>
            Le partite di questa edizione non sono ancora disponibili nell&#39;archivio.
          </p>
          <p style={{ fontFamily: "var(--font-sans)", fontSize: 13, color: 'rgba(var(--ink-rgb),0.35)' }}>
            Il database viene aggiornato progressivamente con il dataset Sackmann.
          </p>
        </div>
      ) : (
        Object.entries(byRound).map(([round, roundMatches]) => (
          <section key={round} style={{ marginBottom: 40 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 0,
                marginBottom: 20,
              }}
            >
              <div style={{ flex: 1, height: 1, background: 'rgba(var(--ink-rgb),0.08)' }} />
              <span
                style={{
                  fontFamily: "var(--font-sans)",
                  fontSize: 10,
                  fontWeight: 500,
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  color: round === 'F' ? 'var(--gold)' : 'var(--muted)',
                  padding: '0 16px',
                  whiteSpace: 'nowrap',
                }}
              >
                {ROUND_LABELS[round] ?? round}
              </span>
              <div style={{ flex: 1, height: 1, background: 'rgba(var(--ink-rgb),0.08)' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))', gap: 12 }}>
              {roundMatches.map(m => (
                <ScoreCard key={m.id} match={m} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  )
}

function YearNavButton({ href, direction, label }: { href: string | null; direction: 'prev' | 'next'; label?: string }) {
  const arrow = (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      {direction === 'prev' ? (
        <path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  )

  const style: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    borderRadius: 2,
    border: '1px solid rgba(var(--ink-rgb),0.12)',
    color: href ? 'var(--ink)' : 'rgba(var(--ink-rgb),0.2)',
    background: '#FFFFFF',
    flexShrink: 0,
  }

  if (!href) {
    return <span aria-hidden="true" style={{ ...style, cursor: 'not-allowed' }}>{arrow}</span>
  }

  return (
    <Link
      href={href}
      aria-label={direction === 'prev' ? `Edizione precedente${label ? ` (${label})` : ''}` : `Edizione successiva${label ? ` (${label})` : ''}`}
      className="transition-colors hover:border-accent/40 hover:text-accent hover:bg-accent/5 active:scale-95"
      style={{ ...style, textDecoration: 'none' }}
    >
      {arrow}
    </Link>
  )
}
