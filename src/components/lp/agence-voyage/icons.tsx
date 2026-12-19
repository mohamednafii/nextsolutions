/** Line icons of the landing page (24px grid, currentColor). Decorative: always aria-hidden. */

type P = { className?: string }

export const ArrowRight = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
    <path d="M4 12h15M13 5.5l6.5 6.5-6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const ArrowUpRight = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
    <path d="M7 17L17 7M8.5 7H17v8.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const Chevron = ({ className, dir }: P & { dir: 'left' | 'right' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
    <path d={dir === 'left' ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const Check = ({ className }: P) => (
  <svg viewBox="0 0 18 18" className={className} aria-hidden="true" focusable="false">
    <circle cx="9" cy="9" r="9" fill="#143B33" />
    <path d="M5.2 9.3l2.5 2.4 5.1-5.3" fill="none" stroke="#2BC77A" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const Plus = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
    <path d="M4 12h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path className="lv-plus-v" d="M12 4v16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
)

export const Close = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
)

export const ZoomIn = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
    <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M15.5 15.5L20 20M8 10.5h5M10.5 8v5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
)

export const ZoomOut = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
    <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M15.5 15.5L20 20M8 10.5h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
)
