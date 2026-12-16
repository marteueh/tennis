import { NextResponse, type NextRequest } from 'next/server'
import { richiediIscrizione } from '@/lib/newsletter/operazioni'
import { BrevoNonConfigurato } from '@/lib/brevo'

/**
 * Iscrizione alla newsletter (prima fase della doppia conferma).
 *
 * Accetta { email, consenso, fonte, sito }: "sito" è un campo nascosto che
 * una persona lascia vuoto e un robot di solito compila. La risposta è la
 * stessa sia per indirizzi nuovi sia già iscritti.
 */

// limite grezzo per indirizzo IP, in memoria: basta contro gli invii a raffica
const tentativi = new Map<string, number[]>()
const MAX_ORA = 5

function troppiTentativi(ip: string) {
  const ora = Date.now()
  const recenti = (tentativi.get(ip) ?? []).filter((t) => ora - t < 3600_000)
  recenti.push(ora)
  tentativi.set(ip, recenti)
  return recenti.length > MAX_ORA
}

const EMAIL_VALIDA = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export async function POST(req: NextRequest) {
  let corpo: { email?: string; consenso?: boolean; fonte?: string; sito?: string }
  try {
    corpo = await req.json()
  } catch {
    return NextResponse.json({ ok: false, errore: 'richiesta non valida' }, { status: 400 })
  }

  const email = (corpo.email ?? '').trim()
  if (!EMAIL_VALIDA.test(email) || email.length > 254) {
    return NextResponse.json({ ok: false, errore: 'Indirizzo email non valido.' }, { status: 400 })
  }
  if (corpo.consenso !== true) {
    return NextResponse.json({ ok: false, errore: 'Serve il consenso per iscriverti.' }, { status: 400 })
  }
  // robot: si risponde "ok" senza fare nulla
  if (corpo.sito) return NextResponse.json({ ok: true })

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'sconosciuto'
  if (troppiTentativi(ip)) {
    return NextResponse.json({ ok: false, errore: 'Troppi tentativi, riprova fra un’ora.' }, { status: 429 })
  }

  try {
    await richiediIscrizione(email, (corpo.fonte ?? 'sito').slice(0, 40))
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[newsletter] iscrizione non riuscita:', (e as Error).message)
    const messaggio = e instanceof BrevoNonConfigurato
      ? 'Le iscrizioni apriranno a breve.'
      : 'Al momento non è possibile iscriversi, riprova più tardi.'
    return NextResponse.json({ ok: false, errore: messaggio }, { status: 503 })
  }
}
