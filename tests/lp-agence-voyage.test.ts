/**
 * Tests of the /lp/agence-voyage order flow and its Meta tracking (server side).
 * Run: npm test   (node:test + tsx, no network: fetch is replaced by a fake).
 */
import { createHash } from 'node:crypto'
import { after, afterEach, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { isValidPhone, metaPhoneDigits, normalizePhone, orderRequestSchema } from '../src/lib/lp/order'
import { buildLeadEvent } from '../src/lib/lp/meta-capi'

/** The Conversions API endpoint of the NextSolutions dataset (fetch is faked: nothing leaves the machine). */
const isGraph = (url: string) => /\/1754972118892485\/events$/.test(url)
const sha = (v: string) => createHash('sha256').update(v).digest('hex')

describe('phone numbers', () => {
  const valid: [string, string][] = [
    ['06 12 34 56 78', '0612345678'],
    ['0612345678', '0612345678'],
    ['07.12.34.56.78', '0712345678'],
    ['05-22-12-34-56', '0522123456'],
    ['+212 6 12 34 56 78', '+212612345678'],
    ['+212 (0)6 12 34 56 78', '+212612345678'],
    ['00212612345678', '+212612345678'],
    ['212612345678', '+212612345678'], // typed without the +: was refused before
    ['2120612345678', '+212612345678'],
    ['6 12 34 56 78', '0612345678'], // without the leading 0: was refused before
    ['٠٦١٢٣٤٥٦٧٨', '0612345678'], // Arabic-Indic digits: were refused before
    ['06\u00A012\u00A034\u00A056\u00A078', '0612345678'], // non-breaking spaces (autofill / copy-paste)
    ['+33 6 12 34 56 78', '+33612345678'],
  ]
  for (const [typed, canonical] of valid) {
    it(`accepts ${JSON.stringify(typed)}`, () => {
      assert.equal(isValidPhone(typed), true)
      assert.equal(normalizePhone(typed), canonical)
    })
  }
  for (const typed of ['', '12345', '0812345678', '06123456', 'abc0612345678', '+212 8 12 34 56 78']) {
    it(`refuses ${JSON.stringify(typed)}`, () => assert.equal(isValidPhone(typed), false))
  }
  it('gives Meta digits with the country code', () => {
    assert.equal(metaPhoneDigits('06 12 34 56 78'), '212612345678')
    assert.equal(metaPhoneDigits('+212 (0)6 12 34 56 78'), '212612345678')
    assert.equal(metaPhoneDigits('212612345678'), '212612345678')
    assert.equal(metaPhoneDigits('+33 6 12 34 56 78'), '33612345678')
  })
})

describe('honeypot', () => {
  const base = {
    name: 'Sara Alaoui',
    agency: 'Atlas Travel',
    city: 'Marrakech',
    phone: '0612345678',
    email: '',
    languages: ['fr'],
    terms: true,
    orderId: 'abcdef0123456789abcd',
  }
  it('an autofilled "company" value no longer counts as a bot', () => {
    const r = orderRequestSchema.safeParse({ ...base, company: 'Atlas Travel' })
    assert.equal(r.success, true)
    assert.equal(r.success && 'nsHp' in r.data ? r.data.nsHp : undefined, undefined)
  })
  it('the real honeypot is nsHp', () => {
    const r = orderRequestSchema.safeParse({ ...base, nsHp: 'spam' })
    assert.equal(r.success && r.data.nsHp, 'spam')
  })
})

describe('Conversions API Lead event', () => {
  const now = 1_797_681_000_000
  it('hashes phone, e-mail and external_id; keeps fbp/fbc', () => {
    const e = buildLeadEvent(
      {
        eventId: 'order-0001-abcdefgh',
        phone: '06 12 34 56 78',
        email: ' Sara@Atlas.ma ',
        fbp: 'fb.1.1797600000000.123456789',
        fbc: 'fb.1.1797600000000.AbC_def-123',
        sourceUrl: 'https://nextsolutionsagency.com/lp/agence-voyage',
        ip: '196.200.1.1',
        userAgent: 'Mozilla/5.0',
      },
      now,
    )
    assert.equal(e.event_name, 'Lead')
    assert.equal(e.event_id, 'order-0001-abcdefgh')
    assert.equal(e.action_source, 'website')
    assert.deepEqual(e.user_data.ph, [sha('212612345678')])
    assert.deepEqual(e.user_data.em, [sha('sara@atlas.ma')])
    assert.deepEqual(e.user_data.external_id, [sha('order-0001-abcdefgh')])
    assert.equal(e.user_data.fbc, 'fb.1.1797600000000.AbC_def-123')
    assert.equal(e.user_data.fbp, 'fb.1.1797600000000.123456789')
    assert.equal(e.custom_data.currency, 'MAD')
  })
  it('builds fbc from fbclid when the _fbc cookie is missing', () => {
    const e = buildLeadEvent({ eventId: 'order-0002-abcdefgh', phone: '0612345678', fbclid: 'IwAR0abc_DEF-1' }, now)
    assert.equal(e.user_data.fbc, `fb.1.${now}.IwAR0abc_DEF-1`)
  })
  it('drops a malformed fbc instead of sending it', () => {
    const e = buildLeadEvent({ eventId: 'order-0003-abcdefgh', phone: '0612345678', fbc: 'not-a-cookie' }, now)
    assert.equal(e.user_data.fbc, undefined)
  })
})

describe('POST /api/lp/agence-voyage/order', () => {
  type Call = { url: string; body: unknown; headers: Record<string, string> }
  let calls: Call[] = []
  const realFetch = globalThis.fetch
  const env = { ...process.env }
  let route: typeof import('../src/app/api/lp/agence-voyage/order/route')
  let ipCounter = 1

  before(async () => {
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input)
      calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : null, headers: (init?.headers ?? {}) as Record<string, string> })
      return new Response(JSON.stringify(isGraph(url) ? { events_received: 1 } : { ok: true }), { status: 200 })
    }) as typeof fetch
    route = await import('../src/app/api/lp/agence-voyage/order/route')
  })
  after(() => {
    globalThis.fetch = realFetch
  })
  afterEach(() => {
    calls = []
    process.env = { ...env }
  })

  const configure = () => {
    Object.assign(process.env, {
      NODE_ENV: 'production',
      ORDER_WEBHOOK_URL: 'https://hook.test/order',
      META_CAPI_ACCESS_TOKEN: 'test-token',
    })
    delete process.env.ORDER_TEST_MODE
    delete process.env.META_TEST_EVENT_CODE
    delete process.env.GOOGLE_SHEETS_ID
  }

  const post = async (body: Record<string, unknown>) => {
    const { NextRequest } = await import('next/server')
    const req = new NextRequest('https://nextsolutionsagency.com/api/lp/agence-voyage/order', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': `196.200.0.${ipCounter++}`, 'user-agent': 'Mozilla/5.0 test' },
      body: JSON.stringify(body),
    })
    const res = await route.POST(req)
    return { status: res.status, json: (await res.json()) as Record<string, unknown> }
  }

  const order = (id: string, extra: Record<string, unknown> = {}) => ({
    name: 'Sara Alaoui',
    agency: 'Atlas Travel',
    city: 'Marrakech',
    phone: '212 6 12 34 56 78',
    email: 'sara@atlas.ma',
    languages: ['fr', 'en'],
    terms: true,
    orderId: id,
    utm: { utm_source: 'facebook' },
    fbclid: 'IwAR0abc_DEF-1',
    meta: { consent: true, fbp: 'fb.1.1797600000000.123456789', fbc: 'fb.1.1797600000000.IwAR0abc_DEF-1', sourceUrl: 'https://nextsolutionsagency.com/lp/agence-voyage' },
    ...extra,
  })

  const waitForGraph = async () => {
    for (let i = 0; i < 50 && !calls.some((c) => isGraph(c.url)); i++) await new Promise((r) => setTimeout(r, 10))
    return calls.find((c) => isGraph(c.url))
  }

  it('saves the order, answers lead:true and sends ONE Lead to the Conversions API with the same event_id', async () => {
    configure()
    const id = 'aaaaaaaa-0000-4000-8000-000000000001'
    const r = await post(order(id))
    assert.equal(r.status, 200)
    assert.deepEqual(r.json, { ok: true, orderId: id, duplicate: false, test: false, lead: true })
    const hook = calls.find((c) => c.url === 'https://hook.test/order')
    assert.ok(hook, 'order forwarded to the webhook')
    assert.equal((hook.body as { phone: string }).phone, '+212612345678')
    const graph = await waitForGraph()
    assert.ok(graph, 'Lead sent to Meta')
    assert.match(graph.url, /^https:\/\/graph\.facebook\.com\/v\d+\.\d+\/1754972118892485\/events$/)
    assert.equal(graph.headers.Authorization, 'Bearer test-token')
    const ev = (graph.body as { data: Array<Record<string, any>> }).data[0]
    assert.equal(ev.event_id, id)
    assert.deepEqual(ev.user_data.ph, [sha('212612345678')])
    assert.equal(ev.user_data.fbc, 'fb.1.1797600000000.IwAR0abc_DEF-1')
    assert.match(ev.user_data.client_ip_address, /^196\.200\.0\.\d+$/)
    assert.equal((graph.body as Record<string, unknown>).test_event_code, undefined)
  })

  it('a retry of the same order is not a second Lead', async () => {
    configure()
    const id = 'aaaaaaaa-0000-4000-8000-000000000002'
    await post(order(id))
    assert.ok(await waitForGraph(), 'first send reached Meta')
    calls = []
    const r = await post(order(id))
    assert.equal(r.json.duplicate, true)
    assert.equal(r.json.lead, false)
    await new Promise((res) => setTimeout(res, 50))
    assert.equal(calls.length, 0)
  })

  it('a browser autofill in the old "company" field no longer drops the order', async () => {
    configure()
    const r = await post(order('aaaaaaaa-0000-4000-8000-000000000003', { company: 'Atlas Travel' }))
    assert.equal(r.json.lead, true)
    assert.ok(calls.some((c) => c.url === 'https://hook.test/order'))
  })

  it('the honeypot (nsHp) is answered like a success but never forwarded or tracked', async () => {
    configure()
    const r = await post(order('aaaaaaaa-0000-4000-8000-000000000004', { nsHp: 'http://spam' }))
    assert.equal(r.json.ok, true)
    assert.equal(r.json.lead, false)
    await new Promise((res) => setTimeout(res, 50))
    assert.equal(calls.length, 0)
  })

  it('no destination → 503 not_configured, nothing sent to Meta', async () => {
    configure()
    delete process.env.ORDER_WEBHOOK_URL
    const r = await post(order('aaaaaaaa-0000-4000-8000-000000000005'))
    assert.equal(r.status, 503)
    assert.equal(r.json.error, 'not_configured')
    assert.equal(calls.length, 0)
  })

  it('destination down → 502 upstream, no Lead', async () => {
    configure()
    const ok = globalThis.fetch
    globalThis.fetch = (async () => new Response('down', { status: 500 })) as typeof fetch
    try {
      const r = await post(order('aaaaaaaa-0000-4000-8000-000000000006'))
      assert.equal(r.status, 502)
      assert.equal(r.json.error, 'upstream')
    } finally {
      globalThis.fetch = ok
    }
  })

  it('invalid fields → 422 with the field list', async () => {
    configure()
    const r = await post(order('aaaaaaaa-0000-4000-8000-000000000007', { phone: '123', languages: [] }))
    assert.equal(r.status, 422)
    assert.deepEqual((r.json.fields as string[]).sort(), ['languages', 'phone'])
  })

  it('test mode: order saved, no Lead unless META_TEST_EVENT_CODE is set (then it carries the code)', async () => {
    configure()
    process.env.ORDER_TEST_MODE = '1'
    let r = await post(order('aaaaaaaa-0000-4000-8000-000000000008'))
    assert.equal(r.json.lead, false)
    await new Promise((res) => setTimeout(res, 50))
    assert.ok(!calls.some((c) => isGraph(c.url)))
    calls = []
    process.env.META_TEST_EVENT_CODE = 'TEST12345'
    r = await post(order('aaaaaaaa-0000-4000-8000-000000000009'))
    assert.equal(r.json.lead, true)
    const graph = await waitForGraph()
    assert.equal((graph?.body as Record<string, unknown>).test_event_code, 'TEST12345')
  })

  it('GET reports the setup without any secret', async () => {
    configure()
    const res = route.GET()
    const body = (await res.json()) as Record<string, unknown>
    assert.deepEqual(body, {
      orderDestination: { googleSheet: false, webhook: true },
      metaConversionsApi: true,
      metaTestEventCode: false,
      testMode: false,
    })
    assert.ok(!JSON.stringify(body).includes('test-token'))
  })
})
