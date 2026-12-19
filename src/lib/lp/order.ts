import * as z from 'zod/mini'

/**
 * Order form of /lp/agence-voyage, shared by the form (client) and /api/lp/agence-voyage/order
 * (server). Messages are keys into copy.order.errors. zod/mini, like lib/lead.ts.
 */
export const languageValues = ['fr', 'en', 'es', 'ar'] as const
export const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const
export type UtmKey = (typeof utmKeys)[number]

/** Digits with an optional leading +, separators removed; "00" international prefix → "+". */
export function normalizePhone(v: string): string {
  const compact = v.trim().replace(/[\s.\-()/]/g, '')
  return compact.startsWith('00') ? `+${compact.slice(2)}` : compact
}

/**
 * Moroccan national (06 12 34 56 78, 05…, 07…), Moroccan international (+212 6…, 00212 6…,
 * +212 (0)6…) and other international numbers (+33 6 12 34 56 78: 8 to 15 digits).
 */
export function isValidPhone(v: string): boolean {
  if (!/^[+\d\s.\-()/]+$/.test(v.trim())) return false
  const n = normalizePhone(v).replace('+212(0)', '+212').replace(/^\+2120/, '+212')
  if (/^0[5-7]\d{8}$/.test(n)) return true
  if (/^\+212[5-7]\d{8}$/.test(n)) return true
  return /^\+(?!212)[1-9]\d{7,14}$/.test(n)
}

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
const text = (min: number, max: number, key: string) => z.string().check(z.trim(), z.minLength(min, key), z.maxLength(max, key))

export const orderSchema = z.object({
  name: text(2, 120, 'name'),
  /** Optional: empty is accepted; when filled it must be a real name. */
  agency: z.string().check(z.trim(), z.maxLength(160, 'agency'), z.refine((v) => v === '' || v.length >= 2, 'agency')),
  city: text(2, 80, 'city'),
  phone: z.string().check(z.trim(), z.maxLength(30, 'phone'), z.refine(isValidPhone, 'phone')),
  /** Optional: empty is accepted; when filled it must be a valid address. */
  email: z.string().check(z.trim(), z.maxLength(200, 'email'), z.refine((v) => v === '' || isEmail(v), 'email')),
  languages: z.array(z.enum(languageValues, 'languages')).check(z.minLength(1, 'languages'), z.maxLength(4, 'languages')),
  terms: z.literal(true, 'terms'),
  /** Honeypot: must stay empty (filled → accepted silently, never forwarded). */
  company: z.optional(z.string().check(z.maxLength(500))),
})

/** What the browser posts: the form + an idempotency key + allowed UTM parameters. */
export const orderRequestSchema = z.object({
  ...orderSchema.shape,
  orderId: z.string().check(z.regex(/^[A-Za-z0-9-]{16,64}$/, 'orderId')),
  utm: z.optional(z.partialRecord(z.enum(utmKeys), z.string().check(z.maxLength(200)))),
  /** Meta click id from the landing URL (an ad-click identifier, not personal data). */
  fbclid: z.optional(z.string().check(z.maxLength(300))),
  /** Meta browser context. `consent` is the visitor's choice: without it nothing goes to Meta. */
  meta: z.optional(
    z.object({
      consent: z.boolean(),
      fbp: z.optional(z.string().check(z.maxLength(200))),
      fbc: z.optional(z.string().check(z.maxLength(200))),
      sourceUrl: z.optional(z.string().check(z.maxLength(500))),
    }),
  ),
})

export type OrderInput = z.input<typeof orderSchema>
export type OrderRequest = z.output<typeof orderRequestSchema>
export type OrderField = 'name' | 'agency' | 'city' | 'phone' | 'email' | 'languages' | 'terms'
export const orderFieldOrder: OrderField[] = ['name', 'agency', 'city', 'phone', 'email', 'languages', 'terms']

/**
 * `lead` tells the browser whether this order is a conversion to report to Meta: a NEW, real order
 * (not a duplicate/retry, not a test — unless META_TEST_EVENT_CODE is set to verify the setup).
 */
export type OrderResponse =
  | { ok: true; orderId: string; duplicate: boolean; test: boolean; lead: boolean }
  | { ok: false; error: 'not_configured' | 'rate_limited' | 'validation' | 'upstream' | 'invalid_json'; fields?: string[] }
