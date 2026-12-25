/**
 * migrate_telecronache_voci.mjs
 *
 * Chi commenta la telecronaca italiana (matches.youtube_tommasi_voci): vuoto =
 * Rino Tommasi e Gianni Clerici; altrimenti i nomi, per esempio «Rino Tommasi
 * e Ubaldo Scanagatta» o «telecronaca RAI». Serve per inserire a mano anche le
 * telecronache con altre voci.
 *
 * Uso: node --env-file=.env.local database/migrate_telecronache_voci.mjs (si può rilanciare)
 */
import pg from 'pg'

const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
await client.query('ALTER TABLE matches ADD COLUMN IF NOT EXISTS youtube_tommasi_voci text')
console.log('Colonna youtube_tommasi_voci presente.')
await client.end()
