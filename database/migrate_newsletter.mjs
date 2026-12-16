/**
 * Tabelle della newsletter mensile.
 *
 * La lista degli iscritti vive qui, sul nostro database: Brevo riceve
 * l'indirizzo solo al momento dell'invio di ogni singola email. Così la lista
 * non dipende dal fornitore e si può cambiare servizio senza perderla.
 *
 *   newsletter_subscribers  iscritti, con stato e prova del consenso
 *   newsletter_issues       un numero per mese: contenuti generati, testi
 *                           scritti a mano, stato di approvazione e invio
 *   newsletter_deliveries   a chi è già partito ogni numero (l'invio si
 *                           spezza su più giorni per il limite di Brevo)
 *
 * Idempotente: si può rilanciare.
 *
 * USO
 *   set -a && . ./.env.local && set +a
 *   node database/migrate_newsletter.mjs
 */
import postgres from 'postgres'

const db = postgres(process.env.DATABASE_URL, { max: 1 })

await db`
  CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id               SERIAL PRIMARY KEY,
    email            TEXT NOT NULL UNIQUE,
    status           TEXT NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending', 'confirmed', 'unsubscribed')),
    -- segreto personale: link di conferma e di disiscrizione
    token            TEXT NOT NULL UNIQUE,
    source           TEXT,
    -- prova del consenso: quando e con quale testo della casella
    consent_at       TIMESTAMPTZ NOT NULL,
    consent_text     TEXT NOT NULL,
    confirm_sent_at  TIMESTAMPTZ,
    confirmed_at     TIMESTAMPTZ,
    unsubscribed_at  TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`

await db`
  CREATE TABLE IF NOT EXISTS newsletter_issues (
    id              SERIAL PRIMARY KEY,
    month           TEXT NOT NULL UNIQUE CHECK (month ~ '^[0-9]{4}-[0-9]{2}$'),
    subject         TEXT NOT NULL,
    content         JSONB NOT NULL,
    editorial       TEXT,
    match_story     TEXT,
    status          TEXT NOT NULL DEFAULT 'draft'
                      CHECK (status IN ('draft', 'approved', 'sent')),
    send_on         DATE NOT NULL,
    approve_token   TEXT NOT NULL UNIQUE,
    approval_sent_at TIMESTAMPTZ,
    approved_at     TIMESTAMPTZ,
    sent_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`

await db`
  CREATE TABLE IF NOT EXISTS newsletter_deliveries (
    issue_id       INTEGER NOT NULL REFERENCES newsletter_issues(id) ON DELETE CASCADE,
    subscriber_id  INTEGER NOT NULL REFERENCES newsletter_subscribers(id) ON DELETE CASCADE,
    sent_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    outcome        TEXT NOT NULL,
    PRIMARY KEY (issue_id, subscriber_id)
  )`

await db`CREATE INDEX IF NOT EXISTS idx_nl_subscribers_status ON newsletter_subscribers(status)`

const [n] = await db`SELECT
  (SELECT COUNT(*) FROM newsletter_subscribers)::int AS iscritti,
  (SELECT COUNT(*) FROM newsletter_issues)::int AS numeri`
console.log(`Tabelle newsletter pronte. Iscritti: ${n.iscritti}, numeri: ${n.numeri}`)
await db.end()
