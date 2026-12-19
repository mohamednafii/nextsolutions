'use client'

import { useEffect, useRef, useState } from 'react'
import { copy, type Demo } from '@/content/lp/agence-voyage'
import { setOverlay } from './overlay'
import { Close, ZoomIn, ZoomOut } from './icons'

const p = copy.demos.preview

/**
 * Full-resolution preview of a demo homepage (used while a demo has no public URL).
 * Native modal <dialog>: focus stays inside, Escape closes, the page behind is inert.
 * Zoom: fit to the screen ↔ actual pixels (scrollable). Focus returns to the opener (parent).
 */
export function DemoPreview({ demo, onClose }: { demo: Demo | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [zoomed, setZoomed] = useState(false)

  useEffect(() => {
    const dlg = ref.current
    if (!dlg) return
    if (demo && !dlg.open) {
      dlg.showModal()
      setOverlay('preview', true)
    } else if (!demo && dlg.open) {
      dlg.close()
    }
  }, [demo])

  useEffect(() => () => setOverlay('preview', false), [])

  return (
    <dialog
      ref={ref}
      className="lv-preview"
      aria-label={demo ? p.label(demo.title) : undefined}
      onClose={() => {
        setZoomed(false)
        setOverlay('preview', false)
        onClose()
      }}
      onClick={(e) => {
        // Click on the backdrop (the dialog box itself, outside the panel) closes.
        if (e.target === e.currentTarget) ref.current?.close()
      }}
    >
      {demo && (
        <div className="lv-preview__panel">
          <div className="lv-preview__bar">
            <div className="lv-preview__heading">
              <p className="lv-preview__title">{demo.title}</p>
              <p className="lv-preview__note">{p.note}</p>
            </div>
            <button
              type="button"
              className="lv-iconbtn"
              aria-pressed={zoomed}
              aria-label={zoomed ? p.zoomOut : p.zoomIn}
              onClick={() => setZoomed((z) => !z)}
            >
              {zoomed ? <ZoomOut className="lv-iconbtn__icon" /> : <ZoomIn className="lv-iconbtn__icon" />}
            </button>
            <button type="button" className="lv-iconbtn" aria-label={p.close} onClick={() => ref.current?.close()} autoFocus>
              <Close className="lv-iconbtn__icon" />
            </button>
          </div>
          <div className="lv-preview__viewport" data-zoomed={zoomed || undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the original full-resolution master, on purpose */}
            <img
              src={demo.image.src}
              width={demo.image.width}
              height={demo.image.height}
              alt={copy.demos.a11y.imageAlt(demo.title)}
              onClick={() => setZoomed((z) => !z)}
            />
          </div>
        </div>
      )}
    </dialog>
  )
}
