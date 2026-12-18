/**
 * Nome del file della card di un post del calendario, senza estensione.
 *
 * Condiviso da genera_card_social.mjs (che scrive i PNG), prepara_card_jpg.py
 * (che li converte) e pubblica_social.mjs (che cerca il JPG da pubblicare):
 * se cambia qui, cambia per tutti.
 */
export function nomeCard(p) {
  const coda = (p.slug ?? p.titolo ?? '')
    .toString()
    .slice(0, 40)
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
  return `${p.data}-${p.tipo}-${coda}`
}
