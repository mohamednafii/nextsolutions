'use client'

import { utmKeys, type UtmKey } from '@/lib/lp/order'

/**
 * Attribution + consented Meta Pixel for /lp/agence-voyage.
 *
 * The main site has no analytics, consent or attribution layer yet, so this page carries the
 * smallest honest version of one:
 *  - UTM: only the five utm_* parameters are kept (sessionStorage), and sent with the order.
 *  - Meta Pixel: loaded ONLY if NEXT_PUBLIC_META_PIXEL_ID is set AND the visitor accepted it.
 *    Without the variable, nothing is loaded and no consent bar is shown.
 *  - Lead: one event per accepted NEW order (eventID = orderId, remembered in localStorage so a
 *    reload or a retry never sends it twice). Never on clicks, errors, duplicates or test orders.
 *    No Purchase: a bank transfer is not paid at this point. No personal data is sent.
 */

export const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID?.replace(/\D/g, '') || ''

const UTM_STORE = 'ns-lp-utm'
const CONSENT_STORE = 'ns-consent-ads'
const LEAD_STORE = 'ns-lp-lead-sent'
export const CONSENT_EVENT = 'ns-consent-change'

export type Consent = 'granted' | 'denied' | null

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn()
  } catch {
    return fallback
  }
}

/** Reads utm_* from the URL (if any) into sessionStorage and returns what is stored. */
export function captureUtm(): Partial<Record<UtmKey, string>> {
  return safe(() => {
    const params = new URLSearchParams(window.location.search)
    const fromUrl: Partial<Record<UtmKey, string>> = {}
    for (const k of utmKeys) {
      const v = params.get(k)?.trim()
      if (v) fromUrl[k] = v.slice(0, 200)
    }
    if (Object.keys(fromUrl).length) sessionStorage.setItem(UTM_STORE, JSON.stringify(fromUrl))
    const stored = JSON.parse(sessionStorage.getItem(UTM_STORE) || '{}') as Record<string, unknown>
    const clean: Partial<Record<UtmKey, string>> = {}
    for (const k of utmKeys) if (typeof stored[k] === 'string') clean[k] = (stored[k] as string).slice(0, 200)
    return clean
  }, {})
}

export function getConsent(): Consent {
  return safe(() => {
    const v = localStorage.getItem(CONSENT_STORE)
    return v === 'granted' || v === 'denied' ? v : null
  }, null)
}

export function setConsent(value: 'granted' | 'denied') {
  safe(() => localStorage.setItem(CONSENT_STORE, value), undefined)
  window.dispatchEvent(new Event(CONSENT_EVENT))
}

type Fbq = ((...args: unknown[]) => void) & { callMethod?: unknown; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown }
declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
  }
}

/** Standard Meta Pixel bootstrap, run only after consent. */
export function loadPixel() {
  if (!PIXEL_ID || typeof window === 'undefined' || window.fbq) return
  const fbq: Fbq = function (...args: unknown[]) {
    if (fbq.callMethod) (fbq.callMethod as (...a: unknown[]) => void)(...args)
    else fbq.queue!.push(args)
  }
  fbq.push = fbq
  fbq.loaded = true
  fbq.version = '2.0'
  fbq.queue = []
  window.fbq = fbq
  window._fbq = fbq
  const s = document.createElement('script')
  s.async = true
  s.src = 'https://connect.facebook.net/en_US/fbevents.js'
  document.head.appendChild(s)
  fbq('init', PIXEL_ID)
  fbq('track', 'PageView')
}

/** One Lead per new, real, accepted order — and only with consent. Returns whether it fired. */
export function trackLeadOnce(orderId: string, { duplicate, test }: { duplicate: boolean; test: boolean }): boolean {
  if (!PIXEL_ID || duplicate || test || getConsent() !== 'granted') return false
  const sent = safe(() => JSON.parse(localStorage.getItem(LEAD_STORE) || '[]') as string[], [])
  if (sent.includes(orderId)) return false
  loadPixel()
  window.fbq?.('track', 'Lead', { content_name: 'Site agence de voyage', content_category: 'lp/agence-voyage' }, { eventID: orderId })
  safe(() => localStorage.setItem(LEAD_STORE, JSON.stringify([...sent.slice(-19), orderId])), undefined)
  return true
}
