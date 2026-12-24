/**
 * La stagione degli Slam: quale torneo «si respira» in un certo giorno.
 *
 * Stesse stagioni del calendario social (database/genera_calendario_social.mjs):
 *   dicembre–febbraio      Australian Open
 *   marzo–maggio           Roland Garros
 *   giugno–metà agosto     Wimbledon
 *   metà agosto–ottobre    US Open
 *   novembre               tutti gli Slam (il mese dei numeri uno)
 *
 * Le due settimane del torneo sono approssimate a date fisse: bastano per
 * dire «si gioca in questi giorni», non servono le date esatte di ogni anno.
 */

export type TorneoSlam = 'Australian Open' | 'Roland Garros' | 'Wimbledon' | 'US Open'

interface Finestra { da: string; a: string } // MM-GG, estremi inclusi

const IN_CORSO: Record<TorneoSlam, Finestra> = {
  'Australian Open': { da: '01-11', a: '02-01' },
  'Roland Garros':   { da: '05-24', a: '06-08' },
  'Wimbledon':       { da: '06-29', a: '07-13' },
  'US Open':         { da: '08-24', a: '09-14' },
}

const CITTA: Record<TorneoSlam, string> = {
  'Australian Open': 'Melbourne',
  'Roland Garros':   'Parigi',
  'Wimbledon':       'Wimbledon',
  'US Open':         'New York',
}

const ARTICOLO: Record<TorneoSlam, string> = {
  'Australian Open': 'gli Australian Open',
  'Roland Garros':   'il Roland Garros',
  'Wimbledon':       'Wimbledon',
  'US Open':         'gli US Open',
}

export interface Stagione {
  torneo: TorneoSlam | null // null = tutti gli Slam
  fase: 'vigilia' | 'in corso' | 'dopo' | 'tutti'
  occhiello: string
  titolo: string
}

/** Data di Roma come «MM-GG». */
function meseGiorno(d: Date) {
  // formatToParts: il formato della stringa intera cambia con le opzioni
  // (senza anno «sv-SE» scrive GG/MM), le parti no
  const parti = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', month: '2-digit', day: '2-digit' }).formatToParts(d)
  const v = (t: string) => parti.find((x) => x.type === t)?.value ?? ''
  return `${v('month')}-${v('day')}`
}

export function stagioneSlam(adesso = new Date()): Stagione {
  const md = meseGiorno(adesso)
  const mese = md.slice(0, 2)

  let torneo: TorneoSlam | null
  if (mese === '12' || mese === '01' || mese === '02') torneo = 'Australian Open'
  else if (mese >= '03' && mese <= '05') torneo = 'Roland Garros'
  else if (mese === '06' || mese === '07' || md <= '08-15') torneo = 'Wimbledon'
  else if (mese === '11') torneo = null
  else torneo = 'US Open'

  if (!torneo) {
    return { torneo: null, fase: 'tutti', occhiello: 'Partite in evidenza', titolo: 'Le partite della settimana' }
  }

  const f = IN_CORSO[torneo]
  // dicembre viene prima di gennaio anche se «12» > «01»
  const primaDelTorneo = mese === '12' || md < f.da
  const fase = md >= f.da && md <= f.a ? 'in corso' : primaDelTorneo ? 'vigilia' : 'dopo'
  const occhiello =
    fase === 'in corso' ? `${torneo} · si gioca in questi giorni`
    : fase === 'vigilia' ? `Verso ${ARTICOLO[torneo]}`
    : torneo
  return { torneo, fase, occhiello, titolo: `Le grandi partite di ${CITTA[torneo]}` }
}

/** Numero della settimana (lunedì–domenica) contato dal 5 gennaio 1970, per ruotare la scelta. */
export function settimanaAssoluta(adesso = new Date()) {
  return Math.floor((adesso.getTime() / 86_400_000 + 3) / 7)
}

/** Mescolamento deterministico: stesso seme, stesso ordine (per tutta la settimana). */
export function mescola<T>(lista: T[], seme: number): T[] {
  let s = seme >>> 0
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const a = [...lista]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
