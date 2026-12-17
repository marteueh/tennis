import { SEZIONI, rispostaSezione, type Sezione } from '@/lib/sitemap'

/** Una sitemap per sezione: /sitemaps/partite.xml, /sitemaps/giocatori.xml… */
export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  const sezione = file.replace(/\.xml$/, '') as Sezione
  if (!file.endsWith('.xml') || !SEZIONI.includes(sezione)) {
    return new Response('Not found', { status: 404 })
  }
  return rispostaSezione(sezione)
}
