import Link from 'next/link'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import {
  commentoDaConfermare,
  getUserApprovedCommentsCount,
  getUserById,
  impostaStatoCommento,
} from '@/lib/supabase'
import { TRUSTED_THRESHOLD } from '@/lib/commenti'
import { avvisaCommentoDaModerare } from '@/lib/avviso-commenti'

export const metadata = { title: 'Conferma del commento', robots: { index: false } }
export const dynamic = 'force-dynamic'

/**
 * Arrivo dal link dell'email «Conferma il tuo commento»: Auth.js ha appena
 * fatto entrare la persona, quindi il commento si conferma solo se la sessione
 * appartiene a chi l'ha scritto. Poi si torna alla partita.
 */
export default async function ConfermaCommento({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams
  const id = Number.parseInt(c ?? '', 10)
  const commento = Number.isFinite(id) ? await commentoDaConfermare(id) : null
  const session = await auth()
  const userId = Number.parseInt(session?.user?.id ?? '', 10)

  if (commento && userId === commento.user_id) {
    if (commento.status === 'unconfirmed') {
      const user = await getUserById(userId)
      const fidato =
        user?.role === 'admin' || user?.role === 'trusted' ||
        (await getUserApprovedCommentsCount(userId)) >= TRUSTED_THRESHOLD
      await impostaStatoCommento(id, fidato ? 'approved' : 'pending')
      if (!fidato) await avvisaCommentoDaModerare(id)
      redirect(`/partite/${commento.match_slug}?commento=${fidato ? 'pubblicato' : 'confermato'}#commenti`)
    }
    redirect(`/partite/${commento.match_slug}#commenti`)
  }

  return (
    <div style={{ maxWidth: 480, margin: '60px auto', padding: '0 24px', fontFamily: 'var(--font-sans)' }}>
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 28, color: 'var(--ink)', marginBottom: 16 }}>
        Commento non trovato
      </h1>
      <p style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--muted)' }}>
        Il link potrebbe essere scaduto (vale 24 ore) o il commento essere già stato cancellato: i commenti
        non confermati restano 7 giorni. Se vuoi, torna alla partita e scrivilo di nuovo.
      </p>
      <p style={{ marginTop: 24, fontSize: 13 }}>
        <Link href="/" style={{ color: 'var(--accent)', textDecoration: 'none' }}>← Torna a Stopvolley</Link>
      </p>
    </div>
  )
}
