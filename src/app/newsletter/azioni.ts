'use server'

/**
 * Azioni dei link nelle email. L'autorizzazione è il token nel link: un
 * segreto casuale di 32 caratteri, diverso per ogni iscritto e per ogni numero.
 */
import { redirect } from 'next/navigation'
import {
  confermaIscrizione, disiscrivi, numeroDaToken, salvaTesti, approva,
  annullaApprovazione, inviaProva, rigeneraBozza,
} from '@/lib/newsletter/operazioni'

export async function azioneConferma(formData: FormData) {
  const t = String(formData.get('t') ?? '')
  const ok = await confermaIscrizione(t)
  redirect(`/newsletter/conferma?t=${encodeURIComponent(t)}&esito=${ok ? 'ok' : 'ko'}`)
}

export async function azioneDisiscrivi(formData: FormData) {
  const t = String(formData.get('t') ?? '')
  const ok = await disiscrivi(t)
  redirect(`/newsletter/disiscriviti?t=${encodeURIComponent(t)}&esito=${ok ? 'ok' : 'ko'}`)
}

export async function azioneNumero(formData: FormData) {
  const t = String(formData.get('t') ?? '')
  const cosa = String(formData.get('azione') ?? '')
  const n = await numeroDaToken(t)
  if (!n) redirect('/newsletter')
  let msg = ''
  if (n.status === 'draft') {
    await salvaTesti(n, String(formData.get('editoriale') ?? ''), String(formData.get('racconto') ?? ''))
  }
  if (cosa === 'salva') msg = 'salvato'
  if (cosa === 'rigenera') { await rigeneraBozza(n); msg = 'rigenerato' }
  if (cosa === 'prova') {
    const aggiornato = await numeroDaToken(t)
    try { await inviaProva(aggiornato!); msg = 'prova' } catch { msg = 'prova-ko' }
  }
  if (cosa === 'approva') { await approva(n); msg = 'approvato' }
  if (cosa === 'annulla') { await annullaApprovazione(n); msg = 'annullato' }
  redirect(`/newsletter/approva?t=${encodeURIComponent(t)}&msg=${msg}`)
}
