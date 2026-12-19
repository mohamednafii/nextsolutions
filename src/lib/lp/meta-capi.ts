import { createHash } from 'node:crypto'
import { META_CONTENT, META_LEAD_EVENT, META_PIXEL_ID } from './meta'
import { metaPhoneDigits } from './order'

/**
 * Meta Conversions API (server side) for the Lead of /lp/agence-voyage. Server only.
 *
 *   META_CAPI_ACCESS_TOKEN  required to send — Events Manager → dataset → Settings → Conversions API → Generate access token.
 *                           Never in the repo, never in client code, never logged.
 *   META_TEST_EVENT_CODE    optional — test_event_code, added ONLY to the Lead of a setup-check order
 *                           (/lp/agence-voyage?ns_meta_test=1), never to a real order: forgetting it set cannot hide real leads.
 *   META_GRAPH_VERSION      optional — Graph API version (default below).
 *
 * The Lead carries the SAME event_id as the browser Pixel event (the order id), so Meta counts it once.
 * Personal data: only the phone number (and the e-mail when given), normalised and SHA-256 hashed as Meta requires;
 * nothing in clear text leaves the server, nothing is logged. A failure here never affects the order.
 */

const GRAPH_URL = (process.env.META_GRAPH_URL || 'https://graph.facebook.com').replace(/\/$/, '') // override: tests only
const GRAPH_VERSION = process.env.META_GRAPH_VERSION || 'v27.0'

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex')

/** Meta wants digits only, with the country code: 06 12 34 56 78 / +212 6… / 00212 6… / 212 6… → 2126XXXXXXXX. */
export const metaPhone = metaPhoneDigits

const FB_COOKIE = /^fb\.[0-2]\.\d{10,13}\.[A-Za-z0-9._-]{1,200}$/
const FBCLID = /^[A-Za-z0-9_-]{1,300}$/

export type MetaLeadInput = {
  eventId: string
  phone: string
  email?: string
  fbp?: string
  fbc?: string
  fbclid?: string
  sourceUrl?: string
  ip?: string
  userAgent?: string
}

export function buildLeadEvent(i: MetaLeadInput, now = Date.now()) {
  const user: Record<string, unknown> = {}
  const ph = metaPhone(i.phone)
  if (ph) user.ph = [sha256(ph)]
  const em = i.email?.trim().toLowerCase()
  if (em) user.em = [sha256(em)]
  user.external_id = [sha256(i.eventId)]
  if (i.ip && i.ip !== 'unknown') user.client_ip_address = i.ip
  if (i.userAgent) user.client_user_agent = i.userAgent.slice(0, 500)
  if (i.fbp && FB_COOKIE.test(i.fbp)) user.fbp = i.fbp
  if (i.fbc && FB_COOKIE.test(i.fbc)) user.fbc = i.fbc
  else if (i.fbclid && FBCLID.test(i.fbclid)) user.fbc = `fb.1.${now}.${i.fbclid}`

  return {
    event_name: META_LEAD_EVENT, // same name as the browser Pixel event…
    // …and same id (the order id) as the Pixel's eventID: Meta deduplicates on name + id.
    event_time: Math.floor(now / 1000),
    event_id: i.eventId,
    action_source: 'website',
    ...(i.sourceUrl && /^https?:\/\//.test(i.sourceUrl) ? { event_source_url: i.sourceUrl.slice(0, 500) } : {}),
    user_data: user,
    custom_data: { ...META_CONTENT },
  }
}

/** Read at call time, server side only. Never logged, never returned, never sent anywhere but to graph.facebook.com. */
function accessToken(): string | undefined {
  if (typeof window !== 'undefined') return undefined // never in a browser bundle
  return process.env.META_CAPI_ACCESS_TOKEN?.trim() || undefined
}

export function capiConfigured(): boolean {
  return !!accessToken()
}

/** Sends the Lead. Never throws; logs a status code / short reason only (no order data, no token). */
export async function sendLeadToMeta(input: MetaLeadInput, opts: { testEventCode?: string } = {}): Promise<boolean> {
  const token = accessToken()
  if (!token) {
    console.warn('[meta] META_CAPI_ACCESS_TOKEN is not set — Lead not sent to the Conversions API.')
    return false
  }
  try {
    const testCode = opts.testEventCode?.trim()
    const res = await fetch(`${GRAPH_URL}/${GRAPH_VERSION}/${META_PIXEL_ID}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ data: [buildLeadEvent(input)], ...(testCode ? { test_event_code: testCode } : {}) }),
      signal: AbortSignal.timeout(8_000),
      cache: 'no-store',
    })
    if (!res.ok) {
      const err = (await res.json().catch(() => null)) as { error?: { code?: number; type?: string; fbtrace_id?: string } } | null
      console.error(
        `[meta] Conversions API answered ${res.status}${err?.error ? ` (code ${err.error.code}, ${err.error.type}, fbtrace_id ${err.error.fbtrace_id})` : ''}`,
      )
      return false
    }
    const ok = (await res.json().catch(() => null)) as { events_received?: number; fbtrace_id?: string } | null
    // No order data, no token: enough to confirm delivery in the hosting logs.
    console.info(`[meta] Lead sent to the Conversions API (events_received ${ok?.events_received ?? '?'}${testCode ? ', test event' : ''})`)
    return true
  } catch (err) {
    console.error('[meta] Conversions API request failed:', err instanceof Error ? err.name : 'unknown')
    return false
  }
}
