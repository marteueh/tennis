'use client'

import { useEffect, useRef } from 'react'
import { trackMatchView, trackPlayerView } from '@/lib/analytics'

/**
 * Tracker di visualizzazione da montare nelle pagine server.
 *
 * Le schede partita e giocatore sono server component: non possono spingere
 * eventi nel dataLayer. Questi componenti client, invisibili, lo fanno per loro
 * arricchendo l'evento con i metadati del contenuto (torneo, anno, slug), che
 * il solo page_view non porterebbe.
 */

export function TrackMatchView({
  slug,
  title,
  tournament,
  year,
}: {
  slug: string
  title: string
  tournament: string
  year: number
}) {
  const inviato = useRef(false)
  useEffect(() => {
    if (inviato.current) return // React 18 in dev monta due volte
    inviato.current = true
    trackMatchView(slug, title, tournament, year)
  }, [slug, title, tournament, year])
  return null
}

export function TrackPlayerView({ name, slug }: { name: string; slug: string }) {
  const inviato = useRef(false)
  useEffect(() => {
    if (inviato.current) return
    inviato.current = true
    trackPlayerView(name, slug)
  }, [name, slug])
  return null
}
