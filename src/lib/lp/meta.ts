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

/** Query parameter that marks a visit as a Meta setup check: /lp/agence-voyage?ns_meta_test=1 */
export const META_TEST_PARAM = 'ns_meta_test'

/** Parameters of ViewContent / InitiateCheckout / Lead. No personal data, ever. */
export const META_CONTENT = {
  content_name: 'Site agence de voyage V6',
  value: 2500,
  currency: 'MAD',
} as const
