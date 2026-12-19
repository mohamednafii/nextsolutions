'use client'

import { utmKeys, type UtmKey } from '@/lib/lp/order'
import { META_CONTENT, META_PIXEL_ID } from '@/lib/lp/meta'

/**
 * Attribution + consented Meta Pixel for /lp/agence-voyage.
 *
 *  - Attribution: the five utm_* parameters and the Meta click id (fbclid) are read from the URL, kept in
 *    sessionStorage and sent with the order. Nothing personal is ever put in a URL, an event or a log.
 *  - Meta Pixel (dataset 1754972118892485): loaded ONLY after the visitor accepted. Refused or undecided → no script, no cookie, no event.
 *  - Standard events: PageView · ViewContent (once) · InitiateCheckout (once) · Lead (once per new saved order,
 *    eventID = order id, same id on the server's Conversions API call) · Contact (WhatsApp / phone / e-mail link click).
 *    Custom events (trackCustom, no personal data): see MetaEvents.tsx.
 *  - Never Purchase: a bank transfer is not paid at this point. Never Lead on a click or an error.
 */

export const PIXEL_ID = META_PIXEL_ID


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

/** Standard Meta event, only with consent. Returns whether it was handed to the Pixel. */
export function track(name: string, params?: Record<string, unknown>, options?: { eventID: string }): boolean {
  if (typeof window === 'undefined' || getConsent() !== 'granted') return false
  loadPixel()
  if (!window.fbq) return false
  if (options) window.fbq('track', name, params ?? {}, options)
  else window.fbq('track', name, params ?? {})
  return true
}

/** Custom event (no personal data in params), only with consent. */
export function trackCustom(name: string, params?: Record<string, unknown>): boolean {
  if (typeof window === 'undefined' || getConsent() !== 'granted') return false
  loadPixel()
  if (!window.fbq) return false
  window.fbq('trackCustom', name, params ?? {})
  return true
}

const sentOnce = new Set<string>()
/** Fires once per page visit; only counts as sent if it really was (so a later consent can still send it). */
export function trackOnce(key: string, fire: () => boolean): boolean {
  if (sentOnce.has(key)) return false
  if (!fire()) return false
  sentOnce.add(key)
  return true
}

/** One Lead per new, saved order (the server said `lead`). Same eventID as the Conversions API event. */
export function trackLeadOnce(orderId: string, { duplicate, lead }: { duplicate: boolean; lead: boolean }): boolean {
  if (duplicate || !lead || getConsent() !== 'granted') return false
  const sent = safe(() => JSON.parse(localStorage.getItem(LEAD_STORE) || '[]') as string[], [])
  if (sent.includes(orderId)) return false
  if (!track('Lead', { ...META_CONTENT }, { eventID: orderId })) return false
  safe(() => localStorage.setItem(LEAD_STORE, JSON.stringify([...sent.slice(-19), orderId])), undefined)
  return true
}

const FBCLID_STORE = 'ns-lp-fbclid'

/** fbclid from the landing URL, kept for the visit with the time it was first seen (needed to build _fbc). */
export function captureFbclid(): { fbclid?: string; ts?: number } {
  return safe(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('fbclid')?.trim()
    if (fromUrl && /^[A-Za-z0-9_-]{1,300}$/.test(fromUrl)) {
      const stored = JSON.parse(sessionStorage.getItem(FBCLID_STORE) || 'null') as { id?: string } | null
      if (stored?.id !== fromUrl) sessionStorage.setItem(FBCLID_STORE, JSON.stringify({ id: fromUrl, ts: Date.now() }))
    }
    const v = JSON.parse(sessionStorage.getItem(FBCLID_STORE) || 'null') as { id?: string; ts?: number } | null
    return v?.id ? { fbclid: v.id, ts: v.ts } : {}
  }, {})
}

const cookie = (name: string) =>
  safe(() => document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1), undefined)

/** What the server needs for the Conversions API (identifiers only, nothing personal). */
export function metaContext() {
  const { fbclid, ts } = captureFbclid()
  const fbc = cookie('_fbc') || (fbclid ? `fb.1.${ts ?? Date.now()}.${fbclid}` : undefined)
  return {
    fbclid,
    meta: {
      consent: getConsent() === 'granted',
      fbp: cookie('_fbp') || undefined,
      fbc,
      sourceUrl: `${window.location.origin}${window.location.pathname}`,
    },
  }
}
