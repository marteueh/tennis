/**
 * Email alla redazione (NEWSLETTER_ADMIN_EMAIL) quando un commento entra in
 * moderazione, così non resta invisibile per giorni. Non blocca mai chi
 * commenta: se l'invio fallisce si scrive solo nel log.
 */
import { inviaEmail } from '@/lib/brevo'
import { getDb } from '@/lib/supabase'
import { SITE_URL } from '@/lib/site'

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export async function avvisaCommentoDaModerare(commentoId: number): Promise<void> {
  const destinatario = process.env.NEWSLETTER_ADMIN_EMAIL
  if (!destinatario) return
  try {
    const db = getDb()
    const [c] = await db<{ body: string; autore: string | null; slug: string; partita: string; in_coda: number }[]>`
      SELECT c.body, u.name AS autore, m.slug,
             w.last_name || ' – ' || l.last_name || ', ' || t.name || ' ' || m.year AS partita,
             (SELECT count(*)::int FROM comments WHERE status = 'pending') AS in_coda
      FROM comments c
      JOIN users u ON u.id = c.user_id
      JOIN matches m ON m.id = c.match_id
      JOIN players w ON w.id = m.winner_id
      JOIN players l ON l.id = m.loser_id
      JOIN tournaments t ON t.id = m.tournament_id
      WHERE c.id = ${commentoId}`
    if (!c) return
    const autore = c.autore || 'Utente'
    const moderazione = `${SITE_URL}/admin/comments`
    const partitaUrl = `${SITE_URL}/partite/${c.slug}#commenti`
    const estratto = c.body.length > 600 ? `${c.body.slice(0, 600)}…` : c.body
    const coda = c.in_coda > 1 ? ` (${c.in_coda} in attesa)` : ''

    await inviaEmail({
      to: destinatario,
      subject: `Nuovo commento da approvare${coda}: ${c.partita}`,
      tags: ['commento-moderazione'],
      text: [
        `${autore} ha commentato ${c.partita}:`,
        '',
        estratto,
        '',
        `Approva o rifiuta: ${moderazione}`,
        `Partita: ${partitaUrl}`,
      ].join('\n'),
      html: `<!DOCTYPE html><html lang="it"><body style="margin:0;padding:32px 16px;background:#F3EEE3;font:16px/1.6 Georgia,serif;color:#1C1A17">
      <div style="max-width:560px;margin:0 auto;background:#fff;padding:32px;border-top:3px solid #B54A2C">
      <p style="margin:0 0 20px;font:700 14px/1 Arial,sans-serif;letter-spacing:.18em;color:#B54A2C">STOPVOLLEY · MODERAZIONE</p>
      <p style="margin:0 0 12px"><strong>${esc(autore)}</strong> ha commentato <a href="${partitaUrl}" style="color:#B54A2C">${esc(c.partita)}</a>${esc(coda)}:</p>
      <blockquote style="margin:0 0 24px;padding:12px 16px;background:#F7F3EA;border-left:3px solid #B54A2C;white-space:pre-wrap;font-size:15px">${esc(estratto)}</blockquote>
      <p style="margin:0"><a href="${moderazione}" style="background:#B54A2C;color:#fff;padding:12px 22px;text-decoration:none;font:600 14px Arial,sans-serif;letter-spacing:.06em">APPROVA O RIFIUTA</a></p>
      </div></body></html>`,
    })
  } catch (e) {
    console.error('[commenti] avviso alla redazione non inviato:', (e as Error).message?.slice(0, 120))
  }
}
