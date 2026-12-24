/**
 * Composizione delle didascalie e del messaggio della card di un post.
 *
 * Usato da genera_calendario_social.mjs (quando crea il calendario) e da
 * ricomponi_social.mjs (che riscrive i testi di un calendario già fatto senza
 * toccare la scelta dei contenuti). Una sola regola per tutti e due.
 *
 * Struttura, pensata per far commentare:
 *   1. il racconto (testo scritto a mano, social/testi.json)
 *   2. la domanda, con invito esplicito a rispondere nei commenti
 *   3. dove trovare scheda e video
 *   4. crediti della foto e hashtag
 *
 * Instagram non rende cliccabili i link nelle didascalie: lì si rimanda al
 * link del profilo, che punta a stopvolley.it/ig (i post usciti, ognuno con la
 * sua scheda). Su Facebook il link è quello vero della scheda.
 */

export const SITO = 'stopvolley.it'
export const LINK_PROFILO = `https://${SITO}/ig`

/** Domande a rotazione per i post senza una domanda scritta a mano. */
export const DOMANDE = {
  match: [
    'Dove eravate quel giorno?',
    "L'avete vista in diretta? Con chi, e dove?",
    'Per chi tifavate, quel giorno?',
    'Qual è la prima immagine che vi torna in mente di questa partita?',
  ],
  stat: [
    'Ve lo ricordavate?',
    'Quale altro numero di quegli anni vi è rimasto in testa?',
    'Lo sapevate? Taggate chi se lo ricorda.',
  ],
  player: [
    'Qual è la sua partita che non dimenticate?',
    'Era il vostro giocatore? Raccontateci perché.',
  ],
}

/** Inviti a rispondere, a rotazione: la stessa formula ogni volta stanca. */
const INVITI = [
  'Scrivetelo nei commenti 👇',
  'Vi leggiamo nei commenti 👇',
  'Raccontatecelo qui sotto 👇',
  'La vostra risposta nei commenti 👇',
]

const RIGA_LINK = {
  match: { ig: 'Scheda completa e video: link nel profilo, stopvolley.it', fb: '▶ Scheda completa e video' },
  stat: { ig: 'Tutti i numeri della partita: link nel profilo, stopvolley.it', fb: '▶ Tutti i numeri della partita' },
  player: { ig: 'Tutte le sue partite: link nel profilo, stopvolley.it', fb: '▶ Tutte le sue partite' },
}

const pagina = (p) => `https://${SITO}/${p.tipo === 'player' ? 'giocatori' : 'partite'}/${p.slug}`
export const conUtm = (url, fonte, mezzo, campagna) =>
  `${url}?utm_source=${fonte}&utm_medium=${mezzo}&utm_campaign=${campagna}`

/**
 * Il messaggio grande della card: la prima frase del racconto, o le prime due
 * se la prima è solo un'ambientazione breve («Dicembre 1983, erba di Kooyong.»).
 */
export function messaggioCard(testo) {
  const frasi = testo.split(/(?<=[.!?])\s+/).filter(Boolean)
  let m = frasi[0] ?? ''
  if (m.length < 45 && frasi[1] && (m + ' ' + frasi[1]).length <= 140) m = `${m} ${frasi[1]}`
  return m.length > 150 ? `${m.slice(0, 147).replace(/\s+\S*$/, '')}…` : m
}

/** Domanda con l'invito: se la domanda già chiede di commentare, niente doppione. */
function domandaConInvito(domanda, giro) {
  const pulita = domanda.replace(/\s*(Raccontatecelo|Ditecelo|Scrivetelo) nei commenti\.?$/i, '').trim()
  return `💬 ${pulita}\n${INVITI[giro % INVITI.length]}`
}

/**
 * Compone in place didascalia (Instagram), didascaliaFacebook, messaggio,
 * domanda e linkBio di un post. `giro` tiene le rotazioni tra un post e
 * l'altro: va passato sempre lo stesso oggetto, nell'ordine del calendario.
 */
export function componi(p, scritto, giro) {
  giro.domanda ??= { match: 0, stat: 0, player: 0 }
  giro.invito ??= 0
  const domande = DOMANDE[p.tipo] ?? DOMANDE.match
  const domandaGirata = domande[giro.domanda[p.tipo]++ % domande.length]
  p.domanda = scritto?.domanda ?? domandaGirata
  const testo = (scritto?.testo ?? p.testoBase ?? '').trim()
  p.testoBase = testo
  p.messaggio = scritto?.messaggio ?? messaggioCard(testo)

  const domanda = domandaConInvito(p.domanda, giro.invito++)
  const crediti = p.foto ? `Foto: ${p.credFoto}.` : ''
  const riga = RIGA_LINK[p.tipo] ?? RIGA_LINK.match
  const tagFacebook = p.hashtag.split(' ').filter((h) => !/TennisHistory|ArchivioTennis|TennisStats|ClassicTennis/.test(h)).slice(0, 4).join(' ')

  p.didascalia = [testo, domanda, riga.ig, crediti, p.hashtag].filter(Boolean).join('\n\n')
  p.didascaliaFacebook = [
    testo,
    domanda,
    `${riga.fb}: ${conUtm(pagina(p), 'facebook', 'social', p.data)}`,
    crediti,
    tagFacebook,
  ].filter(Boolean).join('\n\n')
  p.linkBio = LINK_PROFILO
  return p
}

/** Indirizzo della card (generatore /api/social) per un post del calendario. */
export function urlCard(post) {
  const p = new URLSearchParams()
  p.set('t', post.tipo)
  // tutte in 4:5: nel feed occupano più schermo e il testo si legge meglio
  p.set('f', '4x5')
  p.set('k', post.rubrica.toUpperCase())
  if (post.numero)      p.set('n', post.numero)
  if (post.titolo)      p.set('h', post.titolo)
  if (post.sottotitolo) p.set('s', post.sottotitolo)
  if (post.messaggio)   p.set('m', post.messaggio)
  if (post.tipo === 'match') {
    p.set('winner', post.vincitore)
    p.set('loser', post.sconfitto)
    // sigle per esteso: sulla card «RET» non lo capisce chi non segue il tennis
    p.set('score', post.punteggio.replace(/\bRET\b/, 'ritiro').replace(/\bW\/O\b/, 'a tavolino').replace(/\bDEF\b/, 'squalifica'))
    p.set('tourn', post.torneo)
    p.set('year', String(post.anno))
    p.set('round', post.turno)
  }
  if (post.foto) {
    p.set('foto', post.foto)
    p.set('cred', post.credFoto)
  }
  return `/api/social?${p.toString()}`
}

/** Il calendario in Markdown, da leggere e copiare a mano. */
export function markdown(settimane) {
  const righe = [
    '# Calendario social — Stopvolley',
    '',
    `Generato il ${new Date().toISOString().slice(0, 10)} da \`database/genera_calendario_social.mjs\`.`,
    'Ogni didascalia usa solo dati presenti in archivio. Dove serve una rifinitura umana è segnalato.',
    '',
  ]
  for (const s of settimane) {
    righe.push(`## Settimana ${s.numero} — dal ${s.lunedi} · ${s.tema}`, '')
    for (const p of s.post) {
      righe.push(`### ${p.data} · ${p.giorno} ${p.ora} · ${p.rubrica}`)
      righe.push('')
      righe.push(`**Card**: \`${p.card}\` (${p.formato})`)
      righe.push('')
      righe.push('```')
      righe.push(p.didascalia)
      righe.push('')
      righe.push(p.hashtag)
      righe.push('```')
      righe.push('', '**Facebook** (link cliccabile):', '', '```', p.didascaliaFacebook, '', p.hashtag, '```')
      righe.push('', `**Link nel profilo Instagram**: ${p.linkBio} (fisso: elenca i post usciti con le loro schede)`)
      righe.push('', `**Storia**: ${p.storia}`)
      if (p.daRifinire) righe.push('', `> Da rifinire: ${p.daRifinire}`)
      righe.push('')
    }
  }
  return righe.join('\n')
}
