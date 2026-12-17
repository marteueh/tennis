import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { numeroDelMese } from '@/lib/newsletter/operazioni'
import { renderHtml } from '@/lib/newsletter/render'

/** Versione web dei numeri già usciti: solo quelli con stato «inviato». */
export const dynamic = 'force-dynamic'

async function numeroUscito(mese: string) {
  if (!/^\d{4}-\d{2}$/.test(mese)) return null
  const n = await numeroDelMese(mese).catch(() => null)
  return n?.status === 'sent' ? n : null
}

export async function generateMetadata({ params }: { params: Promise<{ mese: string }> }): Promise<Metadata> {
  const { mese } = await params
  const n = await numeroUscito(mese)
  return n ? { title: n.subject, alternates: { canonical: `/newsletter/numero/${mese}` }, description: `La newsletter di Stopvolley di ${n.content.meseNome} ${n.content.anno}.` } : {}
}

export default async function NumeroNewsletter({ params }: { params: Promise<{ mese: string }> }) {
  const { mese } = await params
  const n = await numeroUscito(mese)
  if (!n) notFound()
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <p style={{ fontFamily: 'var(--font-sans)', fontSize: 13, marginBottom: 14 }}>
        <Link href="/newsletter" style={{ color: 'var(--accent)' }}>← Tutti i numeri e iscrizione</Link>
      </p>
      <iframe
        title={n.subject}
        srcDoc={renderHtml(n)}
        sandbox="allow-popups allow-top-navigation-by-user-activation"
        style={{ width: '100%', height: 2300, border: 0 }}
      />
    </div>
  )
}
