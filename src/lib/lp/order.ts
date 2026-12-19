import * as z from 'zod/mini'

/**
 * Order form of /lp/agence-voyage, shared by the form (client) and /api/lp/agence-voyage/order
 * (server). Messages are keys into copy.order.errors. zod/mini, like lib/lead.ts.
 */
export const languageValues = ['fr', 'en', 'es', 'ar'] as const
export const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const
export type UtmKey = (typeof utmKeys)[number]

/** Arabic-Indic (٠١٢…) and Persian (۰۱۲…) digits → ASCII, so a phone typed on an Arabic keyboard is accepted. */
export function asciiDigits(v: string): string {
  return v
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
}

/**
 * Canonical phone: Moroccan numbers as 0XXXXXXXXX or +212XXXXXXXXX, others as +<digits>.
 * Separators (spaces, non-breaking spaces, dots, dashes, parentheses, slashes) are removed, "00" → "+",
 * and the common Moroccan variants are folded in: 212 6… / 2120 6… (no +), +212 (0)6…, and 6… without the leading 0.
 */
export function normalizePhone(v: string): string {
  let c = asciiDigits(v).trim().replace(/[\s\u00A0\u202F.\-()/]/g, '')
  if (c.startsWith('00')) c = `+${c.slice(2)}`
  if (/^2120?[5-7]\d{8}$/.test(c)) c = `+${c}`
  if (/^\+2120[5-7]\d{8}$/.test(c)) c = `+212${c.slice(5)}`
  if (/^[5-7]\d{8}$/.test(c)) c = `0${c}`
  return c
}

/**
 * Moroccan national (06 12 34 56 78, 05…, 07…, or 6 12 34 56 78), Moroccan international (+212 6…, 00212 6…,
 * 212 6…, +212 (0)6…) and other international numbers (+33 6 12 34 56 78: 8 to 15 digits).
 */
export function isValidPhone(v: string): boolean {
  if (!/^[+\d\s\u00A0\u202F.\-()/]+$/.test(asciiDigits(v).trim())) return false
  const n = normalizePhone(v)
  if (/^0[5-7]\d{8}$/.test(n)) return true
  if (/^\+212[5-7]\d{8}$/.test(n)) return true
  return /^\+(?!212)[1-9]\d{7,14}$/.test(n)
}

/** What Meta wants for `ph` before hashing: digits only, with the country code (2126XXXXXXXX). */
export function metaPhoneDigits(raw: string): string | null {
  const n = normalizePhone(raw)
  if (/^0[5-7]\d{8}$/.test(n)) return `212${n.slice(1)}`
  const d = n.replace(/^\+/, '')
  return /^\d{8,15}$/.test(d) ? d : null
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
  /**
   * Honeypot: must stay empty. Deliberately NOT called "company": browsers autofill a field with that name
   * (organization), which silently dropped real orders. Filled → not forwarded, logged.
   */
  nsHp: z.optional(z.string().check(z.maxLength(500))),
})

/** What the browser posts: the form + an idempotency key + allowed UTM parameters. */
export const orderRequestSchema = z.object({
  ...orderSchema.shape,
  orderId: z.string().check(z.regex(/^[A-Za-z0-9-]{16,64}$/, 'orderId')),
  utm: z.optional(z.partialRecord(z.enum(utmKeys), z.string().check(z.maxLength(200)))),
  /** Meta click id from the landing URL (an ad-click identifier, not personal data). */
  fbclid: z.optional(z.string().check(z.maxLength(300))),
  /** Meta browser context. `consent: false` → nothing goes to Meta. */
  meta: z.optional(
    z.object({
      consent: z.boolean(),
      fbp: z.optional(z.string().check(z.maxLength(200))),
      fbc: z.optional(z.string().check(z.maxLength(200))),
      sourceUrl: z.optional(z.string().check(z.maxLength(500))),
      /** Setup check (?ns_meta_test=1): the order is marked test; its Lead uses META_TEST_EVENT_CODE, if set. */
      test: z.optional(z.boolean()),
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
