/**
 * Meta (Facebook) tracking constants shared by the browser (Pixel) and the server (Conversions API),
 * so both sides describe the Lead the same way — a prerequisite for Meta to deduplicate them.
 */

/** Dataset / Pixel of NextSolutions. NEXT_PUBLIC_META_PIXEL_ID overrides it (e.g. a test dataset). */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID?.replace(/\D/g, '') || '1754972118892485'

/**
 * Name of the conversion sent by BOTH the browser Pixel (fbq('track', …, { eventID })) and the Conversions API
 * (event_name, event_id). Meta deduplicates only when the name AND the id are identical: one constant for both sides.
 */
export const META_LEAD_EVENT = 'Lead' as const

/**
 * Every event of the page that the browser Pixel sends AND mirrors to the server (Conversions API), with the same
 * event name and the same eventID / event_id so that Meta keeps one. The Lead is not in this list: the order route
 * sends it server side itself (with the hashed phone), so the mirror never sends a second server Lead.
 */
export const META_MIRRORED_EVENTS = {
  standard: ['PageView', 'ViewContent', 'InitiateCheckout', 'Contact'],
  custom: ['SectionView', 'ScrollDepth', 'TimeOnPage', 'CtaClick', 'FaqOpen', 'DemoOpen', 'FormError', 'FormBlocked'],
} as const
export type MirroredEvent =
  | (typeof META_MIRRORED_EVENTS.standard)[number]
  | (typeof META_MIRRORED_EVENTS.custom)[number]
export const isMirroredEvent = (name: string): name is MirroredEvent =>
  (META_MIRRORED_EVENTS.standard as readonly string[]).includes(name) ||
  (META_MIRRORED_EVENTS.custom as readonly string[]).includes(name)

/** Browser → server endpoint that relays the mirrored events to the Conversions API. */
export const META_EVENTS_ENDPOINT = '/api/lp/agence-voyage/events'

/** eventID / event_id format (also accepted from the order id). */
export const META_EVENT_ID = /^[A-Za-z0-9_-]{8,64}$/

/** Query parameter that marks a visit as a Meta setup check: /lp/agence-voyage?ns_meta_test=1 */
export const META_TEST_PARAM = 'ns_meta_test'

/** Parameters of ViewContent / InitiateCheckout / Lead. No personal data, ever. */
export const META_CONTENT = {
  content_name: 'Site agence de voyage V6',
  value: 2500,
  currency: 'MAD',
} as const
