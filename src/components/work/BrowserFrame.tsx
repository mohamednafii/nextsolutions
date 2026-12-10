import type { ReactNode } from 'react'

/**
 * A quiet desktop browser window: three dots, an address pill, then the page.
 * `label` is what the address pill shows (the project's real domain when it has
 * one, otherwise its name — never an invented URL).
 */
export function BrowserFrame({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`bf ${className}`}>
      <div className="bf-bar" aria-hidden="true">
        <span className="bf-dots">
          <i />
          <i />
          <i />
        </span>
        <span className="bf-url">
          <svg viewBox="0 0 16 16">
            <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" />
            <path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" />
          </svg>
          {label}
        </span>
        <span className="bf-dots bf-dots-ghost">
          <i />
          <i />
          <i />
        </span>
      </div>
      <div className="bf-view">{children}</div>
    </div>
  )
}
