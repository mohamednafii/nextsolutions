'use client'

import { useEffect } from 'react'

/**
 * Entrance reveal for the elements marked [data-rv] inside a section (no markup of its own,
 * no animation library). Progressive: the server HTML is fully visible; hidden states only apply
 * after this runs, only to elements still below the screen, and never with reduced motion.
 * CSS (voyage.css, "Engagements") holds the actual transitions.
 */
export function Reveal({ sectionId }: { sectionId: string }) {
  useEffect(() => {
    const section = document.getElementById(sectionId)
    if (!section || !('IntersectionObserver' in window)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const items = Array.from(section.querySelectorAll<HTMLElement>('[data-rv]'))
    const below = items.filter((el) => el.getBoundingClientRect().top > window.innerHeight)
    if (!below.length) return

    below.forEach((el) => (el.dataset.rv = 'wait'))
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          ;(e.target as HTMLElement).dataset.rv = 'in'
          io.unobserve(e.target)
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    )
    below.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [sectionId])

  return null
}
