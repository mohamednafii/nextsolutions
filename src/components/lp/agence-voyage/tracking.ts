'use client'

import { utmKeys, type UtmKey } from '@/lib/lp/order'
import {
  isMirroredEvent,
  META_CONTENT,
  META_EVENTS_ENDPOINT,
  META_LEAD_EVENT,
  META_PIXEL_ID,
  META_TEST_PARAM,
} from '@/lib/lp/meta'

/**
 * Attribution + Meta Pixel for /lp/agence-voyage.
 *
 *  - Attribution: the five utm_* parameters and the Meta click id (fbclid) are read from the URL, kept in
 *    sessionStorage and sent with the order. Nothing personal is ever put in a URL, an event or a log.
 *  - Meta Pixel (dataset 1754972118892485): loaded on every visit (no consent bar, by the owner's choice).
 *  - Standard events: PageView · ViewContent (once) · InitiateCheckout (once) · Lead (once per new saved order,
 *    eventID = order id, same id on the server's Conversions API call) · Contact (WhatsApp / phone / e-mail link click).
 *    Custom events (trackCustom, no personal data): see MetaEvents.tsx.
 *  - Browser + server: every event gets an eventID and is mirrored, with the same name and id, to
 *    /api/lp/agence-voyage/events, which sends it to the Conversions API (event_id) — Meta keeps one of each pair.
 *    The Lead is the exception: its server twin is sent by the order route (eventID = order id).
 *  - Never Purchase: a bank transfer is not paid at this point. Never Lead on a click or an error.
 */

export const PIXEL_ID = META_PIXEL_ID


const UTM_STORE = 'ns-lp-utm'
const LEAD_STORE = 'ns-lp-lead-sent'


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

type Fbq = ((...args: unknown[]) => void) & { callMethod?: unknown; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown }
declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
  }
}

/** Standard Meta Pixel bootstrap (init + PageView), once per page. */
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
  const pageViewId = newEventId()
  fbq('track', 'PageView', {}, { eventID: pageViewId })
  mirror('PageView', pageViewId)
}

/** eventID shared by the Pixel call and its Conversions API twin. */
export function newEventId(): string {
  return safe(
    () => crypto.randomUUID(),
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}`,
  )
}

type Mirrored = { name: string; id: string; time: number; params?: Record<string, string | number | boolean> }
const queue: Mirrored[] = []
let flushTimer: ReturnType<typeof setTimeout> | undefined
let flushHooked = false

/** Only flat, short, non-personal values go to the server (same values as the Pixel call). */
function cleanParams(params?: Record<string, unknown>) {
  if (!params) return undefined
  const out: Record<string, string | number | boolean> = {}
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === 'string') out[k] = v.slice(0, 100)
    else if ((typeof v === 'number' && Number.isFinite(v)) || typeof v === 'boolean') out[k] = v
  }
  return Object.keys(out).length ? out : undefined
}

/** Queues the server twin of a Pixel event; sent in small batches (≤ 1 s later, or when the page is hidden). */
function mirror(name: string, id: string, params?: Record<string, unknown>) {
  if (!isMirroredEvent(name)) return
  queue.push({ name, id, time: Date.now(), params: cleanParams(params) })
  if (!flushHooked) {
    flushHooked = true
    safe(() => {
      addEventListener('pagehide', flushMirror)
      document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flushMirror())
    }, undefined)
  }
  if (queue.length >= 20) flushMirror()
  else flushTimer ??= setTimeout(flushMirror, 1000)
}

/** Sends the queued twins to the server (sendBeacon survives the page closing; fetch keepalive otherwise). */
export function flushMirror() {
  if (flushTimer) clearTimeout(flushTimer)
  flushTimer = undefined
  if (!queue.length) return
  const { fbclid, ts } = captureFbclid()
  const body = JSON.stringify({
    events: queue.splice(0, 25),
    fbp: cookie('_fbp') || undefined,
    fbc: cookie('_fbc') || (fbclid ? `fb.1.${ts ?? Date.now()}.${fbclid}` : undefined),
    fbclid,
    sourceUrl: safe(() => `${window.location.origin}${window.location.pathname}`, undefined),
    ...(isMetaTestVisit() ? { test: true } : {}),
  })
  const sent = safe(() => navigator.sendBeacon?.(META_EVENTS_ENDPOINT, new Blob([body], { type: 'application/json' })) ?? false, false)
  if (!sent) {
    safe(
      () =>
        void fetch(META_EVENTS_ENDPOINT, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(
          () => undefined,
        ),
      undefined,
    )
  }
  if (queue.length) flushMirror()
}

/**
 * Standard Meta event, sent by the Pixel with an eventID and mirrored to the server with the same name and id.
 * Pass options.eventID to choose the id (the Lead uses the order id; its server twin comes from the order route).
 * Returns whether it was handed to the Pixel.
 */
export function track(name: string, params?: Record<string, unknown>, options?: { eventID: string }): boolean {
  if (typeof window === 'undefined') return false
  loadPixel()
  if (!window.fbq) return false
  const eventID = options?.eventID ?? newEventId()
  window.fbq('track', name, params ?? {}, { eventID })
  mirror(name, eventID, params)
  return true
}

/** Custom event (no personal data in params), Pixel + server twin with the same eventID. */
export function trackCustom(name: string, params?: Record<string, unknown>): boolean {
  if (typeof window === 'undefined') return false
  loadPixel()
  if (!window.fbq) return false
  const eventID = newEventId()
  window.fbq('trackCustom', name, params ?? {}, { eventID })
  mirror(name, eventID, params)
  return true
}

const sentOnce = new Set<string>()
/** Fires once per page visit; only counts as sent if it really was . */
export function trackOnce(key: string, fire: () => boolean): boolean {
  if (sentOnce.has(key)) return false
  if (!fire()) return false
  sentOnce.add(key)
  return true
}

/** One Lead per new, saved order (the server said `lead`). Same eventID as the Conversions API event. */
export function trackLeadOnce(orderId: string, { duplicate, lead }: { duplicate: boolean; lead: boolean }): boolean {
  if (duplicate || !lead) return false
  const sent = safe(() => JSON.parse(localStorage.getItem(LEAD_STORE) || '[]') as string[], [])
  if (sent.includes(orderId)) return false
  // eventID === the Conversions API event_id (the order id, echoed by the server), same event name: Meta keeps one.
  if (!track(META_LEAD_EVENT, { ...META_CONTENT }, { eventID: orderId })) return false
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

const TEST_STORE = 'ns-lp-meta-test'

/** A visit opened with ?ns_meta_test=1 is a setup check (kept for the visit): its Lead goes to Events Manager → Test Events. */
export function isMetaTestVisit(): boolean {
  return safe(() => {
    if (new URLSearchParams(window.location.search).get(META_TEST_PARAM) === '1') sessionStorage.setItem(TEST_STORE, '1')
    return sessionStorage.getItem(TEST_STORE) === '1'
  }, false)
}

/** What the server needs for the Conversions API (identifiers only, nothing personal). */
export function metaContext() {
  const { fbclid, ts } = captureFbclid()
  const fbc = cookie('_fbc') || (fbclid ? `fb.1.${ts ?? Date.now()}.${fbclid}` : undefined)
  return {
    fbclid,
    meta: {
      consent: true, // no consent bar on this page (owner's choice)
      fbp: cookie('_fbp') || undefined,
      fbc,
      sourceUrl: `${window.location.origin}${window.location.pathname}`,
      ...(isMetaTestVisit() ? { test: true } : {}),
    },
  }
}
