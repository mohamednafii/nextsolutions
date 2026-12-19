import { createHash } from 'node:crypto'
import { META_CONTENT, META_PIXEL_ID } from './meta'

/**
 * Meta Conversions API (server side) for the Lead of /lp/agence-voyage. Server only.
 *
 *   META_CAPI_ACCESS_TOKEN  required to send — Events Manager → dataset → Settings → Conversions API → Generate access token.
 *                           Never in the repo, never in client code, never logged.
 *   META_TEST_EVENT_CODE    optional — adds test_event_code, so events show up in Events Manager → Test Events only.
 *   META_GRAPH_VERSION      optional — Graph API version (default below).
 *
 * The Lead carries the SAME event_id as the browser Pixel event (the order id), so Meta counts it once.
 * Personal data: only the phone number (and the e-mail when given), normalised and SHA-256 hashed as Meta requires;
 * nothing in clear text leaves the server, nothing is logged. A failure here never affects the order.
 */

const GRAPH_URL = (process.env.META_GRAPH_URL || 'https://graph.facebook.com').replace(/\/$/, '') // override: tests only
const GRAPH_VERSION = process.env.META_GRAPH_VERSION || 'v27.0'

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex')

/** Meta wants digits only, with the country code: 06 12 34 56 78 / +212 6… / 00212 6… / +212 (0)6… → 2126XXXXXXXX. */
export function metaPhone(raw: string): string | null {
  let d = raw.trim().replace(/[\s.\-()/]/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  d = d.replace(/^\+/, '')
  if (!/^\d{8,15}$/.test(d)) return null
  if (/^0[5-7]\d{8}$/.test(d)) return `212${d.slice(1)}`
  if (/^2120[5-7]\d{8}$/.test(d)) return `212${d.slice(4)}`
  return d
}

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
    event_name: 'Lead',
    event_time: Math.floor(now / 1000),
    event_id: i.eventId,
    action_source: 'website',
    ...(i.sourceUrl && /^https?:\/\//.test(i.sourceUrl) ? { event_source_url: i.sourceUrl.slice(0, 500) } : {}),
    user_data: user,
    custom_data: { ...META_CONTENT },
  }
}

export function capiConfigured(): boolean {
  return !!process.env.META_CAPI_ACCESS_TOKEN
}

/** Sends the Lead. Never throws; logs a status code / short reason only (no order data, no token). */
export async function sendLeadToMeta(input: MetaLeadInput): Promise<boolean> {
  const token = process.env.META_CAPI_ACCESS_TOKEN
  if (!token) {
    console.warn('[meta] META_CAPI_ACCESS_TOKEN is not set — Lead not sent to the Conversions API.')
    return false
  }
  try {
    const testCode = process.env.META_TEST_EVENT_CODE
    const res = await fetch(`${GRAPH_URL}/${GRAPH_VERSION}/${META_PIXEL_ID}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ data: [buildLeadEvent(input)], ...(testCode ? { test_event_code: testCode } : {}) }),
      signal: AbortSignal.timeout(8_000),
      cache: 'no-store',
    })
    if (!res.ok) {
      const err = (await res.json().catch(() => null)) as { error?: { code?: number; type?: string } } | null
      console.error(`[meta] Conversions API answered ${res.status}${err?.error ? ` (code ${err.error.code}, ${err.error.type})` : ''}`)
      return false
    }
    return true
  } catch (err) {
    console.error('[meta] Conversions API request failed:', err instanceof Error ? err.name : 'unknown')
    return false
  }
}
