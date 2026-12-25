import { redirect } from 'next/navigation'
import { auth } from '@/auth'

/**
 * Controlli d'accesso dell'area admin. Le pagine sotto /admin passano dal
 * layout (proteggiPaginaAdmin); ogni azione che scrive nel database chiama
 * richiediAdmin(), perché le azioni del server si possono invocare anche senza
 * passare dalla pagina.
 */
async function sessioneAdmin() {
  const session = await auth()
  return session?.user?.id && session.user.role === 'admin' ? session : null
}

export async function richiediAdmin(): Promise<void> {
  if (!(await sessioneAdmin())) throw new Error('Accesso non autorizzato.')
}

export async function proteggiPaginaAdmin(percorso = '/admin'): Promise<void> {
  if (!(await sessioneAdmin())) redirect(`/auth/signin?callbackUrl=${encodeURIComponent(percorso)}`)
}
