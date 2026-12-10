import type { Locale } from '@/lib/i18n'

/**
 * « Nos réalisations » (homepage chapter 04) — the projects of the centred
 * device carousel, in order. Section copy lives in the dictionaries
 * (home.realisations); this file only holds projects and their device renders.
 *
 * Every project is shown in the SAME laptop and phone (one geometry, one light):
 * generate the renders from a site's captures with
 *   python scripts/device-mockup.py <id> --desktop desktop.png [--mobile mobile.png]
 * which writes public/images/realisations/<id>-laptop.webp / -phone.webp.
 *
 * The live screens: `site` holds full-page captures of the same site (desktop
 * 829 px / mobile 440 px wide), rebuilt from its presentation videos with
 *   python scripts/video-fullpage.py <video> <out.png> <screen box…>
 * On hover the page scrolls on the laptop and phone screens; a click opens the
 * flat showcase (the same pages, no 3D). Render the device images from the top
 * of those captures (desktop 829×518, mobile 440×952) so the two always match.
 *
 * RULES
 *  - Only `published` projects with a laptop render are shown.
 *  - `href` is a real route of this site or a real external URL — never a placeholder.
 *  - Label studio work, concepts and unfinished projects as such (`tag`).
 */
type L10n = Record<Locale, string>

export type DeviceShot = { src: string; width: number; height: number }
export type Shot = DeviceShot

export type ShowcaseProject = {
  id: string
  published: boolean
  name: string
  category: L10n
  /** Accurate status shown next to the category. */
  tag?: 'studio' | 'concept' | 'inProgress'
  /** `work` (Réalisations page), `project:<slug>` (case study) or an https:// URL. Omit: shown without a link. */
  href?: 'work' | `project:${string}` | `https://${string}`
  laptop: DeviceShot | null
  /** Omit when the project has no mobile version (the laptop is then centred alone). */
  phone?: DeviceShot | null
  /** Full-page captures: scroll on the device screens (hover) and in the project showcase (click). */
  site?: { desktop: Shot; mobile?: Shot }
}

const laptop = (id: string): DeviceShot => ({ src: `/images/realisations/${id}-laptop.webp`, width: 1440, height: 905 })
const phone = (id: string): DeviceShot => ({ src: `/images/realisations/${id}-phone.webp`, width: 675, height: 1483 })
const page = (id: string, view: 'desktop' | 'mobile', height: number): Shot => ({
  src: `/images/realisations/${id}-${view}.webp`,
  width: view === 'desktop' ? 829 : 440,
  height,
})

export const projects: ShowcaseProject[] = [
  // Supplied on 2026-12-03 as presentation videos (desktop + mobile each); captures and renders rebuilt from them.
  // No public URL known yet: shown without a link (a click opens the showcase).
  {
    id: 'atlas-estates',
    published: true,
    name: 'Atlas Estates',
    category: { fr: 'Immobilier · Plateforme web', en: 'Real estate · Web platform' },
    laptop: laptop('atlas-estates'),
    phone: phone('atlas-estates'),
    site: { desktop: page('atlas-estates', 'desktop', 2402), mobile: page('atlas-estates', 'mobile', 6532) },
  },
  {
    id: 'zappstore',
    published: true,
    name: 'ZappStore',
    category: { fr: 'E-commerce · Boutique en ligne', en: 'E-commerce · Online store' },
    laptop: laptop('zappstore'),
    phone: phone('zappstore'),
    site: { desktop: page('zappstore', 'desktop', 3641), mobile: page('zappstore', 'mobile', 8034) },
  },
  {
    id: 'riad-les-palmiers',
    published: true,
    name: 'Riad Les Palmiers',
    category: { fr: 'Hôtellerie · Site de réservation', en: 'Hospitality · Booking website' },
    laptop: laptop('riad-les-palmiers'),
    phone: phone('riad-les-palmiers'),
    site: { desktop: page('riad-les-palmiers', 'desktop', 4430), mobile: page('riad-les-palmiers', 'mobile', 12533) },
  },
  // Live client sites added on 2026-12-09: full-page captures of the public sites (desktop 1440 px, mobile 390 px,
  // floating widgets hidden, the Google map pasted back in), renders from the top of the same captures.
  // The showcase links to the real site (« Visiter le site »).
  {
    id: 'horma-group',
    published: true,
    name: 'Horma Group',
    category: { fr: 'Import-export · Site institutionnel', en: 'Import & export · Corporate website' },
    href: 'https://hormagroup.com',
    // (Earlier v4 renders, 2026-11-22, kept on disk: horma-group-v4-laptop/-phone.webp.)
    laptop: laptop('horma-group'),
    phone: phone('horma-group'),
    site: { desktop: page('horma-group', 'desktop', 3834), mobile: page('horma-group', 'mobile', 11296) },
  },
  {
    id: 'salon-matelas-abtal',
    published: true,
    name: 'Abtal Maroc',
    category: { fr: 'Matelas & salons · E-commerce', en: 'Mattresses & furniture · E-commerce' },
    href: 'https://salonmatelasabtal.ma',
    laptop: laptop('salon-matelas-abtal'),
    phone: phone('salon-matelas-abtal'),
    site: { desktop: page('salon-matelas-abtal', 'desktop', 2409), mobile: page('salon-matelas-abtal', 'mobile', 6582) },
  },
  // Replaced by the projects above at the client's request (2026-12-03).
  // Client work supplied on 2026-11-22 (zaynaatlas.com live site; Dima Style is a Claude
  // Design project with no public URL yet).
  {
    id: 'zayna-atlas',
    published: false,
    name: 'Zayna Atlas',
    category: { fr: 'Cosmétique naturelle · E-commerce', en: 'Natural cosmetics · E-commerce' },
    href: 'https://zaynaatlas.com',
    laptop: laptop('zayna-atlas'),
    phone: phone('zayna-atlas'),
  },
  {
    id: 'dima-style',
    published: false,
    name: 'Dima Style',
    category: { fr: 'Mode · E-commerce', en: 'Fashion · E-commerce' },
    // No public URL yet: shown without a link.
    laptop: laptop('dima-style'),
    phone: phone('dima-style'),
  },
  {
    // Temporary content supplied by the client on 2026-11-22, replaced by the projects above.
    id: 'maison-des-amis',
    published: false,
    name: 'La Maison des Amis',
    category: { fr: 'Hôtellerie · Site web sur mesure', en: 'Hospitality · Custom website' },
    href: 'work',
    laptop: laptop('maison-des-amis'),
    phone: phone('maison-des-amis'),
  },
  {
    id: 'next-solutions',
    // Removed from the carousel at the client's request (2026-11-23).
    published: false,
    name: 'Next Solutions',
    category: { fr: 'Site web sur mesure', en: 'Custom website' },
    tag: 'studio',
    // One-page site for now: the case study page is not published, so no link.
    laptop: laptop('next-solutions'),
    phone: phone('next-solutions'),
  },
  {
    id: 'identite-next-solutions',
    // Removed from the carousel at the client's request (2026-11-22).
    published: false,
    name: 'Identité Next Solutions',
    category: { fr: 'Identité de marque', en: 'Brand identity' },
    tag: 'studio',
    href: 'project:identite-next-solutions',
    laptop: laptop('identite-next-solutions'),
  },
  // Reference slots — awaiting captures and confirmation (not shown until then).
  { id: 'sao-eleven', published: false, name: 'SAO Eleven', category: { fr: '', en: '' }, laptop: null },
  { id: 'vert-marine', published: false, name: 'Vert Marine', category: { fr: '', en: '' }, laptop: null },
  { id: 'traiteur', published: false, name: 'Traiteur', category: { fr: '', en: '' }, laptop: null },
  { id: 'awda', published: false, name: 'Awda', category: { fr: '', en: '' }, laptop: null },
]

export function getShowcase(): ShowcaseProject[] {
  return projects.filter((p) => p.published && p.laptop)
}
