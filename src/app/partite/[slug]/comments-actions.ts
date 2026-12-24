'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import crypto from 'crypto'
import DOMPurify from 'isomorphic-dompurify'
import { auth, signIn } from '@/auth'
import {
  commentiRecentiDaIp,
  utentePerEmail,
  createComment,
  getRecentUserCommentTimestamp,
  getUserApprovedCommentsCount,
  getUserById,
  getMatchBySlug,
} from '@/lib/supabase'

import { TRUSTED_THRESHOLD } from '@/lib/commenti'
import { avvisaCommentoDaModerare } from '@/lib/avviso-commenti'
const RATE_LIMIT_SECONDS = 60    // tempo minimo tra commenti dello stesso utente
const MAX_LENGTH = 2000          // caratteri massimi per commento
const MIN_LENGTH = 3

function sanitizeBody(raw: string): string {
  // Strip ogni HTML — i commenti sono testo plain.
  // DOMPurify rimuove tag/attributi pericolosi anche dal testo decodificato.
  const cleaned = DOMPurify.sanitize(raw, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] }).trim()
  return cleaned
}

async function getClientIpHash(): Promise<string | null> {
  try {
    const h = await headers()
    const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim()
            ?? h.get('x-real-ip')
            ?? null
    if (!ip) return null
    // Hash con un salt fisso per non memorizzare l'IP in chiaro
    const salt = process.env.AUTH_SECRET ?? 'ace-chronicle-comments'
    return crypto.createHash('sha256').update(`${ip}:${salt}`).digest('hex').slice(0, 32)
  } catch {
    return null
  }
}

export interface PostCommentResult {
  success: boolean
  status?: 'pending' | 'approved'
  error?: string
}

export async function postComment(matchSlug: string, formData: FormData): Promise<PostCommentResult> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Devi accedere per commentare.' }
  }
  const userId = parseInt(session.user.id, 10)
  if (isNaN(userId)) return { success: false, error: 'Sessione non valida.' }

  // Verifica utente non bannato
  const user = await getUserById(userId)
  if (!user) return { success: false, error: 'Utente non trovato.' }
  if (user.role === 'banned') return { success: false, error: 'Il tuo account non può commentare.' }

  // Sanitizza testo
  const rawBody = (formData.get('body') as string ?? '')
  const body = sanitizeBody(rawBody)
  if (body.length < MIN_LENGTH) return { success: false, error: `Il commento è troppo corto (min ${MIN_LENGTH} caratteri).` }
  if (body.length > MAX_LENGTH) return { success: false, error: `Il commento è troppo lungo (max ${MAX_LENGTH} caratteri).` }

  // Rate limit: 1 commento ogni 60s per utente
  const last = await getRecentUserCommentTimestamp(userId)
  if (last) {
    const diffMs = Date.now() - new Date(last).getTime()
    if (diffMs < RATE_LIMIT_SECONDS * 1000) {
      const wait = Math.ceil((RATE_LIMIT_SECONDS * 1000 - diffMs) / 1000)
      return { success: false, error: `Aspetta ${wait}s prima di commentare di nuovo.` }
    }
  }

  // Trova la partita
  const match = await getMatchBySlug(matchSlug)
  if (!match) return { success: false, error: 'Partita non trovata.' }

  // Decidi stato: trusted/admin → approvato direttamente; altrimenti pending
  const approvedCount = await getUserApprovedCommentsCount(userId)
  const autoApprove = user.role === 'admin' || user.role === 'trusted' || approvedCount >= TRUSTED_THRESHOLD
  const status: 'pending' | 'approved' = autoApprove ? 'approved' : 'pending'

  const ipHash = await getClientIpHash()

  const id = await createComment({
    match_id: match.id,
    user_id: userId,
    body,
    status,
    ip_hash: ipHash,
  })
  if (status === 'pending') await avvisaCommentoDaModerare(id)

  revalidatePath(`/partite/${matchSlug}`)
  return { success: true, status }
}

// ── «Scrivi prima, conferma dopo» ───────────────────────────────────────
//
// Chi non ha fatto l'accesso scrive il commento, lascia nome ed email e lo
// invia. Il commento si salva come 'unconfirmed' (invisibile anche in
// moderazione) e parte un'email di accesso di Auth.js che riporta a
// /commenti/conferma: aprendo il link la persona entra nel sito e il commento
// passa in moderazione (o esce subito, se l'autore è già fidato).
// Nessun commento confermato senza che il titolare dell'email apra il link.

const LIMITE_OSPITE_IP = 3       // commenti da confermare per impronta IP…
const FINESTRA_OSPITE_MIN = 30   // …in questa finestra di minuti
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export interface CommentoOspiteResult {
  success: boolean
  email?: string
  error?: string
}

export async function postCommentOspite(matchSlug: string, formData: FormData): Promise<CommentoOspiteResult> {
  // campo trappola: invisibile alle persone, i programmi automatici lo riempiono
  if ((formData.get('sito') as string ?? '').trim() !== '') return { success: true }

  const email = (formData.get('email') as string ?? '').trim().toLowerCase()
  if (!EMAIL_RE.test(email) || email.length > 200) return { success: false, error: 'Controlla l\'indirizzo email.' }
  if (formData.get('consenso') !== 'on') {
    return { success: false, error: 'Per inviare il commento serve il consenso al trattamento dell\'email.' }
  }

  const nome = sanitizeBody(formData.get('nome') as string ?? '').replace(/\s+/g, ' ').slice(0, 40) || null
  const body = sanitizeBody(formData.get('body') as string ?? '')
  if (body.length < MIN_LENGTH) return { success: false, error: `Il commento è troppo corto (min ${MIN_LENGTH} caratteri).` }
  if (body.length > MAX_LENGTH) return { success: false, error: `Il commento è troppo lungo (max ${MAX_LENGTH} caratteri).` }

  const ipHash = await getClientIpHash()
  if (ipHash && (await commentiRecentiDaIp(ipHash, FINESTRA_OSPITE_MIN)) >= LIMITE_OSPITE_IP) {
    return { success: false, error: 'Hai inviato diversi commenti da poco: riprova fra mezz\'ora.' }
  }

  const match = await getMatchBySlug(matchSlug)
  if (!match) return { success: false, error: 'Partita non trovata.' }

  const user = await utentePerEmail(email, nome)
  if (user.role === 'banned') return { success: false, error: 'Questo indirizzo non può commentare.' }

  const id = await createComment({ match_id: match.id, user_id: user.id, body, status: 'unconfirmed', ip_hash: ipHash })

  // Email di accesso: lib/email-accesso.ts riconosce la destinazione
  // /commenti/conferma e manda il testo «conferma il tuo commento».
  try {
    const url = await signIn('nodemailer', { email, redirectTo: `/commenti/conferma?c=${id}`, redirect: false })
    if (typeof url === 'string' && url.includes('error=')) throw new Error(url)
  } catch (e) {
    console.error('[commenti] invio conferma non riuscito:', (e as Error).message?.slice(0, 120))
    return {
      success: false,
      error: 'Non siamo riusciti a mandarti l\'email di conferma (forse troppe richieste in poco tempo). Riprova fra un\'ora.',
    }
  }
  return { success: true, email }
}
