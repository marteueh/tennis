/**
 * Livello dati (dataLayer) per Google Tag Manager.
 *
 * Nessun evento parte se GTM non è configurato: il container viene caricato
 * solo quando NEXT_PUBLIC_GTM_ID contiene un ID valido (vedi app/layout.tsx),
 * e GA4 scrive cookie solo dopo il consenso (vedi lib/consent.ts).
 */

declare global {
  interface Window {
    dataLayer: Record<string, unknown>[]
    /** definita dallo script inline di consenso in app/layout.tsx */
    gtag?: (...args: unknown[]) => void
  }
}

export function pushEvent(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === 'undefined') return
  window.dataLayer = window.dataLayer || []
  window.dataLayer.push({ event, ...params })
}

/**
 * Page view delle navigazioni client-side.
 *
 * Il primo caricamento lo traccia GTM da solo (trigger "All Pages"); con
 * l'App Router i cambi di rotta successivi non ricaricano la pagina e
 * resterebbero invisibili, per questo li spingiamo a mano.
 */
export const trackPageView = (path: string) =>
  pushEvent('page_view_spa', {
    pagePath: path,
    pageTitle: typeof document !== 'undefined' ? document.title : '',
    pageLocation: typeof location !== 'undefined' ? location.href : '',
  })

export const trackNewsletterSignup = (source: string) =>
  pushEvent('newsletter_signup', { newsletterSource: source })

export const trackVideoPlay = (
  videoId: string,
  matchTitle: string,
  tournament: string,
  year: number
) =>
  pushEvent('video_play', {
    videoId,
    matchTitle,
    tournamentName: tournament,
    matchYear: year,
  })

export const trackClericiClick = (matchSlug: string, matchTitle: string) =>
  pushEvent('clerici_link_click', { matchSlug, matchTitle })

export const trackSearch = (query: string, resultsCount?: number) =>
  pushEvent('search_performed', { searchQuery: query, resultsCount })

export const trackMatchView = (
  matchSlug: string,
  matchTitle: string,
  tournament: string,
  year: number
) =>
  pushEvent('match_view', {
    matchSlug,
    matchTitle,
    tournamentName: tournament,
    matchYear: year,
  })

export const trackPlayerView = (playerName: string, playerSlug: string) =>
  pushEvent('player_view', { playerName, playerSlug })
