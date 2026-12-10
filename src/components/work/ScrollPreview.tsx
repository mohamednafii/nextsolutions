'use client'

import Image from 'next/image'
import { useEffect, useRef } from 'react'
import { gsap, useGSAP, FULL } from '@/lib/gsap'
import type { Shot } from '@/content/showcase'

/** Scroll speed of the preview, in CSS pixels per second (a natural, unhurried scroll). */
const SPEED = 80

/**
 * A full-page capture inside a fixed viewport. While `playing`, the page
 * scrolls slowly from top to bottom, holds, glides back to the top and starts
 * again; when `playing` turns off it eases to a stop where it is (and resumes
 * from there). Reduced motion: the top of the page, still.
 */
export function ScrollPreview({ shot, alt, playing, sizes, className = '' }: { shot: Shot; alt: string; playing: boolean; sizes: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const tl = useRef<gsap.core.Timeline | null>(null)
  const want = useRef(playing)

  const drive = (on: boolean) => {
    const t = tl.current
    if (!t) return
    gsap.killTweensOf(t)
    if (on) {
      if (t.paused()) t.timeScale(0).play()
      gsap.to(t, { timeScale: 1, duration: 1, ease: 'power2.out' })
    } else {
      gsap.to(t, { timeScale: 0, duration: 0.9, ease: 'power2.out', onComplete: () => void t.pause() })
    }
  }

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(FULL, () => {
        const build = () => {
          const b = box.current
          const p = page.current
          if (!b || !p) return
          const dist = p.offsetHeight - b.offsetHeight
          const progress = tl.current?.progress() ?? 0
          tl.current?.kill()
          tl.current = null
          gsap.set(p, { y: 0 })
          if (dist <= 4) return
          const down = gsap.utils.clamp(8, 60, dist / SPEED)
          const t = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 1.2 })
          t.to(p, { y: -dist, duration: down, ease: 'sine.inOut' }, 0.6).to(p, { y: 0, duration: gsap.utils.clamp(2, 3.4, down * 0.08), ease: 'power3.inOut' }, '+=1.8')
          t.progress(progress)
          tl.current = t
          if (want.current) drive(true)
        }
        build()
        const ro = new ResizeObserver(build)
        ro.observe(box.current!)
        ro.observe(page.current!)
        return () => {
          ro.disconnect()
          if (tl.current) gsap.killTweensOf(tl.current)
          tl.current?.kill()
          tl.current = null
          gsap.set(page.current, { clearProps: 'transform' })
        }
      })
      return () => mm.revert()
    },
    { scope: box },
  )

  useEffect(() => {
    want.current = playing
    drive(playing)
  }, [playing])

  return (
    <div ref={box} className={`sp ${className}`}>
      <div ref={page} className="sp-page">
        <Image src={shot.src} width={shot.width} height={shot.height} alt={alt} sizes={sizes} unoptimized draggable={false} className="sp-img" />
      </div>
    </div>
  )
}
