import { createSign } from 'node:crypto'

/**
 * Writes the orders of /lp/agence-voyage into a Google Sheet through the Google Sheets API, with a
 * service account (server only; nothing here ever reaches the browser).
 *
 *   GOOGLE_SHEETS_ID                 required — the id in the sheet's URL (…/spreadsheets/d/<ID>/edit)
 *   GOOGLE_SERVICE_ACCOUNT_EMAIL     required — client_email of the service-account JSON key
 *   GOOGLE_PRIVATE_KEY               required — private_key of that JSON key (keep the \n sequences, quotes optional)
 *   GOOGLE_SHEETS_TAB                optional — tab name, default « Commandes »
 *
 * The sheet must be shared with the service-account email as « Editor ». No dependency: the OAuth JWT
 * is signed with node:crypto and the API is called with fetch.
 *
 * Columns (row 1 = headers, already in the sheet):
 *   A Reçue le · B Statut · C Nom · D Agence · E Ville · F Téléphone · G Email · H Langues · I Prix (MAD) ·
 *   J Paiement · K CGV acceptées · L Test · M–Q utm_* · R N° de commande · S Notes · T fbclid
 * Values are written RAW (never parsed): « =1+1 » stays text, « +212… » stays a phone number as text.
 * Writing is idempotent: an order id already present in column R is not appended a second time.
 */

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets'
const TOKEN_URI = process.env.GOOGLE_TOKEN_URI || 'https://oauth2.googleapis.com/token' // override: tests only
const API = (process.env.GOOGLE_SHEETS_API_URL || 'https://sheets.googleapis.com').replace(/\/$/, '') // override: tests only
const LANGUAGES: Record<string, string> = { fr: 'Français', en: 'Anglais', es: 'Espagnol', ar: 'Arabe' }

export type SheetConfig = { sheetId: string; email: string; privateKey: string; tab: string }

/** Reads the configuration; null when any required variable is missing (the sheet is then simply not used). */
export function sheetConfig(): SheetConfig | null {
  const sheetId = process.env.GOOGLE_SHEETS_ID?.trim()
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim()
  let key = process.env.GOOGLE_PRIVATE_KEY?.trim() ?? ''
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) key = key.slice(1, -1)
  key = key.replace(/\\n/g, '\n')
  if (!sheetId || !email || !key.includes('BEGIN PRIVATE KEY')) return null
  return { sheetId, email, privateKey: key, tab: process.env.GOOGLE_SHEETS_TAB?.trim() || 'Commandes' }
}

const b64url = (v: string | Buffer) => Buffer.from(v).toString('base64url')

let cached: { token: string; exp: number; for: string } | null = null

async function accessToken(cfg: SheetConfig): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  if (cached && cached.for === cfg.email && cached.exp - 60 > now) return cached.token
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claims = b64url(JSON.stringify({ iss: cfg.email, scope: SCOPE, aud: TOKEN_URI, iat: now, exp: now + 3600 }))
  const signature = createSign('RSA-SHA256').update(`${header}.${claims}`).sign(cfg.privateKey).toString('base64url')
  const res = await fetch(TOKEN_URI, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${header}.${claims}.${signature}` }),
    signal: AbortSignal.timeout(8_000),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`token endpoint ${res.status}`)
  const json = (await res.json()) as { access_token?: string; expires_in?: number }
  if (!json.access_token) throw new Error('token endpoint: no access_token')
  cached = { token: json.access_token, exp: now + (json.expires_in ?? 3600), for: cfg.email }
  return json.access_token
}

/** Date → Google Sheets serial number, in Morocco's local time (column A is formatted dd/MM/yyyy HH:mm). */
export function sheetsSerial(date: Date): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Casablanca', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(date)
      .map((x) => [x.type, x.value]),
  )
  const localAsUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second)
  return localAsUtc / 86_400_000 + 25569 // 1970-01-01 = 25569 in Sheets
}

export type OrderRow = {
  orderId: string
  receivedAt: string
  name: string
  agency?: string
  city: string
  phone: string
  email?: string
  languages: string[]
  priceMAD: number
  paymentMethod: string
  termsAccepted: boolean
  test: boolean
  fbclid?: string
  utm: Partial<Record<'utm_source' | 'utm_medium' | 'utm_campaign' | 'utm_content' | 'utm_term', string>>
}

const cell = (v: unknown, max = 300) => (v === null || v === undefined ? '' : String(v).trim().slice(0, max))

export function toRow(o: OrderRow): (string | number)[] {
  const d = new Date(o.receivedAt)
  return [
    sheetsSerial(Number.isNaN(d.getTime()) ? new Date() : d), //            A Reçue le
    'Nouvelle', //                                                           B Statut
    cell(o.name, 120), //                                                    C
    cell(o.agency, 160), //                                                  D (optional)
    cell(o.city, 80), //                                                     E
    cell(o.phone, 30), //                                                    F
    cell(o.email, 200), //                                                   G (optional)
    o.languages.map((l) => LANGUAGES[l] ?? cell(l, 20)).join(', '), //       H
    o.priceMAD, //                                                           I
    o.paymentMethod === 'virement-bancaire' ? 'Virement bancaire' : cell(o.paymentMethod, 40), // J
    o.termsAccepted ? 'OUI' : 'NON', //                                      K
    o.test ? 'OUI' : 'NON', //                                               L
    cell(o.utm.utm_source, 200), //                                          M
    cell(o.utm.utm_medium, 200),
    cell(o.utm.utm_campaign, 200),
    cell(o.utm.utm_content, 200),
    cell(o.utm.utm_term, 200), //                                            Q
    cell(o.orderId, 64), //                                                  R N° de commande
    '', //                                                                   S Notes
    cell(o.fbclid, 300), //                                                  T fbclid
  ]
}

const a1 = (tab: string, range: string) => encodeURIComponent(`'${tab.replace(/'/g, "''")}'!${range}`)

/** Appends the order unless its id is already in column R. Resolves only when Google confirmed the write. */
export async function appendOrder(cfg: SheetConfig, order: OrderRow): Promise<{ duplicate: boolean }> {
  const token = await accessToken(cfg)
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const base = `${API}/v4/spreadsheets/${encodeURIComponent(cfg.sheetId)}/values`

  const existing = await fetch(`${base}/${a1(cfg.tab, 'R2:R')}`, { headers, signal: AbortSignal.timeout(8_000), cache: 'no-store' })
  if (!existing.ok) throw new Error(`sheets read ${existing.status}`)
  const ids = ((await existing.json()) as { values?: string[][] }).values ?? []
  if (ids.some((r) => r[0] === order.orderId)) return { duplicate: true }

  const res = await fetch(`${base}/${a1(cfg.tab, 'A:T')}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ majorDimension: 'ROWS', values: [toRow(order)] }),
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`sheets append ${res.status}`)
  return { duplicate: false }
}
