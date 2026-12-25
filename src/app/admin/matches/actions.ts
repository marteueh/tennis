'use server'

import { richiediAdmin } from '@/lib/admin'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { updateMatchEditorial, updateMatchTelecronaca } from '@/lib/supabase'

function strOrNull(v: FormDataEntryValue | null): string | null {
  const s = (v as string ?? '').trim()
  return s.length === 0 ? null : s
}

function extractVideoId(input: string | null): string | null {
  if (!input) return null
  const trimmed = input.trim()
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (url.hostname.includes('youtube.com')) return url.searchParams.get('v')
    if (url.hostname === 'youtu.be') return url.pathname.slice(1).split('?')[0] || null
  } catch { /* not a URL */ }
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed
  return null
}

/**
 * Telecronaca italiana inserita a mano: un link YouTube per riga, nell'ordine
 * delle parti. Se una riga non è un link valido non si salva niente.
 */
export async function saveTelecronaca(formData: FormData) {
  await richiediAdmin()
  const id   = parseInt(formData.get('id') as string, 10)
  const slug = formData.get('slug') as string
  const righe = String(formData.get('video') ?? '').split(/\r?\n/).map((r) => r.trim()).filter(Boolean)
  const parti = righe.map(extractVideoId)
  const errata = righe.find((_, i) => !parti[i])
  if (errata) redirect(`/admin/matches/${slug}?errore=${encodeURIComponent(errata)}#telecronaca`)
  const voci = strOrNull(formData.get('voci'))
  await updateMatchTelecronaca({
    id,
    parti: parti as string[],
    channel: strOrNull(formData.get('canale')),
    // «Tommasi e Clerici» scritto a mano equivale al valore predefinito
    voci: voci && !/^(rino )?tommasi e (gianni )?clerici$/i.test(voci) ? voci : null,
  })
  revalidatePath(`/admin/matches/${slug}`)
  revalidatePath(`/partite/${slug}`)
  revalidatePath('/')
  revalidatePath('/la-voce-narrante')
  redirect(`/admin/matches/${slug}?salvato=telecronaca#telecronaca`)
}

export async function saveMatchEditorial(formData: FormData) {
  await richiediAdmin()
  const id   = parseInt(formData.get('id') as string, 10)
  const slug = formData.get('slug') as string
  const videoInput = strOrNull(formData.get('youtube_url'))
  await updateMatchEditorial({
    id,
    youtube_video_id: extractVideoId(videoInput),
    youtube_channel:  strOrNull(formData.get('youtube_channel')),
    editorial_note_it: strOrNull(formData.get('editorial_note_it')),
    featured: formData.get('featured') === 'on',
  })
  revalidatePath(`/admin/matches/${slug}`)
  revalidatePath(`/partite/${slug}`)
}
