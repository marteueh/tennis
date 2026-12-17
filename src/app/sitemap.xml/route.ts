import { rispostaIndice } from '@/lib/sitemap'

/** Indice delle sitemap: rimanda ai file per sezione (vedi lib/sitemap.ts). */
export const dynamic = 'force-dynamic'

export async function GET() {
  return rispostaIndice()
}
