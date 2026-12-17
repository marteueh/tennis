import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { getPlayersPaginated, getPlayerCountries, type FiltriGiocatori } from '@/lib/supabase'
import { nomePaese } from '@/lib/paesi'
import type { Player } from '@/lib/types'

export const metadata: Metadata = {
  alternates: { canonical: '/giocatori' },
  title: 'Giocatori — statistiche di carriera 1980–2002',
  description: 'Profili e statistiche di carriera dei protagonisti del tennis 1980–2002.',
}

const MOCK_PLAYERS: Player[] = [
  { id: 1, sackmann_id: null, slug: 'pete-sampras',    first_name: 'Pete',    last_name: 'Sampras',    country_code: 'USA', hand: 'R', birth_date: '1971-08-12', height_cm: 185, atp_peak_rank: 1, grand_slams: 14, active_from: 1988, active_to: 2002, bio_it: null, bio_en: null, bio_source: null, clerici_url: null, photo_url: null, photo_credit: null },
  { id: 2, sackmann_id: null, slug: 'andre-agassi',    first_name: 'Andre',   last_name: 'Agassi',     country_code: 'USA', hand: 'R', birth_date: '1970-04-29', height_cm: 180, atp_peak_rank: 1, grand_slams: 8,  active_from: 1986, active_to: 2006, bio_it: null, bio_en: null, bio_source: null, clerici_url: null, photo_url: null, photo_credit: null },
  { id: 3, sackmann_id: null, slug: 'jim-courier',     first_name: 'Jim',     last_name: 'Courier',    country_code: 'USA', hand: 'R', birth_date: '1970-08-17', height_cm: 185, atp_peak_rank: 1, grand_slams: 4,  active_from: 1988, active_to: 2000, bio_it: null, bio_en: null, bio_source: null, clerici_url: null, photo_url: null, photo_credit: null },
  { id: 4, sackmann_id: null, slug: 'stefan-edberg',   first_name: 'Stefan',  last_name: 'Edberg',     country_code: 'SWE', hand: 'R', birth_date: '1966-01-19', height_cm: 188, atp_peak_rank: 1, grand_slams: 6,  active_from: 1983, active_to: 1996, bio_it: null, bio_en: null, bio_source: null, clerici_url: null, photo_url: null, photo_credit: null },
  { id: 5, sackmann_id: null, slug: 'boris-becker',    first_name: 'Boris',   last_name: 'Becker',     country_code: 'GER', hand: 'R', birth_date: '1967-11-22', height_cm: 190, atp_peak_rank: 1, grand_slams: 6,  active_from: 1984, active_to: 1999, bio_it: null, bio_en: null, bio_source: null, clerici_url: null, photo_url: null, photo_credit: null },
  { id: 6, sackmann_id: null, slug: 'michael-chang',   first_name: 'Michael', last_name: 'Chang',      country_code: 'USA', hand: 'R', birth_date: '1972-02-22', height_cm: 175, atp_peak_rank: 2, grand_slams: 1,  active_from: 1988, active_to: 2003, bio_it: null, bio_en: null, bio_source: null, clerici_url: null, photo_url: null, photo_credit: null },
  { id: 7, sackmann_id: null, slug: 'ivan-lendl',      first_name: 'Ivan',    last_name: 'Lendl',      country_code: 'CZE', hand: 'R', birth_date: '1960-03-07', height_cm: 188, atp_peak_rank: 1, grand_slams: 8,  active_from: 1978, active_to: 1994, bio_it: null, bio_en: null, bio_source: null, clerici_url: null, photo_url: null, photo_credit: null },
  { id: 8, sackmann_id: null, slug: 'goran-ivanisevic', first_name: 'Goran', last_name: 'Ivanisevic',  country_code: 'CRO', hand: 'L', birth_date: '1971-09-13', height_cm: 193, atp_peak_rank: 2, grand_slams: 1,  active_from: 1988, active_to: 2004, bio_it: null, bio_en: null, bio_source: null, clerici_url: null, photo_url: null, photo_credit: null },
]

const PAGE_SIZE = 60

interface PageData {
  data: Player[]
  total: number
  page: number
  totalPages: number
}

const ANNO_DA = 1980
const ANNO_A = 2002
const ANNI = Array.from({ length: ANNO_A - ANNO_DA + 1 }, (_, i) => ANNO_DA + i)
const FASCE_RANK = [
  { valore: 1, etichetta: 'Numero 1' },
  { valore: 10, etichetta: 'Top 10' },
  { valore: 50, etichetta: 'Top 50' },
  { valore: 100, etichetta: 'Top 100' },
]

type Parametri = { q?: string; naz?: string; anno?: string; rank?: string; page?: string }

/** Legge i filtri dall'indirizzo scartando i valori non validi. */
function leggiFiltri(p: Parametri): FiltriGiocatori {
  const search = p.q?.trim() || undefined
  const paese = p.naz && /^[A-Z]{3}$/.test(p.naz) ? p.naz : undefined
  const annoN = parseInt(p.anno ?? '', 10)
  const anno = annoN >= ANNO_DA && annoN <= ANNO_A ? annoN : undefined
  const rankN = parseInt(p.rank ?? '', 10)
  const rankMax = FASCE_RANK.some((f) => f.valore === rankN) ? rankN : undefined
  return { search, paese, anno, rankMax }
}

const filtriAttivi = (f: FiltriGiocatori) => Boolean(f.search || f.paese || f.anno || f.rankMax)

/** Indirizzo della pagina con i filtri correnti (e la pagina indicata). */
function urlGiocatori(f: FiltriGiocatori, pagina = 1) {
  const params = new URLSearchParams()
  if (f.search) params.set('q', f.search)
  if (f.paese) params.set('naz', f.paese)
  if (f.anno) params.set('anno', String(f.anno))
  if (f.rankMax) params.set('rank', String(f.rankMax))
  if (pagina > 1) params.set('page', String(pagina))
  const qs = params.toString()
  return qs ? `/giocatori?${qs}` : '/giocatori'
}

async function getPlayerPage(filtri: FiltriGiocatori, page: number): Promise<PageData> {
  const conFiltri = filtriAttivi(filtri)
  try {
    const res = await getPlayersPaginated({ ...filtri, page, pageSize: PAGE_SIZE })
    if (res.data.length === 0 && !conFiltri) {
      return { data: MOCK_PLAYERS, total: MOCK_PLAYERS.length, page: 1, totalPages: 1 }
    }
    return { data: res.data, total: res.total, page: res.page, totalPages: res.totalPages }
  } catch {
    return { data: conFiltri ? [] : MOCK_PLAYERS, total: conFiltri ? 0 : MOCK_PLAYERS.length, page: 1, totalPages: 1 }
  }
}

async function getPaesi(): Promise<{ code: string; n: number }[]> {
  try {
    const paesi = await getPlayerCountries()
    return paesi.sort((a, b) => nomePaese(a.code).localeCompare(nomePaese(b.code), 'it'))
  } catch {
    return []
  }
}

/** Descrizione in chiaro dei filtri attivi, per la riga sotto il titolo. */
function descriviFiltri(f: FiltriGiocatori) {
  const parti: string[] = []
  if (f.search) parti.push(`nome «${f.search}»`)
  if (f.paese) parti.push(nomePaese(f.paese))
  if (f.anno) parti.push(`in attività nel ${f.anno}`)
  if (f.rankMax) parti.push(f.rankMax === 1 ? 'numeri 1' : `miglior ranking entro il ${f.rankMax}`)
  return parti.join(' · ')
}

const CAMPO: React.CSSProperties = {
  fontSize: 13,
  padding: '9px 12px',
  border: '1px solid rgba(var(--ink-rgb),0.18)',
  borderRadius: 2,
  color: 'var(--ink)',
  background: '#FFFFFF',
  fontFamily: 'var(--font-sans)',
  minWidth: 0,
  height: 40,
  boxSizing: 'border-box',
}

const ETICHETTA: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  fontFamily: 'var(--font-sans)',
  fontSize: 10,
  fontWeight: 500,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  color: 'var(--muted)',
}

export default async function GiocatoriPage({ searchParams }: { searchParams: Promise<Parametri> }) {
  const parametri = await searchParams
  const filtri = leggiFiltri(parametri)
  const page = Math.max(1, parseInt(parametri.page ?? '1', 10) || 1)
  const [{ data: players, total, totalPages }, paesi] = await Promise.all([
    getPlayerPage(filtri, page),
    getPaesi(),
  ])
  const conFiltri = filtriAttivi(filtri)

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div style={{ marginBottom: 40 }}>
        <p
          style={{
            fontFamily: "var(--font-sans)",
            fontSize: 10,
            fontWeight: 500,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: 'var(--muted)',
            marginBottom: 8,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span style={{ display: 'inline-block', width: 20, height: 1, background: 'var(--muted)', opacity: 0.4 }} />
          Archivio
        </p>
        <h1
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: 38,
            lineHeight: 1.1,
            color: 'var(--ink)',
          }}
        >
          Giocatori
        </h1>
        <p style={{ marginTop: 8, fontFamily: "var(--font-sans)", fontSize: 14, color: 'var(--muted)' }}>
          {conFiltri
            ? <>{total.toLocaleString('it-IT')} giocator{total === 1 ? 'e' : 'i'} · <span style={{ color: 'var(--ink)' }}>{descriviFiltri(filtri)}</span></>
            : <>I protagonisti del tennis 1980–2002 · {total.toLocaleString('it-IT')} giocatori in archivio</>
          }
        </p>

        {/* Ricerca e filtri: modulo GET, funziona anche senza JavaScript */}
        <form
          method="get"
          action="/giocatori"
          style={{
            marginTop: 18,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(170px, 100%), 1fr))',
            gap: 12,
            alignItems: 'end',
            maxWidth: 960,
          }}
        >
          <label style={ETICHETTA}>
            Nome
            <input type="text" name="q" defaultValue={filtri.search ?? ''} placeholder="Nome o cognome…" style={CAMPO} />
          </label>
          <label style={ETICHETTA}>
            Nazionalità
            <select name="naz" defaultValue={filtri.paese ?? ''} style={CAMPO}>
              <option value="">Tutte</option>
              {paesi.map((p) => (
                <option key={p.code} value={p.code}>
                  {nomePaese(p.code)} ({p.n})
                </option>
              ))}
            </select>
          </label>
          <label style={ETICHETTA}>
            In attività nel
            <select name="anno" defaultValue={filtri.anno ? String(filtri.anno) : ''} style={CAMPO}>
              <option value="">Qualsiasi anno</option>
              {ANNI.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </label>
          <label style={ETICHETTA}>
            Miglior ranking
            <select name="rank" defaultValue={filtri.rankMax ? String(filtri.rankMax) : ''} style={CAMPO}>
              <option value="">Qualsiasi</option>
              {FASCE_RANK.map((f) => (
                <option key={f.valore} value={f.valore}>{f.etichetta}</option>
              ))}
            </select>
          </label>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <button
              type="submit"
              style={{
                ...CAMPO,
                background: 'var(--accent)',
                borderColor: 'var(--accent)',
                color: '#FFFFFF',
                fontWeight: 600,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                fontSize: 11,
                cursor: 'pointer',
              }}
            >
              Cerca
            </button>
            {conFiltri && (
              <Link href="/giocatori" style={{ fontFamily: 'var(--font-sans)', fontSize: 12, color: 'var(--muted)' }}>
                Azzera
              </Link>
            )}
          </div>
        </form>
      </div>

      {players.length === 0 && (
        <p style={{ fontFamily: 'var(--font-sans)', fontSize: 14, color: 'var(--muted)', padding: '24px 0' }}>
          Nessun giocatore corrisponde a questi filtri.{' '}
          <Link href="/giocatori" style={{ color: 'var(--accent)' }}>Mostra tutti</Link>
        </p>
      )}

      <div
        id="risultati"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))',
          gap: 12,
          scrollMarginTop: 80,
        }}
      >
        {players.map((player) => (
          <Link
            key={player.id}
            href={`/giocatori/${player.slug}`}
            style={{ textDecoration: 'none' }}
          >
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid rgba(var(--ink-rgb),0.08)',
                borderRadius: 2,
                overflow: 'hidden',
              }}
              className="hover:border-accent/25 lift-on-hover"
            >
              {/* Foto + header */}
              <div style={{ display: 'flex', gap: 0 }}>
                {/* Foto o monogramma */}
                <div
                  style={{
                    width: 72,
                    flexShrink: 0,
                    position: 'relative',
                    background: player.photo_url ? 'transparent' : 'rgba(var(--ink-rgb),0.04)',
                    borderRight: '1px solid rgba(var(--ink-rgb),0.06)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 88,
                  }}
                >
                  {player.photo_url ? (
                    <Image
                      src={player.photo_url}
                      alt={`${player.first_name} ${player.last_name}`}
                      fill
                      sizes="72px"
                      style={{ objectFit: 'cover', objectPosition: 'top center' }}
                      unoptimized
                    />
                  ) : (
                    <span
                      style={{
                        fontFamily: "var(--font-serif)",
                        fontSize: 20,
                        fontWeight: 600,
                        color: 'rgba(var(--ink-rgb),0.18)',
                        letterSpacing: '0.04em',
                        userSelect: 'none',
                      }}
                    >
                      {player.first_name[0]}{player.last_name[0]}
                    </span>
                  )}
                </div>

                {/* Info */}
                <div style={{ padding: '14px 16px', flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <p
                        style={{
                          fontFamily: "var(--font-serif)",
                          fontSize: 17,
                          fontWeight: 600,
                          color: 'var(--ink)',
                          lineHeight: 1.1,
                          marginBottom: 3,
                        }}
                      >
                        {player.first_name} {player.last_name}
                      </p>
                      <p
                        style={{
                          fontFamily: "var(--font-sans)",
                          fontSize: 11,
                          color: 'var(--muted)',
                          letterSpacing: '0.04em',
                        }}
                      >
                        {nomePaese(player.country_code)} · {player.active_from ?? ''}–{player.active_to ?? ''}
                      </p>
                    </div>
                    {player.atp_peak_rank === 1 && (
                      <span
                        style={{
                          fontFamily: "'Bebas Neue', Impact, sans-serif",
                          fontSize: 13,
                          letterSpacing: '0.1em',
                          color: 'var(--gold)',
                          background: 'rgba(var(--gold-rgb),0.1)',
                          padding: '2px 7px',
                          borderRadius: 2,
                          flexShrink: 0,
                        }}
                      >
                        #1
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      gap: 14,
                      marginTop: 10,
                      paddingTop: 10,
                      borderTop: '1px solid rgba(var(--ink-rgb),0.06)',
                    }}
                  >
                    {player.grand_slams > 0 && (
                      <div>
                        <p style={{ fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 22, color: 'var(--gold)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                          {player.grand_slams}
                        </p>
                        <p style={{ fontFamily: "var(--font-sans)", fontSize: 9, color: 'var(--muted)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Slam</p>
                      </div>
                    )}
                    {player.atp_peak_rank && (
                      <div>
                        <p style={{ fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 22, color: 'var(--accent)', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                          #{player.atp_peak_rank}
                        </p>
                        <p style={{ fontFamily: "var(--font-sans)", fontSize: 9, color: 'var(--muted)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Best rank</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Paginazione */}
      {totalPages > 1 && (
        <Pagination currentPage={page} totalPages={totalPages} filtri={filtri} />
      )}
    </div>
  )
}

function Pagination({ currentPage, totalPages, filtri }: { currentPage: number; totalPages: number; filtri: FiltriGiocatori }) {
  const pageUrl = (p: number) => urlGiocatori(filtri, p) + '#risultati'


  // Costruisci elenco pagine con ellipsi
  const pages: (number | '…')[] = []
  const range = 2
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || (p >= currentPage - range && p <= currentPage + range)) {
      pages.push(p)
    } else if (pages[pages.length - 1] !== '…') {
      pages.push('…')
    }
  }

  return (
    <nav
      aria-label="Paginazione"
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 4,
        marginTop: 40,
        fontFamily: "var(--font-sans)",
      }}
    >
      {currentPage > 1 && (
        <Link href={pageUrl(currentPage - 1)} style={pageBtnStyle()}>← Prec</Link>
      )}
      {pages.map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} style={{ padding: '6px 4px', color: 'rgba(var(--ink-rgb),0.3)', fontSize: 13 }}>…</span>
        ) : (
          <Link
            key={p}
            href={pageUrl(p)}
            aria-current={p === currentPage ? 'page' : undefined}
            style={pageBtnStyle(p === currentPage)}
          >
            {p}
          </Link>
        ),
      )}
      {currentPage < totalPages && (
        <Link href={pageUrl(currentPage + 1)} style={pageBtnStyle()}>Succ →</Link>
      )}
    </nav>
  )
}

function pageBtnStyle(active = false): React.CSSProperties {
  return {
    fontSize: 12,
    fontWeight: 500,
    letterSpacing: '0.04em',
    padding: '6px 11px',
    border: '1px solid',
    borderColor: active ? 'var(--accent)' : 'rgba(var(--ink-rgb),0.12)',
    background: active ? 'var(--accent)' : 'transparent',
    color: active ? '#FFFFFF' : 'var(--ink)',
    textDecoration: 'none',
    borderRadius: 2,
    fontVariantNumeric: 'tabular-nums',
    minWidth: 30,
    textAlign: 'center',
  }
}
