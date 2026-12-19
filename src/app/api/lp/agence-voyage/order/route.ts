import { after, NextResponse, type NextRequest } from 'next/server'
import { normalizePhone, orderRequestSchema, type OrderResponse } from '@/lib/lp/order'
import { appendOrder, sheetConfig } from '@/lib/lp/google-sheet'
import { capiConfigured, sendLeadToMeta } from '@/lib/lp/meta-capi'

/**
 * Orders from /lp/agence-voyage (2 500 DH, bank transfer). Same pattern as /api/lead: the order is
 * validated here, then forwarded server-side to the configured destination (e.g. an n8n webhook that
 * stores it in Google Sheets / the CRM and sends the confirmation email). Secrets never reach the browser.
 *
 *   GOOGLE_SHEETS_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY (+ optional GOOGLE_SHEETS_TAB)
 *                         the order is appended to that Google Sheet (see lib/lp/google-sheet.ts)
 *   ORDER_WEBHOOK_URL     where the order is POSTed (JSON), e.g. an n8n webhook; a body { ok:false } counts as a failure
 *   At least one of the two destinations is required; when both are set, BOTH must accept the order.
 *   ORDER_WEBHOOK_SECRET  optional — sent as the X-Webhook-Secret header
 *   ORDER_TEST_MODE=1     optional — marks every order as a test (no ad conversion is tracked)
 *   META_CAPI_ACCESS_TOKEN  optional — Lead sent to the Meta Conversions API (lib/lp/meta-capi.ts)
 *   META_TEST_EVENT_CODE    optional — used only for setup-check orders (/lp/agence-voyage?ns_meta_test=1)
 *
 * Success (200) ONLY when every configured destination accepted the order (the sheet: Google confirmed the row;
 * the webhook: it answered 2xx after persisting the order).
 * No destination → 503 `not_configured`: nothing is faked, nothing is silently dropped.
 *
 * Idempotency: the browser sends a random `orderId` per form; it is forwarded as `Idempotency-Key`
 * so the destination can deduplicate, and orders already accepted by this instance are not
 * forwarded twice (the answer then says `duplicate: true`, so no second conversion is tracked).
 */

const WINDOW_MS = 10 * 60 * 1000
const MAX_PER_WINDOW = 5
const hits = new Map<string, number[]>() // best-effort, per instance
const accepted = new Map<string, number>() // orderId → accepted at (per instance, 24 h)
const inFlight = new Map<string, Promise<boolean>>()

function rateLimited(ip: string) {
  const now = Date.now()
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  list.push(now)
  hits.set(ip, list)
  return list.length > MAX_PER_WINDOW
}

function rememberAccepted(id: string) {
  const now = Date.now()
  accepted.set(id, now)
  if (accepted.size > 2000) {
    for (const [k, t] of accepted) if (now - t > 24 * 3600 * 1000) accepted.delete(k)
  }
}

const json = (body: OrderResponse, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/**
 * Setup check, no secret and no order data: which destinations and Meta options are configured on this
 * deployment. Lets you verify after a deploy that orders can be saved and that the Lead reaches the Conversions API.
 */
export function GET() {
  return NextResponse.json(
    {
      orderDestination: { googleSheet: !!sheetConfig(), webhook: !!process.env.ORDER_WEBHOOK_URL },
      metaConversionsApi: capiConfigured(),
      metaTestEventCode: !!process.env.META_TEST_EVENT_CODE,
      testMode: process.env.NODE_ENV !== 'production' || process.env.ORDER_TEST_MODE === '1',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400)
  }

  const parsed = orderRequestSchema.safeParse(body)
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))]
    return json({ ok: false, error: 'validation', fields }, 422)
  }

  const { nsHp, orderId, utm, terms, fbclid, meta, ...order } = parsed.data
  // A setup check (?ns_meta_test=1) is a test order: marked test in the sheet / webhook.
  const metaCheck = meta?.test === true
  const test = process.env.NODE_ENV !== 'production' || process.env.ORDER_TEST_MODE === '1' || metaCheck
  const testEventCode = metaCheck ? process.env.META_TEST_EVENT_CODE?.trim() || undefined : undefined
  // Test orders are never reported as conversions — except a setup check while META_TEST_EVENT_CODE is set
  // (its server Lead then goes to Events Manager → Test Events only).
  const reportable = !test || !!testEventCode

  // Retries of an order this instance already delivered: same answer, no second delivery.
  if (accepted.has(orderId)) return json({ ok: true, orderId, duplicate: true, test, lead: false })
  const pending = inFlight.get(orderId)
  if (pending) {
    return (await pending)
      ? json({ ok: true, orderId, duplicate: true, test, lead: false })
      : json({ ok: false, error: 'upstream' }, 502)
  }

  if (rateLimited(ip)) return json({ ok: false, error: 'rate_limited' }, 429)

  // Honeypot filled → answer like a success without forwarding (bots get no signal), never tracked.
  // Logged (no order data) so a rise is visible: a real visitor must never end up here.
  if (nsHp) {
    console.warn('[order] honeypot filled — order not forwarded')
    return json({ ok: true, orderId, duplicate: true, test: true, lead: false })
  }

  const endpoint = process.env.ORDER_WEBHOOK_URL
  const sheet = sheetConfig()
  if (!endpoint && !sheet) {
    console.error('[order] no destination configured (Google Sheet or ORDER_WEBHOOK_URL) — order NOT delivered.')
    return json({ ok: false, error: 'not_configured' }, 503)
  }

  const payload = {
    type: 'order',
    offer: 'agence-voyage-2500',
    priceMAD: 2500,
    paymentMethod: 'virement-bancaire',
    orderId,
    ...order,
    phone: normalizePhone(order.phone),
    phoneAsTyped: order.phone,
    termsAccepted: terms,
    utm: utm ?? {},
    fbclid: fbclid ?? '',
    test,
    source: 'lp/agence-voyage',
    page: request.headers.get('referer') ?? null,
    receivedAt: new Date().toISOString(),
  }

  const toSheet = async (): Promise<boolean> => {
    if (!sheet) return true
    try {
      await appendOrder(sheet, {
        orderId,
        receivedAt: payload.receivedAt,
        name: order.name,
        agency: order.agency,
        city: order.city,
        phone: payload.phone,
        email: order.email,
        languages: order.languages,
        priceMAD: payload.priceMAD,
        paymentMethod: payload.paymentMethod,
        termsAccepted: terms,
        test,
        utm: utm ?? {},
        fbclid: fbclid ?? '',
      })
      return true
    } catch (err) {
      // the message names the failing Google call only (status code), never order data
      console.error('[order] google sheet write failed:', err instanceof Error ? err.message : 'unknown')
      return false
    }
  }

  const toWebhook = async (): Promise<boolean> => {
    if (!endpoint) return true
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': orderId,
          ...(process.env.ORDER_WEBHOOK_SECRET ? { 'X-Webhook-Secret': process.env.ORDER_WEBHOOK_SECRET } : {}),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10_000),
        cache: 'no-store',
      })
      if (!res.ok) {
        console.error(`[order] destination responded ${res.status}`)
        return false
      }
      // Some destinations (a Google Apps Script web app) always answer HTTP 200: an explicit { ok: false } is a failure.
      const answer = await res.text().catch(() => '')
      try {
        if ((JSON.parse(answer) as { ok?: unknown } | null)?.ok === false) {
          console.error('[order] destination answered ok:false')
          return false
        }
      } catch {
        /* not JSON (n8n, plain 200): the status is enough */
      }
      return true
    } catch (err) {
      console.error('[order] delivery failed', err)
      return false
    }
  }

  // Sheet first (idempotent: its order id column prevents a second row on a retry), then the webhook.
  const delivery = (async () => (await toSheet()) && (await toWebhook()))()

  inFlight.set(orderId, delivery)
  const ok = await delivery
  inFlight.delete(orderId)

  if (!ok) return json({ ok: false, error: 'upstream' }, 502)
  rememberAccepted(orderId)

  // Meta Conversions API: only for a saved order, after the answer is sent.
  // The browser Lead carries the same event_id (the order id), so Meta counts it once. A failure here is only logged.
  if (reportable && meta?.consent) {
    const send = () =>
      sendLeadToMeta({
        eventId: orderId,
        phone: order.phone,
        email: order.email,
        fbp: meta.fbp,
        fbc: meta.fbc,
        fbclid,
        sourceUrl: meta.sourceUrl ?? request.headers.get('referer')?.split(/[?#]/)[0],
        ip,
        userAgent: request.headers.get('user-agent') ?? undefined,
      }, { testEventCode })
    try {
      after(send)
    } catch {
      void send()
    }
  }
  return json({ ok: true, orderId, duplicate: false, test, lead: reportable })
}
