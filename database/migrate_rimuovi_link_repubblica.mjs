/**
 * migrate_rimuovi_link_repubblica.mjs
 *
 * L'editore non ha mai risposto alla richiesta di autorizzazione per citare gli
 * articoli di Gianni Clerici: il sito non deve più rimandare al suo archivio.
 *
 * Le 93 partite in evidenza hanno in clerici_article_url un link di ricerca
 * generico all'archivio del quotidiano e in clerici_source la testata con la data.
 * Non sono articoli verificati e nessuna partita ha un estratto: si svuotano
 * entrambi i campi, salvando prima i valori nella tabella clerici_link_backup,
 * così l'operazione è reversibile.
 *
 * Uso:
 *   node database/migrate_rimuovi_link_repubblica.mjs            # solo conteggio
 *   node database/migrate_rimuovi_link_repubblica.mjs --applica  # esegue
 *   node database/migrate_rimuovi_link_repubblica.mjs --ripristina
 *
 * Va eseguito sia sul database locale sia su quello di produzione.
 */
import pg from 'pg'

const APPLICA = process.argv.includes('--applica')
const RIPRISTINA = process.argv.includes('--ripristina')

if (!process.env.DATABASE_URL) {
  console.error('Manca DATABASE_URL')
  process.exit(1)
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()

const FILTRO = `
  clerici_excerpt_it IS NULL
  AND (clerici_article_url ILIKE '%repubblica%' OR clerici_source ILIKE '%repubblica%')
`

try {
  if (RIPRISTINA) {
    await client.query('BEGIN')
    const r = await client.query(`
      UPDATE matches m
      SET clerici_source = b.clerici_source, clerici_article_url = b.clerici_article_url
      FROM clerici_link_backup b
      WHERE b.match_id = m.id
    `)
    await client.query('COMMIT')
    console.log(`Ripristinate ${r.rowCount} partite dal backup.`)
  } else {
    const { rows } = await client.query(`SELECT count(*)::int AS n FROM matches WHERE ${FILTRO}`)
    console.log(`Partite con link o fonte del quotidiano e senza estratto: ${rows[0].n}`)
    if (APPLICA && rows[0].n > 0) {
      await client.query('BEGIN')
      await client.query(`
        CREATE TABLE IF NOT EXISTS clerici_link_backup (
          match_id            INTEGER PRIMARY KEY,
          clerici_source      TEXT,
          clerici_article_url TEXT,
          salvato_il          TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `)
      await client.query(`
        INSERT INTO clerici_link_backup (match_id, clerici_source, clerici_article_url)
        SELECT id, clerici_source, clerici_article_url FROM matches WHERE ${FILTRO}
        ON CONFLICT (match_id) DO NOTHING
      `)
      const r = await client.query(`
        UPDATE matches SET clerici_source = NULL, clerici_article_url = NULL WHERE ${FILTRO}
      `)
      await client.query('COMMIT')
      console.log(`Fatto: ${r.rowCount} partite aggiornate, valori salvati in clerici_link_backup.`)
    } else if (!APPLICA) {
      console.log('Nessuna modifica. Rilanciare con --applica.')
    }
  }
} catch (err) {
  await client.query('ROLLBACK').catch(() => {})
  throw err
} finally {
  await client.end()
}
