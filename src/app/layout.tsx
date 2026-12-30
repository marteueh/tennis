import type { Metadata } from 'next'
import Script from 'next/script'
import { Suspense } from 'react'
import './globals.css'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { AuthProvider } from '@/components/AuthProvider'
import { Analytics } from '@/components/Analytics'
import { CookieBanner } from '@/components/CookieBanner'
import { SITE_URL, indicizzabile } from '@/lib/site'
import { ANTEPRIMA_SITO } from '@/lib/anteprima'

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID ?? ''

/**
 * Il container si carica solo con un ID vero. Col vecchio placeholder
 * "GTM-XXXXXXX" ogni pagina chiedeva a Google uno script inesistente:
 * una richiesta fallita per visita e zero dati raccolti.
 */
const gtmAttivo = /^GTM-[A-Z0-9]{5,}$/.test(GTM_ID) && !/^GTM-X+$/.test(GTM_ID)

/**
 * Consent Mode v2: default negato, impostato PRIMA di gtm.js.
 * Senza questo blocco GA4 scriverebbe cookie al primo caricamento, prima
 * che l'utente abbia scelto. wait_for_update dà 500 ms al banner per
 * comunicare una scelta già memorizzata senza perdere l'evento iniziale.
 */
const CONSENT_DEFAULT = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('consent', 'default', {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied',
  functionality_storage: 'granted',
  security_storage: 'granted',
  wait_for_update: 500
});
var acConsent = null;
try { acConsent = window.localStorage.getItem('ac_consent'); } catch (e) {}
if (acConsent === 'granted') {
  gtag('consent', 'update', { analytics_storage: 'granted' });
}
dataLayer.push({ event: 'consent_state', consentState: acConsent || 'pending' });
`

export const metadata: Metadata = {
  title: {
    default: "Stopvolley — archivio del tennis 1980–2002: partite, statistiche e video",
    template: '%s | Stopvolley',
  },
  description:
    "Stopvolley è l'archivio del tennis 1980–2002: tutte le partite degli Slam con risultati e statistiche, i video storici e le schede dei protagonisti.",
  metadataBase: new URL(SITE_URL),
  openGraph: {
    siteName: 'Stopvolley',
    locale: 'it_IT',
    type: 'website',
    images: [ANTEPRIMA_SITO],
  },
  twitter: {
    card: 'summary_large_image',
    images: [ANTEPRIMA_SITO],
  },
  robots: {
    index: indicizzabile,
    follow: indicizzabile,
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <head>
        {gtmAttivo && (
          <>
            {/* Consenso: deve girare prima del container, non dopo */}
            <Script id="consent-default" strategy="beforeInteractive">
              {CONSENT_DEFAULT}
            </Script>

            {/* Google Tag Manager: solo sul dominio definitivo, così il sito
                di prova e le copie locali non sporcano i dati di GA4 */}
            <Script id="gtm-head" strategy="afterInteractive">
              {`if (/(^|\\.)stopvolley\\.it$/.test(location.hostname)) (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
              new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
              j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
              'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
              })(window,document,'script','dataLayer','${GTM_ID}');`}
            </Script>
          </>
        )}
      </head>
      <body>
        {gtmAttivo && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
              height="0"
              width="0"
              style={{ display: 'none', visibility: 'hidden' }}
            />
          </noscript>
        )}

        <AuthProvider>
          <Navbar />
          <main>{children}</main>
          <Footer />
        </AuthProvider>

        {gtmAttivo && (
          <>
            <Suspense fallback={null}>
              <Analytics />
            </Suspense>
            <CookieBanner />
          </>
        )}
      </body>
    </html>
  )
}
