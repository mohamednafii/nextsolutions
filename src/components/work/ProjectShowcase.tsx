'use client'

import { useEffect, useRef, useState } from 'react'
import type { Dictionary } from '@/content'
import type { Locale } from '@/lib/i18n'
import type { ShowcaseProject } from '@/content/showcase'
import { BrowserFrame } from './BrowserFrame'
import { ScrollPreview } from './ScrollPreview'

type R = Dictionary['home']['realisations']

/** Address shown in the browser bar: the real domain when the site is public, its name otherwise. */
const addressOf = (p: ShowcaseProject) => (p.href?.startsWith('https://') ? p.href.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '') : p.name)

/**
 * The project showcase, in a modal <dialog> (focus trapped, Esc or a click
 * beside it closes, focus returns to the carousel): the site itself, flat, no
 * 3D — a desktop browser window and, beside it, a phone screen, both scrolling
 * slowly through the whole page like a film. Pause / play button. Reduced
 * motion: no autoplay, both screens scroll by hand.
 */
export function ProjectShowcase({ project, r, locale, onClose }: { project: ShowcaseProject | null; r: R; locale: Locale; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)

  // Open / close the native dialog with the selected project; freeze the page scroll meanwhile.
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (project) {
      if (!d.open) d.showModal()
      document.documentElement.classList.add('ws-lock')
      window.dispatchEvent(new Event('ns:scroll-lock'))
    } else if (d.open) {
      d.close()
    }
  }, [project])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    const closed = () => {
      document.documentElement.classList.remove('ws-lock')
      window.dispatchEvent(new Event('ns:scroll-unlock'))
      onClose()
    }
    d.addEventListener('close', closed)
    return () => d.removeEventListener('close', closed)
  }, [onClose])

  return (
    <dialog
      ref={ref}
      className="ws"
      aria-labelledby="ws-title"
      data-lenis-prevent
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close()
      }}
    >
      {project?.site && <Body key={project.id} p={project} r={r} locale={locale} close={() => ref.current?.close()} />}
    </dialog>
  )
}

/** Panel content; keyed by project so each one starts playing from the top. */
function Body({ p, r, locale, close }: { p: ShowcaseProject; r: R; locale: Locale; close: () => void }) {
  const [playing, setPlaying] = useState(true)
  const site = p.site!

  return (
    <div className="ws-panel">
      <header className="ws-head">
        <div className="min-w-0">
          <p className="ws-cat t-overline">
            {p.category[locale]}
            {p.tag && <span className="text-blue"> · {r.tags[p.tag]}</span>}
          </p>
          <h2 id="ws-title" className="ws-title">
            {p.name}
          </h2>
        </div>
        <button type="button" className="ws-close" aria-label={r.close} onClick={close}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M5 5l10 10M15 5 5 15" />
          </svg>
        </button>
      </header>

      <div className={`ws-stage ${site.mobile ? '' : 'no-phone'}`}>
        <BrowserFrame label={addressOf(p)} className="ws-desktop">
          <ScrollPreview shot={site.desktop} alt={`${r.captureOf} ${p.name} — ${r.desktop}`} playing={playing} sizes="(min-width: 1024px) 760px, 92vw" className="ws-sp" />
        </BrowserFrame>
        {site.mobile && (
          <div className="ws-phone">
            <ScrollPreview shot={site.mobile} alt={`${r.captureOf} ${p.name} — ${r.mobile}`} playing={playing} sizes="300px" className="ws-sp ws-sp-phone" />
          </div>
        )}
      </div>

      <div className="ws-foot">
        <button type="button" className="ws-toggle" aria-pressed={!playing} onClick={() => setPlaying((v) => !v)}>
          <span className="ws-toggle-orb" aria-hidden="true">
            {playing ? (
              <svg viewBox="0 0 20 20">
                <path d="M7.5 5v10M12.5 5v10" />
              </svg>
            ) : (
              <svg viewBox="0 0 20 20">
                <path d="M7 4.8v10.4L15.5 10z" className="ws-fill" />
              </svg>
            )}
          </span>
          {playing ? r.pauseSite : r.playSite}
        </button>
        {p.href?.startsWith('https://') && (
          <a href={p.href} target="_blank" rel="noopener noreferrer" className="ws-visit link-draw">
            {r.visit} ↗
          </a>
        )}
      </div>
    </div>
  )
}
