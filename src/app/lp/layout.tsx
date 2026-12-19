import type { Viewport } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'

/**
 * Root layout for campaign landing pages (/lp/*). Separate from app/[lang]/layout.tsx on purpose:
 * no site header/footer, intro animation, Lenis or global stylesheet — each landing page brings its
 * own isolated styles. The proxy serves /lp/* as is (no /fr rewrite). Same local font files as the site.
 */
const manrope = localFont({
  src: [
    { path: '../../fonts/manrope-latin-700-normal.woff2', weight: '700' },
    { path: '../../fonts/manrope-latin-800-normal.woff2', weight: '800' },
  ],
  variable: '--font-manrope',
  display: 'swap',
  fallback: ['Helvetica Neue', 'Arial', 'sans-serif'],
})

const dmSans = localFont({
  src: [
    { path: '../../fonts/dm-sans-latin-400-normal.woff2', weight: '400' },
    { path: '../../fonts/dm-sans-latin-500-normal.woff2', weight: '500' },
    { path: '../../fonts/dm-sans-latin-600-normal.woff2', weight: '600' },
  ],
  variable: '--font-dm-sans',
  display: 'swap',
  fallback: ['Helvetica Neue', 'Arial', 'sans-serif'],
})

export const viewport: Viewport = {
  themeColor: '#111921',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function LandingLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`lv-html ${manrope.variable} ${dmSans.variable}`}>
      <body className="lv-body">{children}</body>
    </html>
  )
}
