/**
 * migrate_telecronache_parti.mjs
 *
 * Telecronache divise in più video su YouTube («1/3», «2/3», …): la colonna
 * matches.youtube_tommasi_parti conserva le parti in ordine, come
 * [{ "id": "<videoId>", "n": 1, "di": 3 }, …]. youtube_tommasi_id resta la
 * prima parte disponibile (anteprima e blocchi della home).
 *
 * Uso: node --env-file=.env.local database/migrate_telecronache_parti.mjs
 * Si può rilanciare.
 */
import pg from 'pg'

if (!process.env.DATABASE_URL) {
  console.error('Manca DATABASE_URL')
  process.exit(1)
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
await client.query('ALTER TABLE matches ADD COLUMN IF NOT EXISTS youtube_tommasi_parti jsonb')
const { rows } = await client.query('SELECT count(*)::int AS n FROM matches WHERE youtube_tommasi_parti IS NOT NULL')
console.log('Colonna youtube_tommasi_parti presente. Partite con più parti:', rows[0].n)
await client.end()
