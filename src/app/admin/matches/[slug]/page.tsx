import { proteggiPaginaAdmin } from '@/lib/admin'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getMatchBySlug, getCulturalImpactsForMatch } from '@/lib/supabase'
import type { CulturalImpact } from '@/lib/types'
import { ROUND_LABELS } from '@/lib/types'
import { saveMatchEditorial, saveTelecronaca } from '../actions'
import { CulturalImpactsManager } from '../../_components/CulturalImpactsManager'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ errore?: string; salvato?: string }>
}

export default async function AdminMatchEditPage({ params, searchParams }: Props) {
  await proteggiPaginaAdmin()   // prima di leggere qualsiasi dato
  const { slug } = await params
  const { errore, salvato } = await searchParams
  const match = await getMatchBySlug(slug)
  if (!match) notFound()

  let impacts: CulturalImpact[] = []
  try { impacts = await getCulturalImpactsForMatch(match.id) } catch { /* ok */ }

  const winner = match.winner
  const loser  = match.loser
  const tourn  = match.tournament

  return (
    <div style={{ maxWidth: 980, margin: '0 auto', padding: '32px 24px', fontFamily: "var(--font-sans)" }}>
      <nav style={{ marginBottom: 18, fontSize: 12, color: 'var(--muted)' }}>
        <Link href="/admin/matches" style={{ color: 'var(--accent)', textDecoration: 'none' }}>← Tutte le partite</Link>
        <span style={{ margin: '0 8px', color: 'rgba(var(--ink-rgb),0.2)' }}>·</span>
        <Link href={`/partite/${match.slug}`} target="_blank" style={{ color: 'var(--muted)', textDecoration: 'none' }}>
          Vedi pagina pubblica ↗
        </Link>
      </nav>

      <div style={{ marginBottom: 28 }}>
        <p style={{ fontSize: 10, fontWeight: 500, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 6 }}>
          {tourn?.name ?? ''} {match.year} · {ROUND_LABELS[match.round] ?? match.round}
        </p>
        <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 28, color: 'var(--ink)', lineHeight: 1.2 }}>
          {winner?.first_name} {winner?.last_name} <span style={{ fontWeight: 400, color: 'var(--muted)' }}>b.</span> {loser?.first_name} {loser?.last_name}
        </h1>
        <p style={{
          fontFamily: "var(--font-serif)", fontSize: 18, color: 'var(--accent)',
          fontVariantNumeric: 'tabular-nums', marginTop: 4,
        }}>
          {match.score}
        </p>
      </div>

      <Section title="Video YouTube · Note editoriale · Featured">
        <form action={saveMatchEditorial} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <input type="hidden" name="id" value={match.id} />
          <input type="hidden" name="slug" value={match.slug} />

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
            <Field
              label="URL YouTube o Video ID"
              name="youtube_url"
              defaultValue={match.youtube_video_id ? `https://www.youtube.com/watch?v=${match.youtube_video_id}` : ''}
              placeholder="https://www.youtube.com/watch?v=..."
            />
            <Field
              label="Canale (opzionale)"
              name="youtube_channel"
              defaultValue={match.youtube_channel ?? ''}
              placeholder="Es. US Open Tennis Championships"
            />
          </div>

          <div>
            <label style={labelStyle}>Nota editoriale (italiano)</label>
            <textarea
              name="editorial_note_it"
              defaultValue={match.editorial_note_it ?? ''}
              rows={4}
              style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6 }}
              placeholder="Descrizione breve da mostrare nella scheda..."
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--ink)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              name="featured"
              defaultChecked={match.featured}
              style={{ width: 16, height: 16, accentColor: 'var(--gold)' }}
            />
            <span style={{ fontWeight: 500 }}>In primo piano (featured)</span>
            <span style={{ color: 'var(--muted)' }}>— viene mostrata in homepage e nella sezione Clerici</span>
          </label>

          <button type="submit" style={primaryButton}>Salva contenuto</button>
        </form>
      </Section>

      <Section title="Telecronaca italiana (Tommasi, Clerici o altre voci)">
        <div id="telecronaca" style={{ scrollMarginTop: 80 }} />
        {errore && (
          <p style={{ ...avviso, background: '#FEF2F2', color: '#991B1B' }}>
            Non salvato: questa riga non è un link YouTube valido — «{errore}»
          </p>
        )}
        {salvato === 'telecronaca' && <p style={{ ...avviso, background: 'rgba(34,197,94,0.1)', color: '#166534' }}>Telecronaca salvata.</p>}
        {(() => {
          const parti = match.youtube_tommasi_parti?.length
            ? match.youtube_tommasi_parti.map((x) => x.id)
            : match.youtube_tommasi_id ? [match.youtube_tommasi_id] : []
          return (
            <form action={saveTelecronaca} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input type="hidden" name="id" value={match.id} />
              <input type="hidden" name="slug" value={match.slug} />
              {parti.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {parti.map((v, i) => (
                    <a key={v} href={`https://www.youtube.com/watch?v=${v}`} target="_blank" style={{ fontSize: 11, color: 'var(--muted)', textDecoration: 'none' }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`https://i.ytimg.com/vi/${v}/mqdefault.jpg`} alt="" width={160} style={{ display: 'block', marginBottom: 2 }} />
                      {parti.length > 1 ? `Parte ${i + 1}` : 'Video'} ↗
                    </a>
                  ))}
                </div>
              )}
              <div>
                <label style={labelStyle}>Link YouTube — uno per riga; se la partita è divisa in più video, in ordine (parte 1, 2, 3…)</label>
                <textarea
                  name="video" rows={4} defaultValue={parti.map((v) => `https://www.youtube.com/watch?v=${v}`).join('\n')}
                  placeholder={'https://www.youtube.com/watch?v=...\nhttps://www.youtube.com/watch?v=...'}
                  style={{ ...inputStyle, resize: 'vertical', fontFamily: 'monospace', fontSize: 12 }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <Field label="Commentatori (vuoto = Rino Tommasi e Gianni Clerici)" name="voci" defaultValue={match.youtube_tommasi_voci ?? ''} placeholder="es. Rino Tommasi e Ubaldo Scanagatta" />
                <Field label="Canale YouTube (opzionale)" name="canale" defaultValue={match.youtube_tommasi_channel ?? ''} placeholder="es. Pete Sampras Memories" />
              </div>
              <p style={{ fontSize: 11, color: 'var(--muted)', lineHeight: 1.5 }}>
                Svuotando i link si toglie la telecronaca dalla scheda. Le telecronache con altre voci compaiono nella scheda
                ma non nei blocchi «Tommasi e Clerici» della home e delle Voci narranti.
              </p>
              <button type="submit" style={primaryButton}>Salva telecronaca</button>
            </form>
          )
        })()}
      </Section>

      <Section title="Riquadri culturali (libri, film, pubblicità...)">
        <CulturalImpactsManager
          items={impacts}
          context={{ kind: 'match', id: match.id }}
        />
      </Section>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: 32 }}>
      <h2 style={{
        fontFamily: "var(--font-serif)",
        fontSize: 18, fontWeight: 600, color: 'var(--ink)',
        marginBottom: 14, paddingBottom: 8,
        borderBottom: '1px solid rgba(var(--ink-rgb),0.12)',
      }}>
        {title}
      </h2>
      {children}
    </section>
  )
}

const avviso: React.CSSProperties = { fontSize: 13, padding: '10px 14px', borderRadius: 2, marginBottom: 12 }

const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: 9, fontWeight: 500, letterSpacing: '0.12em',
  textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 4,
}

const inputStyle: React.CSSProperties = {
  width: '100%', fontSize: 13, padding: '8px 10px',
  border: '1px solid rgba(var(--ink-rgb),0.15)', borderRadius: 2,
  boxSizing: 'border-box', color: 'var(--ink)',
  fontFamily: "var(--font-sans)",
}

const primaryButton: React.CSSProperties = {
  alignSelf: 'flex-start', fontSize: 11, fontWeight: 600,
  letterSpacing: '0.06em', textTransform: 'uppercase',
  padding: '9px 22px', background: 'var(--accent)', color: '#FFFFFF',
  border: 'none', borderRadius: 2, cursor: 'pointer',
}

function Field({ label, name, defaultValue, placeholder }: {
  label: string; name: string; defaultValue: string; placeholder?: string
}) {
  return (
    <div>
      <label style={labelStyle}>{label}</label>
      <input
        type="text" name={name} defaultValue={defaultValue} placeholder={placeholder}
        style={inputStyle}
      />
    </div>
  )
}
