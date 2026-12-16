/**
 * migrate_nome_stopvolley.mjs
 *
 * Cambio di nome del progetto: "Ace Chronicle" → "Stopvolley".
 * Il nome compare anche dentro testi salvati nel database (per esempio le voci
 * di impatto culturale scritte da migrate_cultura_periodo.mjs): questo script
 * le trova e le corregge in tutte le colonne di testo dello schema public.
 *
 * Uso:
 *   node database/migrate_nome_stopvolley.mjs            # solo conteggio, non modifica nulla
 *   node database/migrate_nome_stopvolley.mjs --applica  # esegue le sostituzioni
 *
 * Va eseguito sia sul database locale sia su quello di produzione.
 * Stampa solo conteggi per tabella e colonna, mai il contenuto delle righe.
 */
import pg from 'pg'

const APPLICA = process.argv.includes('--applica')
const SOSTITUZIONI = [
  ['Ace Chronicle', 'Stopvolley'],
  ['acechronicle.it', 'stopvolley.it'],
  ['#AceChronicle', '#Stopvolley'],
]

if (!process.env.DATABASE_URL) {
  console.error('Manca DATABASE_URL')
  process.exit(1)
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()

const { rows: colonne } = await client.query(`
  SELECT c.table_name, c.column_name
  FROM information_schema.columns c
  JOIN information_schema.tables t
    ON t.table_schema = c.table_schema AND t.table_name = c.table_name
  WHERE c.table_schema = 'public'
    AND t.table_type = 'BASE TABLE'
    AND c.data_type IN ('text', 'character varying')
  ORDER BY c.table_name, c.column_name
`)

let totale = 0
try {
  if (APPLICA) await client.query('BEGIN')
  for (const { table_name: tabella, column_name: colonna } of colonne) {
    const t = `"${tabella.replace(/"/g, '""')}"`
    const c = `"${colonna.replace(/"/g, '""')}"`
    for (const [vecchio, nuovo] of SOSTITUZIONI) {
      const { rows } = await client.query(
        `SELECT count(*)::int AS n FROM ${t} WHERE ${c} LIKE '%' || $1 || '%'`,
        [vecchio],
      )
      const n = rows[0].n
      if (n === 0) continue
      totale += n
      console.log(`${tabella}.${colonna}: ${n} righe con "${vecchio}"`)
      if (APPLICA) {
        await client.query(
          `UPDATE ${t} SET ${c} = replace(${c}, $1, $2) WHERE ${c} LIKE '%' || $1 || '%'`,
          [vecchio, nuovo],
        )
      }
    }
  }
  if (APPLICA) await client.query('COMMIT')
} catch (err) {
  if (APPLICA) await client.query('ROLLBACK')
  throw err
} finally {
  await client.end()
}

if (totale === 0) console.log('Nessuna occorrenza del vecchio nome nel database.')
else console.log(APPLICA ? `Fatto: ${totale} sostituzioni.` : `Da correggere: ${totale}. Rilanciare con --applica.`)
