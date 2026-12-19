'use client'

import { useEffect } from 'react'
import { META_CONTENT } from '@/lib/lp/meta'
import { CONSENT_EVENT, captureFbclid, captureUtm, getConsent, track, trackCustom, trackOnce } from './tracking'

const SECTIONS = ['demos', 'inclus', 'engagements', 'commander', 'faq'] as const
const DEPTHS = [25, 50, 75, 100]
const TIMES = [30, 60]
const CONTACT = 'a[href*="wa.me"], a[href*="api.whatsapp.com"], a[href*="whatsapp.com/send"], a[href^="tel:"], a[href^="mailto:"]'

/**
 * Meta events of the page (browser side). Renders nothing. Every event needs the visitor's consent (see tracking.ts).
 *
 *  Standard: ViewContent (once: order section seen, or 15 s on the page) · InitiateCheckout (once: first time the
 *            order form is used) · Contact (click on a WhatsApp / tel: / mailto: link). Lead + PageView: tracking.ts.
 *  Custom:   CtaClick {location} · SectionView {section} · ScrollDepth {percent} · TimeOnPage {seconds} — each once
 *            per visit. DemoOpen / FaqOpen / FormError are fired by their own components.
 *  No personal data in any parameter.
 */
export function MetaEvents() {
  useEffect(() => {
    captureUtm()
    captureFbclid()

    // ── ViewContent: the order section is visible, or 15 s on the page. Kept pending until consent allows it. ──
    let viewed = false
    const viewContent = () => {
      if (!viewed) return
      trackOnce('ViewContent', () => track('ViewContent', { ...META_CONTENT }))
    }
    const markViewed = () => {
      viewed = true
      viewContent()
    }
    const timer = window.setTimeout(markViewed, 15_000)
    window.addEventListener(CONSENT_EVENT, viewContent)

    // ── Sections: SectionView once each; #commander also counts as ViewContent. ──
    const seen = new Set<string>()
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const id = e.target.id
          io.unobserve(e.target)
          if (id === 'commander') markViewed()
          if (!seen.has(id) && trackCustom('SectionView', { section: id })) seen.add(id)
        }
      },
      { threshold: 0.35 },
    )
    for (const id of SECTIONS) {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    }

    // ── Scroll depth ──
    const depthDone = new Set<number>()
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const doc = document.documentElement
        const max = doc.scrollHeight - window.innerHeight
        if (max <= 0) return
        const pct = Math.min(100, Math.round((window.scrollY / max) * 100))
        for (const d of DEPTHS) {
          if (pct >= d && !depthDone.has(d) && trackCustom('ScrollDepth', { percent: d })) depthDone.add(d)
        }
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })

    // ── Time on page (visible time only) ──
    let visibleSeconds = 0
    const timeDone = new Set<number>()
    const tick = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      visibleSeconds += 1
      for (const t of TIMES) {
        if (visibleSeconds >= t && !timeDone.has(t) && trackCustom('TimeOnPage', { seconds: t })) timeDone.add(t)
      }
    }, 1000)

    // ── Clicks: CTA to the order section, contact links ──
    const onClick = (ev: MouseEvent) => {
      const target = ev.target instanceof Element ? ev.target : null
      if (!target) return
      const contact = target.closest<HTMLAnchorElement>(CONTACT)
      if (contact) {
        const href = contact.getAttribute('href') ?? ''
        const channel = href.startsWith('tel:') ? 'phone' : href.startsWith('mailto:') ? 'email' : 'whatsapp'
        track('Contact', { content_name: META_CONTENT.content_name, channel })
        return
      }
      const cta = target.closest<HTMLAnchorElement>('a[href="#commander"]')
      if (cta) {
        const where = cta.closest('.lv-header, .lv-menu')
          ? 'header'
          : cta.closest('.lv-sticky')
            ? 'sticky'
            : cta.dataset.orderCta === 'hero'
              ? 'hero'
              : (cta.closest('section[id]')?.id ?? 'page')
        trackCustom('CtaClick', { location: where })
      }
    }
    document.addEventListener('click', onClick)

    // ── InitiateCheckout: first time the order form is used (focus or change), once per visit ──
    const onFormUse = (ev: Event) => {
      if (ev.target instanceof Element && ev.target.closest('.lv-form')) {
        trackOnce('InitiateCheckout', () => track('InitiateCheckout', { ...META_CONTENT }))
      }
    }
    document.addEventListener('focusin', onFormUse)
    document.addEventListener('input', onFormUse)

    // Consent accepted later in the visit: the Pixel loads (PageView) from Consent.tsx; a returning visitor who already
    // accepted is handled here.
    if (getConsent() === 'granted') viewContent()

    return () => {
      window.clearTimeout(timer)
      window.clearInterval(tick)
      window.removeEventListener(CONSENT_EVENT, viewContent)
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('click', onClick)
      document.removeEventListener('focusin', onFormUse)
      document.removeEventListener('input', onFormUse)
      if (raf) cancelAnimationFrame(raf)
      io.disconnect()
    }
  }, [])

  return null
}
