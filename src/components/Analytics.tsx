'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { trackPageView, trackSearch } from '@/lib/analytics'

/**
 * Osservatore delle rotte.
 *
 * Con l'App Router la navigazione non ricarica la pagina: senza questo
 * componente GA4 conterebbe una sola visualizzazione per sessione, quella
 * iniziale. Va montato dentro <Suspense> perché useSearchParams sospende.
 */
export function Analytics() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const primoRender = useRef(true)

  useEffect(() => {
    const qs = searchParams.toString()
    const path = qs ? `${pathname}?${qs}` : pathname

    if (primoRender.current) {
      // il page_view iniziale lo manda GTM al caricamento del container:
      // rimandarlo qui lo conterebbe due volte
      primoRender.current = false
    } else {
      trackPageView(path)
    }

    // la ricerca giocatori è una GET: la query vive nell'URL, non in un submit JS
    const q = searchParams.get('q')
    if (pathname === '/giocatori' && q) trackSearch(q)
  }, [pathname, searchParams])

  return null
}
