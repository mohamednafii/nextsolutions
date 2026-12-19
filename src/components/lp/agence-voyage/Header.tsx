'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { Arrow, LogoCompact } from '@/components/brand/Logo'
import { copy } from '@/content/lp/agence-voyage'
import { setOverlay } from './overlay'

/**
 * The main site's header (components/layout/Header.tsx, its dark "on Ink" state), rebuilt for this page:
 * this route has its own root layout without the site's Tailwind sheet, so the look lives in voyage.css (.lv-header*).
 * Same parts: compact logo, Manrope links with the drawn underline, reading-progress arrow, white CTA with the arrow,
 * two-line burger opening a full-screen menu. Same behaviour: hides on scroll down, returns on scroll up.
 * The page's own anchors stay; « Commander » is the CTA. No borders.
 */
export function Header() {
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const fillRef = useRef<SVGRectElement>(null)
  const lastY = useRef(0)
  const panelId = useId()
  const clipId = useId()

  const links = copy.nav.links.filter((l) => l.id !== 'commander')
  const order = copy.nav.links.find((l) => l.id === 'commander')

  // Hide on scroll down, show on scroll up; progress arrow fills bottom → top.
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const y = window.scrollY
      const max = document.documentElement.scrollHeight - window.innerHeight
      setScrolled(y > 8)
      if (Math.abs(y - lastY.current) > 6) {
        setHidden(y > lastY.current && y > 160)
        lastY.current = y
      }
      const p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0
      fillRef.current?.setAttribute('y', String(37 - 38 * p))
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  // Menu open: lock page scroll; Escape and a click outside close it and return focus to the toggle.
  useEffect(() => {
    setOverlay('menu', open)
    if (!open) return
    const root = document.documentElement
    const prev = root.style.overflow
    root.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
      }
    }
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node
      if (!panelRef.current?.contains(t) && !toggleRef.current?.contains(t)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      root.style.overflow = prev
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  useEffect(() => () => setOverlay('menu', false), [])

  const close = () => setOpen(false)

  return (
    <header className="lv-header" data-hidden={(hidden && !open) || undefined} data-scrolled={scrolled || undefined}>
      <div className="lv-header__bar">
        <Link href="/" prefetch={false} className="lv-header__logo" aria-label={copy.nav.home}>
          <LogoCompact variant="reversed" className="lv-header__logo-svg" />
        </Link>

        <nav className="lv-header__inline" aria-label={copy.nav.label}>
          <ul>
            {links.map((l) => (
              <li key={l.id}>
                <a href={`#${l.id}`}>
                  <span className="lv-draw">{l.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="lv-header__actions">
          {/* Reading progress: the arrow fills with blue from bottom to top */}
          <svg viewBox="37 -1 38 38" className="lv-header__progress" role="img" aria-label={copy.nav.progress}>
            <defs>
              <clipPath id={clipId}>
                <path d="M38 0h36v36L63 25V11H49z" />
              </clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              <rect x="37" y="-1" width="38" height="38" fill="#2A323B" />
              <rect ref={fillRef} x="37" y="37" width="38" height="38" fill="#0054DB" />
            </g>
          </svg>
          {order && (
            <a href={`#${order.id}`} className="lv-header__cta">
              {order.label}
              <Arrow tone="ink" className="lv-header__cta-arrow" />
            </a>
          )}
          <button
            ref={toggleRef}
            type="button"
            className="lv-header__toggle"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={open ? copy.nav.close : copy.nav.open}
            onClick={() => setOpen((o) => !o)}
          >
            <span className="lv-burger" data-open={open || undefined} aria-hidden="true">
              <span />
              <span />
            </span>
          </button>
        </div>
      </div>

      <div ref={panelRef} id={panelId} className="lv-menu" hidden={!open}>
        <nav aria-label={copy.nav.label} className="lv-menu__nav">
          <ul>
            {links.map((l) => (
              <li key={l.id}>
                <a href={`#${l.id}`} onClick={close}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          {order && (
            <a href={`#${order.id}`} className="lv-header__cta lv-menu__cta" onClick={close}>
              {order.label}
              <Arrow tone="ink" className="lv-header__cta-arrow" />
            </a>
          )}
        </nav>
      </div>
    </header>
  )
}
