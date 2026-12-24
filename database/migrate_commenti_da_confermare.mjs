/**
 * migrate_commenti_da_confermare.mjs
 *
 * «Scrivi prima, conferma dopo»: chi non ha fatto l'accesso può scrivere un
 * commento lasciando la sua email; il commento resta in stato 'unconfirmed'
 * finché non apre il link che gli mandiamo. Qui si aggiunge quello stato al
 * vincolo della colonna comments.status.
 *
 * Uso: DATABASE_URL=… node database/migrate_commenti_da_confermare.mjs
 * Si può rilanciare: il vincolo viene ricreato sempre uguale.
 */
import pg from 'pg'

if (!process.env.DATABASE_URL) {
  console.error('Manca DATABASE_URL')
  process.exit(1)
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
await client.connect()
await client.query('BEGIN')
await client.query('ALTER TABLE comments DROP CONSTRAINT IF EXISTS comments_status_check')
await client.query(`ALTER TABLE comments ADD CONSTRAINT comments_status_check
  CHECK (status IN ('unconfirmed', 'pending', 'approved', 'rejected', 'flagged'))`)
await client.query('COMMIT')
const { rows } = await client.query(`SELECT status, count(*)::int AS n FROM comments GROUP BY status`)
console.log('Vincolo aggiornato. Commenti per stato:', rows.length ? rows : 'nessuno')
await client.end()
