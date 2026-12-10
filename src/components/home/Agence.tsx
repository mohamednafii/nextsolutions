'use client'

import Image from 'next/image'
import { useRef } from 'react'
import type { Dictionary } from '@/content'
import { gsap, useGSAP, FULL, whenNear } from '@/lib/gsap'
import { ChapterLabel } from '@/components/ui/ChapterLabel'
import { SplitTitle } from '@/components/motion/SplitTitle'

type G = Dictionary['home']['agence']

/** The brand symbol (same geometry as public/images/agence/n-fleche.svg), inlined so it can draw itself. */
const N_PATH = 'M5 82V23L45 73L91 6M75 6H91V22'

/**
 * Section 06 — « Le N, c’est « next ». La flèche monte. »
 * The agency as an agency (no people, no internal structure), after the
 * client's mock-up maquette-agence.png: title + lead, then three columns
 * (≈47 / 21 / 32 %) — the Casablanca studio photo, the hand-drawn arrow
 * photo at the same height, and the symbol with its three captions — then
 * a hairline and four facts. No buttons, no shadows, no gradients.
 *
 * Motion (once, on entry): the title rises out of its line masks, the two
 * photos open with a vertical clip, the symbol draws itself (the N, then the
 * arrow: the transition tells the logo's story), the captions and facts
 * follow. Reduced motion and no-JS: everything is simply there.
 */
export function Agence({ g }: { g: G }) {
  const ref = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(FULL, () =>
        whenNear(ref.current!, () => {
          const root = ref.current!
          gsap.from(root.querySelector('[data-ag-lead]'), {
            y: 18,
            autoAlpha: 0,
            duration: 0.9,
            ease: 'ascent',
            scrollTrigger: { trigger: root.querySelector('[data-ag-lead]'), start: 'top 88%', once: true },
          })

          const body = root.querySelector('[data-ag-body]')
          const tl = gsap.timeline({ scrollTrigger: { trigger: body, start: 'top 78%', once: true } })
          tl.fromTo(
            root.querySelectorAll('[data-ag-photo]'),
            { clipPath: 'inset(100% 0% 0% 0% round 14px)' },
            { clipPath: 'inset(0% 0% 0% 0% round 14px)', duration: 1.2, stagger: 0.14, ease: 'ascent', clearProps: 'clipPath' },
          )
            .from(root.querySelectorAll('[data-ag-photo] img'), { scale: 1.06, duration: 1.6, stagger: 0.14, ease: 'ascent', clearProps: 'transform' }, 0)
            .fromTo(
              root.querySelector('[data-ag-path]'),
              { strokeDashoffset: 1 },
              { strokeDashoffset: 0, duration: 1.3, ease: 'power2.inOut' },
              0.35,
            )
            .from(root.querySelectorAll('[data-ag-cap]'), { y: 14, autoAlpha: 0, duration: 0.8, stagger: 0.1, ease: 'ascent' }, 0.7)

          gsap.from(root.querySelectorAll('[data-ag-fact]'), {
            y: 10,
            autoAlpha: 0,
            duration: 0.7,
            stagger: 0.07,
            ease: 'ascent',
            scrollTrigger: { trigger: root.querySelector('[data-ag-facts]'), start: 'top 92%', once: true },
          })
        }),
      )
      return () => mm.revert()
    },
    { scope: ref },
  )

  return (
    <section ref={ref} id="agence" aria-labelledby="ag-title" className="ag">
      <div className="shell">
        <header className="ag-head">
          <div>
            <ChapterLabel n="06" label={g.label} />
            <SplitTitle id="ag-title" className="t-display mt-6 md:mt-8">
              {g.title[0]}
              <br />
              <span className="text-blue">{g.title[1]}</span>
            </SplitTitle>
          </div>
          <p data-ag-lead className="ag-lead">
            {g.lead}
          </p>
        </header>

        <div data-ag-body className="ag-body">
          <figure data-ag-photo className="ag-photo ag-photo-wide">
            <Image
              src="/images/agence/atelier-casablanca.webp"
              width={717}
              height={437}
              alt={g.photos.studio}
              sizes="(min-width: 1024px) 44vw, 68vw"
              className="ag-img"
            />
          </figure>
          <figure data-ag-photo className="ag-photo ag-photo-tall">
            <Image
              src="/images/agence/croquis-fleche.webp"
              width={305}
              height={437}
              alt={g.photos.sketch}
              sizes="(min-width: 1024px) 20vw, 32vw"
              className="ag-img"
            />
          </figure>

          <div className="ag-symbol">
            <svg className="ag-n" viewBox="0 0 96 88" aria-hidden="true">
              <path data-ag-path d={N_PATH} pathLength={1} />
            </svg>
            <ul className="ag-caps">
              {g.captions.map((c) => (
                <li key={c.term} data-ag-cap>
                  <strong>{c.term}</strong> — {c.text}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <ul data-ag-facts className="ag-facts">
          {g.facts.map((f) => (
            <li key={f} data-ag-fact>
              {f}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
