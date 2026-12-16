import { NextResponse, type NextRequest } from 'next/server'
import { disiscrivi } from '@/lib/newsletter/operazioni'

/**
 * Disiscrizione con un clic dal programma di posta (RFC 8058): Gmail e gli
 * altri mandano una POST all'indirizzo dell'intestazione List-Unsubscribe.
 * Chi clicca il link nel testo dell'email passa invece dalla pagina
 * /newsletter/disiscriviti, che chiede conferma.
 */
export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('t') ?? ''
  if (token) await disiscrivi(token)
  return new NextResponse(null, { status: 200 })
}
