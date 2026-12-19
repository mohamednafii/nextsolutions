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
    const ev = (graph.body as { data: Array<{ event_id: string; event_name: string; user_data: Record<string, unknown> }> }).data[0]
    assert.equal(ev.event_name, 'Lead')
    assert.equal(ev.event_id, id)
    assert.deepEqual(ev.user_data.ph, [sha('212612345678')])
    assert.equal(ev.user_data.fbc, 'fb.1.1797600000000.IwAR0abc_DEF-1')
    assert.match(String(ev.user_data.client_ip_address), /^196\.200\.0\.\d+$/)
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

  it('a real order never carries test_event_code, even if META_TEST_EVENT_CODE was left set', async () => {
    configure()
    process.env.META_TEST_EVENT_CODE = 'TEST12345'
    const r = await post(order('aaaaaaaa-0000-4000-8000-000000000008'))
    assert.equal(r.json.lead, true)
    assert.equal(r.json.test, false)
    const graph = await waitForGraph()
    assert.ok(graph)
    assert.equal((graph.body as Record<string, unknown>).test_event_code, undefined)
  })

  it('setup check (?ns_meta_test=1) without a test code: order marked test, no Lead at all', async () => {
    configure()
    const id = 'aaaaaaaa-0000-4000-8000-000000000009'
    const r = await post(order(id, { meta: { ...order(id).meta, test: true } }))
    assert.equal(r.json.test, true)
    assert.equal(r.json.lead, false)
    await new Promise((res) => setTimeout(res, 50))
    assert.ok(!calls.some((c) => isGraph(c.url)))
    assert.equal((calls.find((c) => c.url === 'https://hook.test/order')?.body as { test: boolean }).test, true)
  })

  it('setup check with META_TEST_EVENT_CODE: Lead sent with the test code and the same event_id', async () => {
    configure()
    process.env.META_TEST_EVENT_CODE = 'TEST12345'
    const id = 'aaaaaaaa-0000-4000-8000-000000000010'
    const r = await post(order(id, { meta: { ...order(id).meta, test: true } }))
    assert.equal(r.json.lead, true)
    const graph = await waitForGraph()
    const body = graph?.body as { test_event_code?: string; data: Array<{ event_id: string }> }
    assert.equal(body.test_event_code, 'TEST12345')
    assert.equal(body.data[0].event_id, id)
  })

  it('ORDER_TEST_MODE alone (preview deployment) never reports a Lead', async () => {
    configure()
    process.env.ORDER_TEST_MODE = '1'
    process.env.META_TEST_EVENT_CODE = 'TEST12345'
    const r = await post(order('aaaaaaaa-0000-4000-8000-000000000011'))
    assert.equal(r.json.lead, false)
    await new Promise((res) => setTimeout(res, 50))
    assert.ok(!calls.some((c) => isGraph(c.url)))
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

describe('deduplication contract: browser Pixel Lead === Conversions API Lead', () => {
  it('same event name and eventID === event_id (the order id)', async () => {
    const fbqCalls: unknown[][] = []
    const store = new Map<string, string>()
    const g = globalThis as Record<string, unknown>
    const fbq = Object.assign((...args: unknown[]) => void fbqCalls.push(args), { loaded: true })
    g.window = { fbq, location: { search: '', origin: 'https://nextsolutionsagency.com', pathname: '/lp/agence-voyage' } }
    g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
    try {
      const { trackLeadOnce } = await import('../src/components/lp/agence-voyage/tracking')
      const orderId = 'bbbbbbbb-0000-4000-8000-000000000001'
      assert.equal(trackLeadOnce(orderId, { duplicate: false, lead: true }), true)
      assert.equal(trackLeadOnce(orderId, { duplicate: false, lead: true }), false, 'never twice for one order')
      assert.equal(trackLeadOnce('bbbbbbbb-0000-4000-8000-000000000002', { duplicate: false, lead: false }), false, 'not when the server says no')
      assert.equal(fbqCalls.length, 1)
      const [method, name, , options] = fbqCalls[0] as [string, string, unknown, { eventID: string }]
      const server = buildLeadEvent({ eventId: orderId, phone: '0612345678' })
      assert.equal(method, 'track')
      assert.equal(name, server.event_name)
      assert.equal(options.eventID, server.event_id)
    } finally {
      delete g.window
      delete g.localStorage
    }
  })
})

describe('POST /api/lp/agence-voyage/events (server twin of the Pixel events)', () => {
  type Call = { url: string; body: { data: Array<Record<string, unknown>>; test_event_code?: string } }
  let calls: Call[] = []
  const realFetch = globalThis.fetch
  const env = { ...process.env }
  let route: typeof import('../src/app/api/lp/agence-voyage/events/route')
  let ip = 1

  before(async () => {
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(input), body: JSON.parse(String(init?.body)) })
      return new Response(JSON.stringify({ events_received: 1 }), { status: 200 })
    }) as typeof fetch
    route = await import('../src/app/api/lp/agence-voyage/events/route')
  })
  after(() => {
    globalThis.fetch = realFetch
  })
  afterEach(() => {
    calls = []
    process.env = { ...env }
  })

  const post = async (body: unknown, headers: Record<string, string> = { origin: 'https://www.nextsolutionsagency.com' }) => {
    const { NextRequest } = await import('next/server')
    process.env.META_CAPI_ACCESS_TOKEN ??= 'test-token'
    const res = await route.POST(
      new NextRequest('https://nextsolutionsagency.com/api/lp/agence-voyage/events', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': `41.250.0.${ip++}`, 'user-agent': 'Mozilla/5.0 test', ...headers },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      }),
    )
    return res.status
  }
  const sent = async () => {
    for (let i = 0; i < 50 && !calls.length; i++) await new Promise((r) => setTimeout(r, 10))
    return calls
  }
  const batch = {
    events: [
      { name: 'PageView', id: 'pv-00000001', time: Date.now() - 2000 },
      { name: 'ViewContent', id: 'vc-00000001', params: { content_name: 'Site agence de voyage V6', value: 2500, currency: 'MAD' } },
      { name: 'ScrollDepth', id: 'sd-00000001', params: { percent: 50 } },
    ],
    fbp: 'fb.1.1797600000000.123456789',
    fbc: 'fb.1.1797600000000.IwAR0abc',
    sourceUrl: 'https://nextsolutionsagency.com/lp/agence-voyage',
  }

  it('relays every event with the same event_name and event_id as the Pixel, in one Conversions API call', async () => {
    assert.equal(await post(batch), 204)
    const [call] = await sent()
    assert.ok(call)
    assert.match(call.url, /\/1754972118892485\/events$/)
    assert.deepEqual(
      call.body.data.map((e) => [e.event_name, e.event_id]),
      [
        ['PageView', 'pv-00000001'],
        ['ViewContent', 'vc-00000001'],
        ['ScrollDepth', 'sd-00000001'],
      ],
    )
    const ud = call.body.data[0].user_data as Record<string, string>
    assert.equal(ud.fbp, batch.fbp)
    assert.equal(ud.fbc, batch.fbc)
    assert.match(ud.client_ip_address, /^41\.250\.0\.\d+$/)
    assert.equal(call.body.data[1].action_source, 'website')
    assert.deepEqual(call.body.data[1].custom_data, { content_name: 'Site agence de voyage V6', value: 2500, currency: 'MAD' })
    assert.equal(call.body.test_event_code, undefined)
  })

  it('never relays a Lead (sent by the order route only) nor unknown events; drops repeated ids', async () => {
    assert.equal(
      await post({
        events: [
          { name: 'Lead', id: 'lead-0000001' },
          { name: 'Purchase', id: 'buy-00000001' },
          { name: 'CtaClick', id: 'cta-0000001', params: { location: 'hero' } },
          { name: 'CtaClick', id: 'cta-0000001', params: { location: 'hero' } },
        ],
      }),
      204,
    )
    const [call] = await sent()
    assert.deepEqual(call.body.data.map((e) => e.event_name), ['CtaClick'])
  })

  it('refuses calls from another site, bad JSON and invalid events', async () => {
    assert.equal(await post(batch, { origin: 'https://evil.example' }), 403)
    assert.equal(await post(batch, {}), 403)
    assert.equal(await post('{not json'), 400)
    assert.equal(await post({ events: [{ name: 'PageView', id: 'x' }] }), 422)
    assert.equal(await post({ events: [] }), 422)
    await new Promise((r) => setTimeout(r, 50))
    assert.equal(calls.length, 0)
  })

  it('test code only for a setup-check visit (test: true)', async () => {
    process.env.META_TEST_EVENT_CODE = 'TEST12345'
    await post(batch)
    assert.equal((await sent())[0].body.test_event_code, undefined)
    calls = []
    await post({ ...batch, test: true })
    assert.equal((await sent())[0].body.test_event_code, 'TEST12345')
  })

  it('without a token: answers 204 and calls nobody', async () => {
    process.env.META_CAPI_ACCESS_TOKEN = ''
    assert.equal(await post(batch), 204)
    await new Promise((r) => setTimeout(r, 50))
    assert.equal(calls.length, 0)
  })
})

describe('browser side: each Pixel call and its server twin share name and eventID', () => {
  it('track / trackCustom / PageView send { eventID } to fbq and queue the same id for the server', async () => {
    const fbqCalls: unknown[][] = []
    const beacons: string[] = []
    const g = globalThis as Record<string, unknown>
    const realNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
    g.window = { location: { search: '', origin: 'https://nextsolutionsagency.com', pathname: '/lp/agence-voyage' } }
    g.document = {
      cookie: '_fbp=fb.1.1797600000000.123456789',
      head: { appendChild: () => undefined },
      createElement: () => ({}),
      addEventListener: () => undefined,
      visibilityState: 'visible',
    }
    g.addEventListener = () => undefined
    g.sessionStorage = { getItem: () => null, setItem: () => undefined }
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { sendBeacon: (_url: string, blob: Blob) => (void blob.text().then((t) => beacons.push(t)), true) },
    })
    try {
      const t = await import('../src/components/lp/agence-voyage/tracking')
      // loadPixel installs the fbq stub; record what it receives.
      t.loadPixel()
      const w = g.window as { fbq: { queue: unknown[][] } }
      const pixel = () => [...w.fbq.queue, ...fbqCalls]
      t.track('ViewContent', { content_name: 'Site agence de voyage V6', value: 2500, currency: 'MAD' })
      t.trackCustom('ScrollDepth', { percent: 50 })
      t.flushMirror()
      await new Promise((r) => setTimeout(r, 20))
      const tracked = pixel().filter((c) => c[0] === 'track' || c[0] === 'trackCustom') as [string, string, unknown, { eventID: string }][]
      assert.deepEqual(tracked.map((c) => c[1]), ['PageView', 'ViewContent', 'ScrollDepth'])
      const server = JSON.parse(beacons[0]) as { events: { name: string; id: string }[]; fbp: string }
      assert.deepEqual(
        server.events.map((e) => [e.name, e.id]),
        tracked.map((c) => [c[1], c[3].eventID]),
      )
      assert.equal(server.fbp, 'fb.1.1797600000000.123456789')
    } finally {
      for (const k of ['window', 'document', 'addEventListener', 'sessionStorage']) delete g[k]
      if (realNavigator) Object.defineProperty(globalThis, 'navigator', realNavigator)
    }
  })
})
