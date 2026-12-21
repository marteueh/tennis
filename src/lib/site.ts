/**
 * Indirizzo pubblico del sito e permesso di indicizzazione.
 *
 * Il sito si lascia indicizzare solo sul dominio definitivo e a interruttore aperto.
 * Su ogni altro indirizzo (server di prova Eurhosting, localhost) robots.txt
 * vieta tutto e le pagine portano "noindex": così i motori non memorizzano
 * pagine sotto un indirizzo destinato a sparire.
 */
export const SITE_URL = (process.env.AUTH_URL ?? 'https://stopvolley.it').replace(/\/+$/, '')

const DOMINI_DEFINITIVI = ['stopvolley.it', 'www.stopvolley.it']

/**
 * Apertura ai motori di ricerca: serve il dominio definitivo E l'interruttore
 * INDICIZZAZIONE=aperta nel .env.local del server. Così AUTH_URL può puntare
 * già a stopvolley.it (accesso, link, cookie) senza aprire l'indicizzazione.
 */
export const indicizzabile = (() => {
  try {
    return DOMINI_DEFINITIVI.includes(new URL(SITE_URL).hostname) && process.env.INDICIZZAZIONE === 'aperta'
  } catch {
    return false
  }
})()

/**
 * Indirizzo pubblico definitivo, per i link che escono dal sito (email,
 * social). Non dipende da AUTH_URL, che sul server di prova punta ancora
 * all'indirizzo provvisorio.
 */
export const PUBLIC_URL = 'https://stopvolley.it'

/**
 * Profili social ufficiali: piè di pagina del sito, newsletter e dati
 * strutturati (sameAs). La Pagina Facebook non ha ancora un nome utente:
 * quando ci sarà, basta cambiare l'indirizzo qui.
 */
export const SOCIAL = [
  { nome: 'Instagram', url: 'https://www.instagram.com/stopvolley.it/' },
  { nome: 'Facebook', url: 'https://www.facebook.com/1407037819169754' },
] as const
