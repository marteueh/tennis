/**
 * Invio di una singola email con l'API di Brevo (v3, /smtp/email).
 *
 * Variabili d'ambiente (solo lato server):
 *   BREVO_API_KEY          chiave API v3 dell'account Brevo
 *   NEWSLETTER_FROM_EMAIL  mittente verificato su Brevo (es. redazione@stopvolley.it)
 *   NEWSLETTER_FROM_NAME   nome del mittente (predefinito: Stopvolley)
 *
 * Brevo riceve solo destinatario e contenuto del messaggio: la lista degli
 * iscritti resta nel nostro database.
 */

export interface EmailBrevo {
  to: string
  subject: string
  html: string
  text: string
  headers?: Record<string, string>
  tags?: string[]
}

export class BrevoNonConfigurato extends Error {}

export function brevoConfigurato() {
  return Boolean(process.env.BREVO_API_KEY && process.env.NEWSLETTER_FROM_EMAIL)
}

export async function inviaEmail(email: EmailBrevo): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY
  const mittente = process.env.NEWSLETTER_FROM_EMAIL
  if (!apiKey || !mittente) {
    throw new BrevoNonConfigurato('BREVO_API_KEY o NEWSLETTER_FROM_EMAIL mancanti')
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { email: mittente, name: process.env.NEWSLETTER_FROM_NAME || 'Stopvolley' },
      to: [{ email: email.to }],
      subject: email.subject,
      htmlContent: email.html,
      textContent: email.text,
      headers: email.headers,
      tags: email.tags,
    }),
    signal: AbortSignal.timeout(15000),
  })

  if (!res.ok) {
    // il corpo della risposta di Brevo spiega il motivo (chiave, mittente, limite)
    const dettaglio = await res.text().catch(() => '')
    throw new Error(`Brevo ${res.status}: ${dettaglio.slice(0, 300)}`)
  }
}
