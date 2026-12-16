/**
 * Contenuti di un numero della newsletter, ricavati dall'archivio.
 *
 * Ogni sezione nasce da righe del database: il generatore non inventa
 * racconti. Le due parti scritte a mano (editoriale e racconto della
 * partita) si aggiungono nella pagina di approvazione.
 *
 * Le date delle partite nel dataset Sackmann sono quelle d'inizio torneo:
 * per collocare una finale nel mese giusto si aggiungono 13 giorni (uno Slam
 * dura due settimane e la finale si gioca l'ultima domenica).
 */
import { getDb } from '@/lib/supabase'

export const MESI = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
]

const TURNI: Record<string, string> = {
  F: 'finale', SF: 'semifinale', QF: 'quarti di finale', R16: 'ottavi',
  R32: 'terzo turno', R64: 'secondo turno', R128: 'primo turno',
}

export interface PartitaDelMese {
  slug: string
  anno: number
  torneo: string
  turno: string
  vincitore: string
  sconfitto: string
  punteggio: string
  durata: string | null
  ace: { vincitore: number | null; sconfitto: number | null }
  video: boolean
  /** nota redazionale già presente sulla scheda, proposta come racconto */
  notaScheda: string | null
  /** perché è stata scelta: anniversario nel mese o partita dall'archivio */
  motivo: 'anniversario' | 'archivio'
}

export interface VoceAccadde { anno: number; anniFa: number; testo: string; slug: string | null }

export interface NumeroDelMese {
  chiave: string
  valore: string
  titolo: string
  testo: string
  slug: string
}

/** Nato nel mese. Non si scrive l'età: il database non registra le date di morte. */
export interface Compleanno { nome: string; slug: string; giorno: number; annoNascita: number; ranking: number | null }

export interface Contenuto {
  mese: string
  meseNome: string
  anno: number
  partita: PartitaDelMese | null
  accadde: { titolo: string; voci: VoceAccadde[]; ids?: number[] }
  numero: NumeroDelMese | null
  compleanni: Compleanno[]
  novita: {
    dal: string
    video: { slug: string; titolo: string }[]
    foto: { slug: string; nome: string }[]
    fotoTotale: number
  }
}

const durataTesto = (min: number | null) =>
  min ? `${Math.floor(min / 60)} ore e ${String(min % 60).padStart(2, '0')} minuti` : null

/** Esito leggibile: il ritiro si dice, non si nasconde nel punteggio. */
function esito(v: string, s: string, punteggio: string) {
  if (/RET/i.test(punteggio)) {
    return `${v} era avanti ${punteggio.replace(/\s*RET\.?/i, '').trim()} quando ${s} si è ritirato`
  }
  return `${v} batte ${s} ${punteggio}`
}

async function usatiPrima(mese: string) {
  const db = getDb()
  const righe = await db`
    SELECT content->'partita'->>'slug' AS partita, content->'numero'->>'chiave' AS numero,
           content->'accadde'->'ids' AS cultura
    FROM newsletter_issues WHERE month <> ${mese}`
  return {
    partite: righe.map((r) => r.partita).filter(Boolean) as string[],
    numeri: righe.map((r) => r.numero).filter(Boolean) as string[],
    cultura: righe.flatMap((r) => (Array.isArray(r.cultura) ? r.cultura : [])) as number[],
  }
}

const SELECT_PARTITA = (db: ReturnType<typeof getDb>) => db`
  m.slug, m.year, m.round, m.score, m.duration_min, m.youtube_video_id,
  m.w_ace, m.l_ace, m.editorial_note_it,
  w.first_name || ' ' || w.last_name AS vincitore,
  l.first_name || ' ' || l.last_name AS sconfitto,
  t.name AS torneo,
  COALESCE(w.grand_slams, 0) + COALESCE(l.grand_slams, 0) AS richiamo`

async function partitaDelMese(mm: number, usate: string[]): Promise<PartitaDelMese | null> {
  const db = getDb()
  let motivo: PartitaDelMese['motivo'] = 'anniversario'
  let [r] = await db`
    SELECT ${SELECT_PARTITA(db)}
    FROM matches m
    JOIN players w ON w.id = m.winner_id
    JOIN players l ON l.id = m.loser_id
    JOIN tournaments t ON t.id = m.tournament_id
    WHERE m.round = 'F'
      AND EXTRACT(MONTH FROM m.match_date + 13)::int = ${mm}
      AND NOT (m.slug = ANY(${usate}::text[]))
    ORDER BY (m.youtube_video_id IS NOT NULL) DESC, richiamo DESC, m.year
    LIMIT 1`
  if (!r) {
    // mese senza finali Slam (febbraio-aprile, ottobre-novembre): una partita
    // in evidenza con video, tra quelle non ancora raccontate
    motivo = 'archivio'
    ;[r] = await db`
      SELECT ${SELECT_PARTITA(db)}
      FROM matches m
      JOIN players w ON w.id = m.winner_id
      JOIN players l ON l.id = m.loser_id
      JOIN tournaments t ON t.id = m.tournament_id
      WHERE m.featured AND m.youtube_video_id IS NOT NULL
        AND NOT (m.slug = ANY(${usate}::text[]))
      ORDER BY richiamo DESC, m.year
      LIMIT 1`
  }
  if (!r) return null
  return {
    slug: r.slug,
    anno: r.year,
    torneo: r.torneo,
    turno: TURNI[r.round] ?? r.round,
    vincitore: r.vincitore,
    sconfitto: r.sconfitto,
    punteggio: r.score,
    durata: durataTesto(r.duration_min),
    ace: { vincitore: r.w_ace, sconfitto: r.l_ace },
    video: Boolean(r.youtube_video_id),
    notaScheda: r.editorial_note_it,
    motivo,
  }
}

async function accadde(mm: number, annoUscita: number, esclusa: string | null, culturaUsata: number[]) {
  const db = getDb()
  const finali = await db`
    SELECT m.slug, m.year, m.score, t.name AS torneo,
           w.first_name || ' ' || w.last_name AS vincitore,
           l.first_name || ' ' || l.last_name AS sconfitto
    FROM matches m
    JOIN players w ON w.id = m.winner_id
    JOIN players l ON l.id = m.loser_id
    JOIN tournaments t ON t.id = m.tournament_id
    WHERE m.round = 'F' AND EXTRACT(MONTH FROM m.match_date + 13)::int = ${mm}
      AND m.slug IS DISTINCT FROM ${esclusa}
    ORDER BY md5(m.slug || ${String(annoUscita)})
    LIMIT 5`
  if (finali.length > 0) {
    finali.sort((a, b) => a.year - b.year)
    return {
      titolo: `Accadde a ${MESI[mm - 1]}`,
      voci: finali.map((f) => ({
        anno: f.year,
        anniFa: annoUscita - f.year,
        testo: `${f.torneo}, finale: ${esito(f.vincitore, f.sconfitto, f.score)}.`,
        slug: f.slug,
      })),
    }
  }
  // nessuna finale nel mese: tre voci dal tennis fuori dal campo
  const voci = await db`
    SELECT id, title, year, body FROM cultural_impacts
    WHERE type <> 'ad' AND year BETWEEN 1980 AND 2002
      AND NOT (id = ANY(${culturaUsata}::int[]))
    ORDER BY md5(id::text || ${String(mm)})
    LIMIT 3`
  return {
    titolo: 'Dall’archivio, fuori dal campo',
    ids: voci.map((v) => v.id as number),
    voci: voci.map((v) => ({
      anno: v.year,
      anniFa: annoUscita - v.year,
      testo: `${v.title}. ${String(v.body).split(/(?<=\.)\s/)[0]}`,
      slug: null,
    })),
  }
}

/**
 * Il numero del mese. Le statistiche di servizio esistono solo dal 1991:
 * ogni primato è il massimo dell'archivio, e il testo lo dice.
 * La famiglia di statistica ruota con il mese.
 */
async function numeroDelMese(mm: number, usati: string[]): Promise<NumeroDelMese | null> {
  const db = getDb()
  const famiglie = ['ace', 'durata', 'bp', 'upset', 'ace_sconfitto'] as const
  for (let k = 0; k < famiglie.length; k++) {
    const fam = famiglie[(mm + k) % famiglie.length]
    const colonna = {
      ace: db`m.w_ace`, durata: db`m.duration_min`, bp: db`m.w_bpsaved`,
      upset: db`m.winner_rank`, ace_sconfitto: db`m.l_ace`,
    }[fam]
    const filtro = fam === 'upset' ? db`m.winner_rank > 80 AND m.loser_rank <= 5` : db`${colonna} IS NOT NULL`
    const righe = await db`
      SELECT m.slug, m.year, m.round, m.score, ${colonna} AS valore,
             m.w_bpfaced AS bp_su, m.loser_rank AS rank_su,
             w.first_name || ' ' || w.last_name AS vincitore,
             l.first_name || ' ' || l.last_name AS sconfitto, t.name AS torneo
      FROM matches m
      JOIN players w ON w.id = m.winner_id
      JOIN players l ON l.id = m.loser_id
      JOIN tournaments t ON t.id = m.tournament_id
      WHERE ${filtro}
      ORDER BY ${colonna} DESC
      LIMIT 12`
    const r = righe.find((x) => !usati.includes(`${fam}:${x.slug}`))
    if (!r) continue
    const dove = `${r.torneo} ${r.year}, ${TURNI[r.round] ?? r.round}`
    const chiave = `${fam}:${r.slug}`
    if (fam === 'ace') {
      return { chiave, slug: r.slug, valore: String(r.valore), titolo: 'ace in una sola partita',
        testo: `${r.vincitore} contro ${r.sconfitto}, ${dove}, finita ${r.score}. È il massimo dell'archivio per gli Slam dal 1991 al 2002, gli anni in cui le statistiche di servizio si registravano partita per partita.` }
    }
    if (fam === 'durata') {
      return { chiave, slug: r.slug, valore: `${Math.floor(r.valore / 60)}h${String(r.valore % 60).padStart(2, '0')}`, titolo: 'in campo, una partita sola',
        testo: `${esito(r.vincitore, r.sconfitto, r.score)}, ${dove}.` }
    }
    if (fam === 'bp') {
      return { chiave, slug: r.slug, valore: String(r.valore), titolo: `palle break annullate su ${r.bp_su}`,
        testo: `${r.vincitore} contro ${r.sconfitto}, ${dove}: ${r.score}. Il punteggio racconta una partita in controllo, i numeri un'altra.` }
    }
    if (fam === 'upset') {
      return { chiave, slug: r.slug, valore: `n. ${r.valore}`, titolo: `batte il numero ${r.rank_su} del mondo`,
        testo: `${dove}: ${r.vincitore}, numero ${r.valore} della classifica, batte ${r.sconfitto} ${r.score}.` }
    }
    return { chiave, slug: r.slug, valore: String(r.valore), titolo: 'ace. E ha perso',
      testo: `${r.sconfitto} li serve contro ${r.vincitore}, ${dove}, e perde ${r.score}.` }
  }
  return null
}

async function compleanni(mm: number): Promise<Compleanno[]> {
  const db = getDb()
  const righe = await db`
    SELECT slug, first_name || ' ' || last_name AS nome, birth_date, atp_peak_rank
    FROM players
    WHERE EXTRACT(MONTH FROM birth_date)::int = ${mm} AND atp_peak_rank <= 50
    ORDER BY atp_peak_rank, birth_date
    LIMIT 6`
  return righe
    .map((r) => {
      const d = new Date(r.birth_date)
      return { nome: r.nome, slug: r.slug, giorno: d.getUTCDate(), annoNascita: d.getUTCFullYear(), ranking: r.atp_peak_rank }
    })
    .sort((a, b) => a.giorno - b.giorno)
}

async function novita(dal: Date) {
  const db = getDb()
  const video = await db`
    SELECT m.slug, m.year, t.name AS torneo,
           w.last_name AS vincitore, l.last_name AS sconfitto
    FROM matches m
    JOIN players w ON w.id = m.winner_id
    JOIN players l ON l.id = m.loser_id
    JOIN tournaments t ON t.id = m.tournament_id
    WHERE m.youtube_video_id IS NOT NULL AND m.youtube_verified_at >= ${dal}
    ORDER BY COALESCE(w.grand_slams, 0) + COALESCE(l.grand_slams, 0) DESC
    LIMIT 5`
  const foto = await db`
    SELECT slug, first_name || ' ' || last_name AS nome, COUNT(*) OVER()::int AS totale
    FROM players
    WHERE photo_url IS NOT NULL AND photo_checked_at >= ${dal}
    ORDER BY atp_peak_rank NULLS LAST
    LIMIT 4`
  return {
    dal: dal.toISOString().slice(0, 10),
    video: video.map((v) => ({ slug: v.slug, titolo: `${v.vincitore}–${v.sconfitto}, ${v.torneo} ${v.year}` })),
    foto: foto.map((f) => ({ slug: f.slug, nome: f.nome })),
    fotoTotale: foto[0]?.totale ?? 0,
  }
}

/** Genera i contenuti del numero del mese indicato ('AAAA-MM'). */
export async function generaContenuto(mese: string): Promise<Contenuto> {
  const [anno, mm] = mese.split('-').map((n) => parseInt(n, 10))
  const db = getDb()
  const usati = await usatiPrima(mese)
  const [ultimo] = await db`
    SELECT created_at FROM newsletter_issues WHERE month < ${mese} ORDER BY month DESC LIMIT 1`
  const dal = ultimo?.created_at ?? new Date(Date.now() - 31 * 24 * 3600 * 1000)

  const partita = await partitaDelMese(mm, usati.partite)
  const [acc, numero, nati, nuovo] = await Promise.all([
    accadde(mm, anno, partita?.slug ?? null, usati.cultura),
    numeroDelMese(mm, usati.numeri),
    compleanni(mm),
    novita(new Date(dal)),
  ])
  return { mese, meseNome: MESI[mm - 1], anno, partita, accadde: acc, numero, compleanni: nati, novita: nuovo }
}

export function oggettoNumero(c: Contenuto) {
  const meseAnno = `${c.meseNome.charAt(0).toUpperCase()}${c.meseNome.slice(1)} ${c.anno}`
  if (!c.partita) return `Stopvolley · ${meseAnno}`
  return `Stopvolley · ${meseAnno}: ${c.partita.vincitore.split(' ').at(-1)}–${c.partita.sconfitto.split(' ').at(-1)}, ${c.partita.torneo} ${c.partita.anno}`
}
