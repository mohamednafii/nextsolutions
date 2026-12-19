/**
 * Meta (Facebook) tracking constants shared by the browser (Pixel) and the server (Conversions API),
 * so both sides describe the Lead the same way — a prerequisite for Meta to deduplicate them.
 */

/** Dataset / Pixel of NextSolutions. NEXT_PUBLIC_META_PIXEL_ID overrides it (e.g. a test dataset). */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID?.replace(/\D/g, '') || '1754972118892485'

/** Parameters of ViewContent / InitiateCheckout / Lead. No personal data, ever. */
export const META_CONTENT = {
  content_name: 'Site agence de voyage V6',
  value: 2500,
  currency: 'MAD',
} as const
