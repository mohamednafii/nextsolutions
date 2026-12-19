import { after, NextResponse, type NextRequest } from 'next/server'
import * as z from 'zod/mini'
import { buildWebEvent, capiConfigured, sendEventsToMeta } from '@/lib/lp/meta-capi'
import { isMirroredEvent, META_EVENT_ID } from '@/lib/lp/meta'

/**
 * POST /api/lp/agence-voyage/events — server twin of the browser Pixel events of /lp/agence-voyage.
 *
 * The page sends, in small batches, every event it gives to the Pixel (PageView, ViewContent, InitiateCheckout,
 * Contact and the custom events), each with the SAME name and the SAME eventID as the Pixel call. This route
 * relays them to the Meta Conversions API as event_name / event_id, so Meta deduplicates each pair.
 *
 *  - Only the events of META_MIRRORED_EVENTS are accepted. Never Lead: the order route sends the server Lead
 *    itself (with the hashed phone), and nobody can forge a lead through this endpoint.
 *  - Requests must come from the page's own site (Origin / Referer), are size-limited and rate-limited per IP.
 *  - No personal data: parameters are short strings / numbers; the IP and user agent come from the request.
 *  - META_TEST_EVENT_CODE is applied only to a setup-check visit (?ns_meta_test=1).
 *  - Always answers 204 quickly; the call to Meta runs after the response. A Meta failure is only logged.
 */

const param = z.union([z.string().check(z.maxLength(100)), z.number(), z.boolean()])

const eventSchema = z.object({
  name: z.string().check(z.maxLength(40)),
  id: z.string().check(z.regex(META_EVENT_ID)),
  time: z.optional(z.number()),
  params: z.optional(z.record(z.string().check(z.maxLength(40)), param)),
})

const bodySchema = z.object({
  events: z.array(eventSchema).check(z.minLength(1), z.maxLength(25)),
  fbp: z.optional(z.string().check(z.maxLength(300))),
  fbc: z.optional(z.string().check(z.maxLength(300))),
  fbclid: z.optional(z.string().check(z.maxLength(300))),
  sourceUrl: z.optional(z.string().check(z.maxLength(500))),
  test: z.optional(z.boolean()),
})

const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 40 // batches per IP per minute (one visit sends a handful)
const hits = new Map<string, number[]>()
function rateLimited(ip: string) {
  const now = Date.now()
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  list.push(now)
  hits.set(ip, list)
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k)
  return list.length > MAX_PER_WINDOW
}

/** Same site only: the Origin (or, failing that, the Referer) must be this host or its www / non-www twin. */
function sameSite(request: NextRequest): boolean {
  const from = request.headers.get('origin') || request.headers.get('referer')
  if (!from) return false
  try {
    const strip = (h: string) => h.toLowerCase().replace(/^www\./, '')
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || request.nextUrl.host
    return strip(new URL(from).host) === strip(host)
  } catch {
    return false
  }
}

const noContent = () => new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })

export async function POST(request: NextRequest) {
  if (!sameSite(request)) return NextResponse.json({ ok: false, error: 'forbidden' }, { status: 403 })
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (rateLimited(ip)) return NextResponse.json({ ok: false, error: 'rate_limited' }, { status: 429 })

  const raw = await request.text().catch(() => '')
  if (raw.length > 20_000) return NextResponse.json({ ok: false, error: 'too_large' }, { status: 413 })
  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 })
  }
  const parsed = bodySchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'validation' }, { status: 422 })

  const { events, fbp, fbc, fbclid, sourceUrl, test } = parsed.data
  const seen = new Set<string>()
  const accepted = events.filter((e) => isMirroredEvent(e.name) && !seen.has(e.id) && seen.add(e.id))
  if (!accepted.length || !capiConfigured()) return noContent()

  const userAgent = request.headers.get('user-agent') ?? undefined
  const testEventCode = test === true ? process.env.META_TEST_EVENT_CODE?.trim() || undefined : undefined
  const now = Date.now()
  const data = accepted.map((e) =>
    buildWebEvent({ name: e.name, eventId: e.id, time: e.time, params: e.params, fbp, fbc, fbclid, sourceUrl, ip, userAgent }, now),
  )
  const label = accepted.map((e) => e.name).join(', ')
  const send = () => sendEventsToMeta(data, { testEventCode, label }).then(() => undefined)
  try {
    after(send)
  } catch {
    void send()
  }
  return noContent()
}
