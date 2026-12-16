import { NextResponse, type NextRequest } from 'next/server'
import { cicloGiornaliero } from '@/lib/newsletter/operazioni'

/**
 * Lavoro giornaliero della newsletter: bozza del mese successivo (dal giorno
 * 20), email di approvazione, lotto d'invio dei numeri approvati.
 * Chiamato dal crontab del server con l'intestazione
 *   Authorization: Bearer <CRON_SECRET>
 */
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const segreto = process.env.CRON_SECRET
  if (!segreto || req.headers.get('authorization') !== `Bearer ${segreto}`) {
    return NextResponse.json({ errore: 'non autorizzato' }, { status: 401 })
  }
  try {
    return NextResponse.json(await cicloGiornaliero())
  } catch (e) {
    console.error('[newsletter] ciclo giornaliero:', e)
    return NextResponse.json({ errore: (e as Error).message }, { status: 500 })
  }
}
