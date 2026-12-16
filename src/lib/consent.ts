/**
 * Consent Mode v2 — gestione del consenso ai cookie di misurazione.
 *
 * Il default (tutto negato) è impostato da uno script inline in app/layout.tsx
 * che gira PRIMA di gtm.js: è l'unico modo perché Google non scriva cookie
 * finché l'utente non ha scelto. Qui viviamo solo l'aggiornamento successivo.
 *
 * Scelta memorizzata in localStorage, non in un cookie: senza consenso non
 * scriviamo nulla di tracciante, e localStorage resta sul dispositivo.
 */
import { pushEvent } from './analytics'

export const CONSENT_KEY = 'ac_consent'
export const CONSENT_VERSION = '1'

export type ConsentChoice = 'granted' | 'denied'

/** Legge la scelta salvata; null se l'utente non ha ancora deciso. */
export function readConsent(): ConsentChoice | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY)
    if (raw === 'granted' || raw === 'denied') return raw
    return null
  } catch {
    // localStorage negato (modalità privata restrittiva): trattiamo come "non deciso"
    return null
  }
}

/** Salva la scelta e la comunica a Google e a GTM. */
export function writeConsent(choice: ConsentChoice) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CONSENT_KEY, choice)
    window.localStorage.setItem(`${CONSENT_KEY}_v`, CONSENT_VERSION)
  } catch {
    // se non possiamo memorizzare, il banner riapparirà: è il comportamento corretto
  }

  window.gtag?.('consent', 'update', {
    analytics_storage: choice === 'granted' ? 'granted' : 'denied',
  })

  // evento dedicato: permette a GTM di far partire i tag rimasti in attesa
  pushEvent('consent_update', { consentState: choice })
}
