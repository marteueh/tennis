/**
 * Indirizzo pubblico del sito e permesso di indicizzazione.
 *
 * Il sito si lascia indicizzare solo quando risponde sul dominio definitivo.
 * Su ogni altro indirizzo (server di prova Eurhosting, localhost) robots.txt
 * vieta tutto e le pagine portano "noindex": così i motori non memorizzano
 * pagine sotto un indirizzo destinato a sparire.
 */
export const SITE_URL = (process.env.AUTH_URL ?? 'https://stopvolley.it').replace(/\/+$/, '')

const DOMINI_DEFINITIVI = ['stopvolley.it', 'www.stopvolley.it']

export const indicizzabile = (() => {
  try {
    return DOMINI_DEFINITIVI.includes(new URL(SITE_URL).hostname)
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
