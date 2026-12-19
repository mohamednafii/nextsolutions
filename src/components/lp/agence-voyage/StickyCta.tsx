'use client'

import { useEffect, useState } from 'react'
import { copy } from '@/content/lp/agence-voyage'
import { useAnyOverlayOpen } from './overlay'
import { ArrowRight } from './icons'

/**
 * Mobile order bar (hidden from 768px by CSS). Shown only when:
 *  - the hero CTA has scrolled out above the screen,
 *  - no other order CTA ([data-order-cta]) is on screen,
 *  - the order section (#commander) has not been reached (hidden there and below),
 *  - no overlay is open (menu, preview, consent) and the visitor is not typing.
 * Never visible in the first screen.
 */
export function StickyCta() {
  const [heroPassed, setHeroPassed] = useState(false)
  const [ctaVisible, setCtaVisible] = useState(true)
  const [orderReached, setOrderReached] = useState(false)
  const [typing, setTyping] = useState(false)
  const overlay = useAnyOverlayOpen()

  useEffect(() => {
    const ctas = Array.from(document.querySelectorAll<HTMLElement>('[data-order-cta]'))
    const order = document.getElementById('commander')
    const visible = new Set<Element>()

    const ctaObserver = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target)
        else visible.delete(e.target)
        // Two hero CTAs exist (mobile / desktop layouts); only the rendered one counts.
        const isHero = (e.target as HTMLElement).dataset.orderCta === 'hero'
        if (isHero && e.boundingClientRect.width > 0) setHeroPassed(!e.isIntersecting && e.boundingClientRect.top < 0)
      }
      setCtaVisible(visible.size > 0)
    })
    ctas.forEach((el) => ctaObserver.observe(el))

    // "Reached" = the top of the order section is above the bottom of the screen.
    const orderObserver = new IntersectionObserver(([e]) => {
      setOrderReached(e.isIntersecting || e.boundingClientRect.top < 0)
    })
    if (order) orderObserver.observe(order)

    const isField = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.matches('input:not([type=checkbox]):not([type=radio]), textarea, select') || t.isContentEditable)
    const onFocusIn = (e: FocusEvent) => setTyping(isField(e.target))
    const onFocusOut = () => setTyping(false)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)

    return () => {
      ctaObserver.disconnect()
      orderObserver.disconnect()
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
    }
  }, [])

  const show = heroPassed && !ctaVisible && !orderReached && !overlay && !typing

  return (
    <div className="lv-sticky" data-show={show || undefined} aria-hidden={!show} inert={!show}>
      <a href="#commander" className="lv-btn lv-btn--sticky">
        {copy.sticky.label}
        <ArrowRight className="lv-btn__icon" />
      </a>
    </div>
  )
}
