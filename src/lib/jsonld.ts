/**
 * Dati strutturati schema.org (JSON-LD) per le pagine pubbliche.
 *
 * Descrivono ai motori di ricerca e agli assistenti AI cosa c'è in pagina:
 * una partita (SportsEvent), un'edizione di torneo (SportsEvent con le sue
 * partite), un giocatore (ProfilePage + Person), il sito (WebSite +
 * Organization) e il percorso di navigazione (BreadcrumbList).
 *
 * Regola: solo dati che stanno davvero nella pagina e nel database. Niente
 * VideoObject: Google richiede la data di caricamento del video, che non
 * abbiamo; niente valutazioni o recensioni.
 */
import { SITE_URL } from '@/lib/site'
import { nomePaese } from '@/lib/paesi'
import { ROUND_LABELS } from '@/lib/types'
import type { Match, Player, Tournament } from '@/lib/types'

type Nodo = Record<string, unknown>

const abs = (percorso: string) => `${SITE_URL}${percorso}`
const nomeGiocatore = (p: Player) => `${p.first_name} ${p.last_name}`
const nomeTorneo = (t: Tournament) => t.name_it ?? t.name

/**
 * match_date, nel dataset Sackmann, è la data d'inizio del torneo (uguale per
 * tutte le partite di un'edizione): la usiamo solo come inizio dell'edizione,
 * mai come giorno della singola partita. Uscita in formato AAAA-MM-GG.
 */
function soloData(d: unknown): string | undefined {
  if (!d) return undefined
  const x = d instanceof Date ? d : new Date(String(d))
  return isNaN(x.getTime()) ? undefined : x.toISOString().slice(0, 10)
}

export const ID_SITO = `${SITE_URL}/#website`
export const ID_EDITORE = `${SITE_URL}/#organization`

/** Fonte dei dati statistici, da citare in ogni scheda che li usa. */
const FONTE_SACKMANN = {
  '@type': 'Dataset',
  name: 'Tennis ATP — Jeff Sackmann',
  url: 'https://github.com/JeffSackmann/tennis_atp',
  license: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
}

function luogo(t: Tournament | undefined): Nodo | undefined {
  if (!t?.city) return undefined
  return {
    '@type': 'Place',
    name: t.city,
    address: { '@type': 'PostalAddress', addressLocality: t.city, addressCountry: t.country_code ?? undefined },
  }
}

function personaBreve(p: Player | undefined): Nodo | undefined {
  if (!p) return undefined
  return { '@type': 'Person', name: nomeGiocatore(p), url: abs(`/giocatori/${p.slug}`) }
}

export function briciole(voci: { nome: string; percorso: string }[]): Nodo {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: voci.map((v, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: v.nome,
      item: abs(v.percorso),
    })),
  }
}

/** Home: il sito e chi lo pubblica, con la ricerca giocatori. */
export function schedaSito(): Nodo[] {
  return [
    {
      '@type': 'WebSite',
      '@id': ID_SITO,
      name: 'Stopvolley',
      alternateName: 'Stopvolley — archivio del tennis 1980–2002',
      url: `${SITE_URL}/`,
      inLanguage: 'it-IT',
      publisher: { '@id': ID_EDITORE },
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/giocatori?q={search_term_string}` },
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'Organization',
      '@id': ID_EDITORE,
      name: 'Stopvolley',
      url: `${SITE_URL}/`,
      // sameAs con Instagram e Facebook da aggiungere quando gli account esistono
    },
  ]
}

/** Nome leggibile di una partita: «Sampras – Agassi, finale US Open 2002». */
export function nomePartita(m: Match): string {
  const w = m.winner ? nomeGiocatore(m.winner) : '?'
  const l = m.loser ? nomeGiocatore(m.loser) : '?'
  const turno = (ROUND_LABELS[m.round] ?? m.round).toLowerCase()
  const torneo = m.tournament ? nomeTorneo(m.tournament) : ''
  return `${w} – ${l}, ${turno} ${torneo} ${m.year}`.replace(/\s+/g, ' ').trim()
}

export function schedaPartita(m: Match): Nodo[] {
  const w = m.winner ? nomeGiocatore(m.winner) : null
  const l = m.loser ? nomeGiocatore(m.loser) : null
  const t = m.tournament
  const esito = w && l ? `${w} batte ${l}${m.score ? ` ${m.score}` : ''}.` : undefined

  const evento: Nodo = {
    '@type': 'SportsEvent',
    '@id': abs(`/partite/${m.slug}#evento`),
    name: nomePartita(m),
    url: abs(`/partite/${m.slug}`),
    sport: 'Tennis',
    description: esito,
    location: luogo(t),
    competitor: [personaBreve(m.winner), personaBreve(m.loser)].filter(Boolean),
    superEvent: t
      ? {
          '@type': 'SportsEvent',
          name: `${nomeTorneo(t)} ${m.year}`,
          url: abs(`/tornei/${t.slug}/${m.year}`),
          startDate: soloData(m.match_date),
        }
      : undefined,
    isBasedOn: FONTE_SACKMANN,
  }

  const percorso = [{ nome: 'Stopvolley', percorso: '/' }, { nome: 'Tornei', percorso: '/tornei' }]
  if (t) {
    percorso.push({ nome: nomeTorneo(t), percorso: `/tornei/${t.slug}` })
    percorso.push({ nome: String(m.year), percorso: `/tornei/${t.slug}/${m.year}` })
  }
  percorso.push({ nome: nomePartita(m), percorso: `/partite/${m.slug}` })

  return [evento, briciole(percorso)]
}

export function schedaGiocatore(p: Player): Nodo[] {
  const nome = nomeGiocatore(p)
  const url = abs(`/giocatori/${p.slug}`)
  const persona: Nodo = {
    '@type': 'Person',
    '@id': `${url}#persona`,
    name: nome,
    givenName: p.first_name,
    familyName: p.last_name,
    url,
    jobTitle: 'Tennista professionista',
    birthDate: soloData(p.birth_date),
    nationality: p.country_code ? { '@type': 'Country', name: nomePaese(p.country_code) } : undefined,
    height: p.height_cm ? { '@type': 'QuantitativeValue', value: p.height_cm, unitCode: 'CMT' } : undefined,
    image: p.photo_url ? (p.photo_url.startsWith('/') ? abs(p.photo_url) : p.photo_url) : undefined,
    description: p.bio_it ? p.bio_it.slice(0, 300).replace(/\s+\S*$/, '') + '…' : undefined,
  }
  return [
    { '@type': 'ProfilePage', url, inLanguage: 'it-IT', mainEntity: persona, isPartOf: { '@id': ID_SITO } },
    briciole([
      { nome: 'Stopvolley', percorso: '/' },
      { nome: 'Giocatori', percorso: '/giocatori' },
      { nome, percorso: `/giocatori/${p.slug}` },
    ]),
  ]
}

export function schedaTorneo(t: Tournament): Nodo[] {
  return [
    briciole([
      { nome: 'Stopvolley', percorso: '/' },
      { nome: 'Tornei', percorso: '/tornei' },
      { nome: nomeTorneo(t), percorso: `/tornei/${t.slug}` },
    ]),
  ]
}

/** Un'edizione di un torneo, con le sue partite come sotto-eventi. */
export function schedaEdizione(t: Tournament, anno: number, partite: Match[]): Nodo[] {
  const url = abs(`/tornei/${t.slug}/${anno}`)
  const finale = partite.find((m) => m.round === 'F')
  return [
    {
      '@type': 'SportsEvent',
      '@id': `${url}#evento`,
      name: `${nomeTorneo(t)} ${anno}`,
      url,
      sport: 'Tennis',
      startDate: soloData(partite[0]?.match_date) ?? String(anno),
      location: luogo(t),
      description: finale?.winner && finale.loser
        ? `Finale: ${nomeGiocatore(finale.winner)} batte ${nomeGiocatore(finale.loser)}${finale.score ? ` ${finale.score}` : ''}.`
        : undefined,
      subEvent: partite.map((m) => ({ '@type': 'SportsEvent', name: nomePartita({ ...m, tournament: m.tournament ?? t }), url: abs(`/partite/${m.slug}`) })),
      isBasedOn: FONTE_SACKMANN,
    },
    briciole([
      { nome: 'Stopvolley', percorso: '/' },
      { nome: 'Tornei', percorso: '/tornei' },
      { nome: nomeTorneo(t), percorso: `/tornei/${t.slug}` },
      { nome: String(anno), percorso: `/tornei/${t.slug}/${anno}` },
    ]),
  ]
}
