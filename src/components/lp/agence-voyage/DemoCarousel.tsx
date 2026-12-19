'use client'

import Image from 'next/image'
import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { copy, type Demo } from '@/content/lp/agence-voyage'
import { ArrowUpRight, Chevron } from './icons'
import { DemoPreview } from './DemoPreview'
import { trackCustom } from './tracking'
import { lines } from './text'

const items = copy.demos.items as readonly Demo[]
const n = items.length
const d = copy.demos

/** Position of item i relative to the active one: -1 left, 0 centre, 1 right (wraps). */
const posOf = (i: number, active: number) => ((i - active + n + 1) % n + n) % n - 1

/**
 * Three demo cards: one centred, its neighbours dimmed, scaled and tilted, peeking from the edges.
 * Swipe (horizontal only — vertical page scroll stays native), ← → keys, buttons, dots, or a tap on a
 * side card. No autoplay. Side cards are hidden from assistive tech and the tab order.
 */
export function DemoCarousel() {
  const [active, setActive] = useState(0)
  const [drag, setDrag] = useState(0)
  const [preview, setPreview] = useState<Demo | null>(null)
  const gesture = useRef<{ id: number; x: number; y: number; axis: 'x' | 'y' | null; moved: boolean } | null>(null)
  // A swipe may be followed by a click (mouse) or not (touch): ignore clicks only briefly after it.
  const suppressClickUntil = useRef(0)
  const returnFocus = useRef<HTMLElement | null>(null)

  const go = useCallback((i: number) => setActive(((i % n) + n) % n), [])

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      go(active - 1)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      go(active + 1)
    }
  }

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: null, moved: false }
  }
  const onPointerMove = (e: PointerEvent) => {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (!g.axis && Math.hypot(dx, dy) > 8) {
      g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (g.axis === 'x') (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    }
    if (g.axis === 'x') {
      g.moved = true
      setDrag(Math.max(-160, Math.min(160, dx)))
    }
  }
  const endGesture = (e: PointerEvent) => {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    gesture.current = null
    if (g.axis === 'x') {
      const dx = e.clientX - g.x
      if (dx < -40) go(active + 1)
      else if (dx > 40) go(active - 1)
      if (g.moved) suppressClickUntil.current = performance.now() + 400
    }
    setDrag(0)
  }

  const openDemo = (demo: Demo, el: HTMLElement) => {
    returnFocus.current = el
    trackCustom('DemoOpen', { demo: demo.id })
    setPreview(demo)
  }

  return (
    <>
      <div
        className="lv-car"
        role="region"
        aria-roledescription="carrousel"
        aria-label={d.a11y.region}
        onKeyDown={onKeyDown}
      >
        <div
          className="lv-car__stage"
          data-dragging={drag !== 0 || undefined}
          style={{ ['--drag' as string]: `${drag}px` }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endGesture}
          onPointerCancel={endGesture}
        >
          {items.map((demo, i) => {
            const pos = posOf(i, active)
            const isActive = pos === 0
            return (
              <article
                key={demo.id}
                className="lv-card"
                data-pos={pos}
                role="group"
                aria-roledescription="diapositive"
                aria-label={`${d.a11y.slide(i + 1, n)} : ${demo.title}`}
                aria-hidden={!isActive || undefined}
                onClickCapture={(e) => {
                  if (performance.now() < suppressClickUntil.current) {
                    suppressClickUntil.current = 0
                    e.preventDefault()
                    e.stopPropagation()
                    return
                  }
                  if (!isActive) {
                    e.preventDefault()
                    e.stopPropagation()
                    go(i)
                  }
                }}
              >
                <div className="lv-card__media">
                  <Image
                    src={demo.image.src}
                    width={demo.image.width}
                    height={demo.image.height}
                    alt={isActive ? d.a11y.imageAlt(demo.title) : ''}
                    sizes="(min-width: 1024px) 316px, (min-width: 768px) 284px, 244px"
                    draggable={false}
                  />
                </div>
                <p className="lv-card__caption">{demo.caption}</p>
                <div className="lv-card__body">
                  <p className="lv-card__tag">{demo.tag}</p>
                  <h3 className="lv-card__title">{demo.title}</h3>
                  <p className="lv-card__desc">{lines(demo.description)}</p>
                  <p className="lv-card__status">
                    <span className="lv-dot" aria-hidden="true" />
                    {d.status}
                  </p>
                  {demo.url ? (
                    <a
                      className="lv-pill"
                      href={demo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      tabIndex={isActive ? undefined : -1}
                    >
                      {d.action}
                      <ArrowUpRight className="lv-pill__icon" />
                      <span className="lv-sr">{d.a11y.newTab}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="lv-pill"
                      tabIndex={isActive ? undefined : -1}
                      aria-haspopup="dialog"
                      onClick={(e) => openDemo(demo, e.currentTarget)}
                    >
                      {d.fallbackAction}
                      <ArrowUpRight className="lv-pill__icon" />
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>

        <div className="lv-car__controls">
          <button type="button" className="lv-round" aria-label={d.a11y.prev} onClick={() => go(active - 1)}>
            <Chevron dir="left" className="lv-round__icon" />
          </button>
          <div className="lv-dots">
            {items.map((demo, i) => (
              <button
                key={demo.id}
                type="button"
                className="lv-dots__dot"
                aria-label={d.a11y.goTo(demo.title)}
                aria-current={i === active ? 'true' : undefined}
                onClick={() => go(i)}
              />
            ))}
          </div>
          <button type="button" className="lv-round" aria-label={d.a11y.next} onClick={() => go(active + 1)}>
            <Chevron dir="right" className="lv-round__icon" />
          </button>
        </div>

        <p className="lv-sr" aria-live="polite" aria-atomic="true">
          {`${items[active].title}, ${d.a11y.slide(active + 1, n)}`}
        </p>
      </div>

      <DemoPreview
        demo={preview}
        onClose={() => {
          setPreview(null)
          // Focus goes back to the button that opened the preview.
          requestAnimationFrame(() => returnFocus.current?.focus())
        }}
      />
    </>
  )
}
