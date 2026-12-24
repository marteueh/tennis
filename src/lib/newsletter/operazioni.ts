/**
 * Operazioni della newsletter: iscrizione con doppia conferma, bozza mensile,
 * email di approvazione, invio a lotti.
 *
 * Il ciclo di ogni mese, guidato da un cron giornaliero (/api/cron/newsletter):
 *   1. dal giorno 20 si crea la bozza del mese successivo e si manda
 *      l'anteprima all'indirizzo NEWSLETTER_ADMIN_EMAIL, con il link alla
 *      pagina di approvazione (editoriale, racconto della partita, approva);
 *   2. una volta approvato, dal giorno di uscita (primo martedì del mese)
 *      il numero parte a lotti di NEWSLETTER_DAILY_LIMIT email al giorno:
 *      il piano gratuito di Brevo consente 300 email al giorno in tutto,
 *      conferme di iscrizione comprese.
 */
import { randomBytes } from 'node:crypto'
import { getDb, pulisciCommentiNonConfermati } from '@/lib/supabase'
import { PUBLIC_URL } from '@/lib/site'
import { inviaEmail, brevoConfigurato, BrevoNonConfigurato } from '@/lib/brevo'
import { generaContenuto, oggettoNumero, MESI, type Contenuto } from './contenuti'
import { renderHtml, renderText, type Numero } from './render'

export const TESTO_CONSENSO =
  'Acconsento a ricevere la newsletter mensile di Stopvolley. Posso disiscrivermi in ogni momento.'

const LIMITE_GIORNALIERO = () => Math.max(1, parseInt(process.env.NEWSLETTER_DAILY_LIMIT ?? '250', 10) || 250)

export const nuovoToken = () => randomBytes(24).toString('base64url')

export interface NumeroDb extends Numero {
  id: number
  status: 'draft' | 'approved' | 'sent'
  send_on: string
  approve_token: string
  approval_sent_at: Date | null
  approved_at: Date | null
  sent_at: Date | null
}

/** Primo martedì del mese, in formato AAAA-MM-GG. */
export function primoMartedi(mese: string) {
  const [a, m] = mese.split('-').map((n) => parseInt(n, 10))
  const d = new Date(Date.UTC(a, m - 1, 1))
  while (d.getUTCDay() !== 2) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

const meseSuccessivo = (oggi: Date) => {
  const d = new Date(Date.UTC(oggi.getUTCFullYear(), oggi.getUTCMonth() + 1, 1))
  return d.toISOString().slice(0, 7)
}

export const linkDisiscrizione = (token: string) => `${PUBLIC_URL}/newsletter/disiscriviti?t=${token}`

// ── Iscrizione ─────────────────────────────────────────────────────────

/**
 * Registra una richiesta d'iscrizione e manda l'email di conferma.
 * Risponde sempre allo stesso modo: chi prova un indirizzo non scopre se è
 * già iscritto.
 */
export async function richiediIscrizione(emailGrezza: string, fonte: string) {
  const email = emailGrezza.trim().toLowerCase()
  // senza servizio d'invio non si registra nulla: l'indirizzo resterebbe in sospeso
  if (!brevoConfigurato()) throw new BrevoNonConfigurato('Brevo non configurato')
  const db = getDb()
  const [esistente] = await db`SELECT * FROM newsletter_subscribers WHERE email = ${email}`

  if (esistente?.status === 'confirmed') return
  // conferma già spedita da meno di 10 minuti: non si manda di nuovo
  if (esistente?.status === 'pending' && esistente.confirm_sent_at &&
      Date.now() - new Date(esistente.confirm_sent_at).getTime() < 10 * 60 * 1000) return

  const token = nuovoToken()
  const [iscritto] = await db`
    INSERT INTO newsletter_subscribers (email, status, token, source, consent_at, consent_text)
    VALUES (${email}, 'pending', ${token}, ${fonte}, NOW(), ${TESTO_CONSENSO})
    ON CONFLICT (email) DO UPDATE
      SET status = 'pending', token = EXCLUDED.token, source = EXCLUDED.source,
          consent_at = NOW(), consent_text = EXCLUDED.consent_text, unsubscribed_at = NULL
    RETURNING id, token`

  const link = `${PUBLIC_URL}/newsletter/conferma?t=${iscritto.token}`
  await inviaEmail({
    to: email,
    subject: 'Conferma l’iscrizione alla newsletter di Stopvolley',
    tags: ['conferma-iscrizione'],
    text: [
      'Hai chiesto di ricevere la newsletter mensile di Stopvolley, l’archivio del tennis 1980–2002.',
      '', `Per confermare apri questo link: ${link}`, '',
      'Se la richiesta non è partita da te, ignora questa email: senza conferma l’indirizzo non riceverà nulla e verrà cancellato.',
    ].join('\n'),
    html: `<!DOCTYPE html><html lang="it"><body style="margin:0;padding:32px 16px;background:#F3EEE3;font:16px/1.6 Georgia,serif;color:#1C1A17">
      <div style="max-width:520px;margin:0 auto;background:#fff;padding:32px;border-top:3px solid #B54A2C">
      <p style="margin:0 0 20px;font:700 18px/1 Arial,sans-serif;letter-spacing:.18em;color:#B54A2C">STOPVOLLEY</p>
      <p>Hai chiesto di ricevere la newsletter mensile di Stopvolley, l’archivio del tennis 1980–2002.</p>
      <p style="margin:28px 0"><a href="${link}" style="background:#B54A2C;color:#fff;padding:12px 22px;text-decoration:none;font:600 14px Arial,sans-serif;letter-spacing:.06em">CONFERMA L’ISCRIZIONE</a></p>
      <p style="font-size:14px;color:#7C7568">Se la richiesta non è partita da te, ignora questa email: senza conferma l’indirizzo non riceverà nulla e verrà cancellato.</p>
      </div></body></html>`,
  })
  await db`UPDATE newsletter_subscribers SET confirm_sent_at = NOW() WHERE id = ${iscritto.id}`
}

export async function confermaIscrizione(token: string) {
  const db = getDb()
  const r = await db`
    UPDATE newsletter_subscribers
    SET status = 'confirmed', confirmed_at = COALESCE(confirmed_at, NOW())
    WHERE token = ${token} AND status IN ('pending', 'confirmed')
    RETURNING id`
  return r.count > 0
}

export async function disiscrivi(token: string) {
  const db = getDb()
  const r = await db`
    UPDATE newsletter_subscribers
    SET status = 'unsubscribed', unsubscribed_at = COALESCE(unsubscribed_at, NOW())
    WHERE token = ${token}
    RETURNING id`
  return r.count > 0
}

/** Richieste mai confermate da più di 30 giorni: si cancellano. */
async function pulisciNonConfermati() {
  const db = getDb()
  const r = await db`
    DELETE FROM newsletter_subscribers
    WHERE status = 'pending' AND created_at < NOW() - INTERVAL '30 days'`
  return r.count
}

// ── Numeri ─────────────────────────────────────────────────────────────

export async function numeroDaToken(token: string): Promise<NumeroDb | null> {
  const db = getDb()
  const [n] = await db`SELECT *, send_on::text AS send_on FROM newsletter_issues WHERE approve_token = ${token}`
  return (n as unknown as NumeroDb) ?? null
}

export async function numeroDelMese(mese: string): Promise<NumeroDb | null> {
  const db = getDb()
  const [n] = await db`SELECT *, send_on::text AS send_on FROM newsletter_issues WHERE month = ${mese}`
  return (n as unknown as NumeroDb) ?? null
}

export async function numeriUsciti() {
  const db = getDb()
  return db`SELECT month, subject, sent_at FROM newsletter_issues WHERE status = 'sent' ORDER BY month DESC`
}

export async function creaBozza(mese: string): Promise<NumeroDb> {
  const esistente = await numeroDelMese(mese)
  if (esistente) return esistente
  const contenuto: Contenuto = await generaContenuto(mese)
  const db = getDb()
  const [n] = await db`
    INSERT INTO newsletter_issues (month, subject, content, match_story, send_on, approve_token)
    VALUES (${mese}, ${oggettoNumero(contenuto)}, ${db.json(contenuto as never)},
            ${contenuto.partita?.notaScheda ?? null}, ${primoMartedi(mese)}, ${nuovoToken()})
    ON CONFLICT (month) DO NOTHING
    RETURNING *, send_on::text AS send_on`
  return (n as unknown as NumeroDb) ?? (await numeroDelMese(mese))!
}

/** Rigenera i contenuti automatici di una bozza, tenendo i testi scritti a mano. */
export async function rigeneraBozza(n: NumeroDb) {
  if (n.status !== 'draft') return
  const contenuto = await generaContenuto(n.month)
  const db = getDb()
  await db`
    UPDATE newsletter_issues
    SET content = ${db.json(contenuto as never)}, subject = ${oggettoNumero(contenuto)}
    WHERE id = ${n.id} AND status = 'draft'`
}

export async function inviaApprovazione(n: NumeroDb) {
  const destinatario = process.env.NEWSLETTER_ADMIN_EMAIL
  if (!destinatario) throw new Error('NEWSLETTER_ADMIN_EMAIL non configurata')
  const link = `${PUBLIC_URL}/newsletter/approva?t=${n.approve_token}`
  const [, mm] = n.month.split('-').map((x) => parseInt(x, 10))
  const avviso = `Bozza del numero di ${MESI[mm - 1]}: uscita prevista martedì ${n.send_on.split('-').reverse().join('/')}. ` +
    `<a href="${link}" style="color:#F3C9A8;font-weight:600">Aggiungi l’editoriale e approva</a>. Senza approvazione non parte nulla.`
  await inviaEmail({
    to: destinatario,
    subject: `[Da approvare] ${n.subject}`,
    tags: ['approvazione'],
    html: renderHtml(n, { avviso }),
    text: `Da approvare: ${link}\n\n${renderText(n)}`,
  })
  const db = getDb()
  await db`UPDATE newsletter_issues SET approval_sent_at = NOW() WHERE id = ${n.id}`
}

export async function salvaTesti(n: NumeroDb, editoriale: string, racconto: string) {
  if (n.status !== 'draft') return
  const db = getDb()
  await db`
    UPDATE newsletter_issues
    SET editorial = ${editoriale.trim() || null}, match_story = ${racconto.trim() || null}
    WHERE id = ${n.id} AND status = 'draft'`
}

export async function approva(n: NumeroDb) {
  const db = getDb()
  await db`UPDATE newsletter_issues SET status = 'approved', approved_at = NOW() WHERE id = ${n.id} AND status = 'draft'`
}

/** Riporta in bozza un numero approvato ma non ancora partito per nessuno. */
export async function annullaApprovazione(n: NumeroDb) {
  const db = getDb()
  await db`
    UPDATE newsletter_issues SET status = 'draft', approved_at = NULL
    WHERE id = ${n.id} AND status = 'approved'
      AND NOT EXISTS (SELECT 1 FROM newsletter_deliveries WHERE issue_id = ${n.id})`
}

export async function inviaProva(n: NumeroDb) {
  const destinatario = process.env.NEWSLETTER_ADMIN_EMAIL
  if (!destinatario) throw new Error('NEWSLETTER_ADMIN_EMAIL non configurata')
  await inviaEmail({
    to: destinatario,
    subject: `[Prova] ${n.subject}`,
    tags: ['prova'],
    html: renderHtml(n, { unsubscribeUrl: `${PUBLIC_URL}/newsletter` }),
    text: renderText(n, { unsubscribeUrl: `${PUBLIC_URL}/newsletter` }),
  })
}

/** Invia un lotto dei numeri approvati e arrivati al giorno di uscita. */
async function inviaLotto(oggi: string) {
  const db = getDb()
  const numeri = (await db`
    SELECT *, send_on::text AS send_on FROM newsletter_issues
    WHERE status = 'approved' AND send_on <= ${oggi}
    ORDER BY month`) as unknown as NumeroDb[]
  let inviati = 0
  let errori = 0
  let budget = LIMITE_GIORNALIERO()

  for (const n of numeri) {
    const destinatari = await db`
      SELECT s.id, s.email, s.token FROM newsletter_subscribers s
      WHERE s.status = 'confirmed'
        AND NOT EXISTS (SELECT 1 FROM newsletter_deliveries d WHERE d.issue_id = ${n.id} AND d.subscriber_id = s.id)
      ORDER BY s.id
      LIMIT ${budget}`
    for (const s of destinatari) {
      const disiscrizione = linkDisiscrizione(s.token)
      let esito = 'ok'
      try {
        await inviaEmail({
          to: s.email,
          subject: n.subject,
          tags: ['newsletter', n.month],
          html: renderHtml(n, { unsubscribeUrl: disiscrizione }),
          text: renderText(n, { unsubscribeUrl: disiscrizione }),
          headers: {
            // disiscrizione con un clic dal programma di posta (RFC 8058)
            'List-Unsubscribe': `<${PUBLIC_URL}/api/newsletter/disiscrizione?t=${s.token}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          },
        })
        inviati++
      } catch (e) {
        esito = `errore: ${(e as Error).message}`.slice(0, 300)
        errori++
        // limite giornaliero di Brevo o chiave non valida: inutile insistere oggi
        if (/\b(402|429|401)\b/.test(esito)) {
          return { inviati, errori, interrotto: esito }
        }
      }
      await db`
        INSERT INTO newsletter_deliveries (issue_id, subscriber_id, outcome)
        VALUES (${n.id}, ${s.id}, ${esito}) ON CONFLICT DO NOTHING`
      budget--
    }
    const [{ restanti }] = await db`
      SELECT COUNT(*)::int AS restanti FROM newsletter_subscribers s
      WHERE s.status = 'confirmed'
        AND NOT EXISTS (SELECT 1 FROM newsletter_deliveries d WHERE d.issue_id = ${n.id} AND d.subscriber_id = s.id)`
    if (restanti === 0) {
      await db`UPDATE newsletter_issues SET status = 'sent', sent_at = NOW() WHERE id = ${n.id}`
    }
    if (budget <= 0) break
  }
  return { inviati, errori }
}

/** Il lavoro di ogni giorno, chiamato dal cron. */
export async function cicloGiornaliero(adesso = new Date()) {
  const oggi = adesso.toISOString().slice(0, 10)
  const esito: Record<string, unknown> = { oggi }

  if (adesso.getUTCDate() >= 20) {
    const mese = meseSuccessivo(adesso)
    const n = await creaBozza(mese)
    esito.bozza = mese
    if (n.status === 'draft' && !n.approval_sent_at) {
      await inviaApprovazione(n)
      esito.approvazione = 'inviata'
    }
  }
  esito.lotto = await inviaLotto(oggi)
  esito.nonConfermatiCancellati = await pulisciNonConfermati()
  // i commenti mai confermati (e gli utenti nati solo per loro) non si tengono oltre 7 giorni
  esito.commentiNonConfermati = await pulisciCommentiNonConfermati()
  return esito
}
