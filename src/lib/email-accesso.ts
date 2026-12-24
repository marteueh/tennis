/**
 * Email con il link di accesso (login senza password), spedita con Brevo
 * come la newsletter: niente SMTP da configurare.
 *
 * Limiti contro l'abuso (in memoria, per processo): chi chiede link a raffica,
 * anche per indirizzi altrui, consumerebbe le 300 email al giorno di Brevo e
 * rovinerebbe la reputazione del dominio.
 */
import { inviaEmail } from '@/lib/brevo'

const LIMITE_IP_ORA = 5
const LIMITE_EMAIL_ORA = 3
const ORA = 3600_000

const perIp = new Map<string, number[]>()
const perEmail = new Map<string, number[]>()

function superato(mappa: Map<string, number[]>, chiave: string, limite: number) {
  const ora = Date.now()
  const recenti = (mappa.get(chiave) ?? []).filter((t) => ora - t < ORA)
  if (recenti.length >= limite) {
    mappa.set(chiave, recenti)
    return true
  }
  recenti.push(ora)
  mappa.set(chiave, recenti)
  return false
}

export class TroppeRichieste extends Error {}

export async function inviaLinkAccesso({ email, url, request }: { email: string; url: string; request?: Request }) {
  const ip = request?.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'sconosciuto'
  if (superato(perIp, ip, LIMITE_IP_ORA) || superato(perEmail, email.toLowerCase(), LIMITE_EMAIL_ORA)) {
    throw new TroppeRichieste(`troppe richieste di accesso (ip ${ip.slice(0, 7)}…)`)
  }

  // Commento scritto prima dell'accesso: stessa email di accesso, testo diverso
  let destinazione = ''
  try { destinazione = new URL(url).searchParams.get('callbackUrl') ?? '' } catch { /* url non valido */ }
  if (destinazione.includes('/commenti/conferma')) {
    await inviaEmail({
      to: email,
      subject: 'Conferma il tuo commento su Stopvolley',
      tags: ['commento-conferma'],
      text: [
        'Hai scritto un commento su Stopvolley. Per pubblicarlo apri questo link (vale 24 ore):',
        '',
        url,
        '',
        'Il link ti fa anche entrare nel sito: la prossima volta potrai commentare senza confermare di nuovo.',
        'Se il commento non l\'hai scritto tu, ignora questa email: senza conferma non viene pubblicato e fra 7 giorni lo cancelliamo.',
      ].join('\n'),
      html: `<!DOCTYPE html><html lang="it"><body style="margin:0;padding:32px 16px;background:#F3EEE3;font:16px/1.6 Georgia,serif;color:#1C1A17">
      <div style="max-width:520px;margin:0 auto;background:#fff;padding:32px;border-top:3px solid #B54A2C">
      <p style="margin:0 0 20px;font:700 18px/1 Arial,sans-serif;letter-spacing:.18em;color:#B54A2C">STOPVOLLEY</p>
      <p>Grazie del commento. Manca un passo: conferma che l'indirizzo è tuo e il commento passa alla redazione per la pubblicazione.</p>
      <p style="margin:28px 0"><a href="${url}" style="background:#B54A2C;color:#fff;padding:12px 22px;text-decoration:none;font:600 14px Arial,sans-serif;letter-spacing:.06em">CONFERMA IL COMMENTO</a></p>
      <p style="font-size:14px;color:#7C7568">Il link vale 24 ore e ti fa anche entrare nel sito: la prossima volta potrai commentare senza confermare di nuovo. Se il commento non l'hai scritto tu, ignora questa email: senza conferma non viene pubblicato e fra 7 giorni lo cancelliamo.</p>
      </div></body></html>`,
    })
    return
  }

  await inviaEmail({
    to: email,
    subject: 'Il tuo link per accedere a Stopvolley',
    tags: ['accesso'],
    text: [
      'Per accedere a Stopvolley apri questo link (vale 24 ore e si usa una volta sola):',
      '',
      url,
      '',
      'Se non hai chiesto tu di accedere, ignora questa email: senza il link nessuno entra con il tuo indirizzo.',
    ].join('\n'),
    html: `<!DOCTYPE html><html lang="it"><body style="margin:0;padding:32px 16px;background:#F3EEE3;font:16px/1.6 Georgia,serif;color:#1C1A17">
      <div style="max-width:520px;margin:0 auto;background:#fff;padding:32px;border-top:3px solid #B54A2C">
      <p style="margin:0 0 20px;font:700 18px/1 Arial,sans-serif;letter-spacing:.18em;color:#B54A2C">STOPVOLLEY</p>
      <p>Per accedere a Stopvolley e commentare le partite, usa il pulsante qui sotto.</p>
      <p style="margin:28px 0"><a href="${url}" style="background:#B54A2C;color:#fff;padding:12px 22px;text-decoration:none;font:600 14px Arial,sans-serif;letter-spacing:.06em">ACCEDI A STOPVOLLEY</a></p>
      <p style="font-size:14px;color:#7C7568">Il link vale 24 ore e si usa una volta sola. Se non hai chiesto tu di accedere, ignora questa email: senza il link nessuno entra con il tuo indirizzo.</p>
      </div></body></html>`,
  })
}
