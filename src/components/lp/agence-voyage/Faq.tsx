'use client'

import { useId, useState } from 'react'
import { copy } from '@/content/lp/agence-voyage'
import { Plus } from './icons'
import { trackCustom } from './tracking'

/** Accordion: each question is a button (aria-expanded) controlling its answer region. All closed at first. */
export function Faq() {
  const [open, setOpen] = useState<number | null>(null)
  const base = useId()
  return (
    <div className="lv-faq">
      {copy.faq.items.map(([q, a], i) => {
        const isOpen = open === i
        return (
          <div key={q} className="lv-faq__item" data-open={isOpen || undefined}>
            <h3 className="lv-faq__q">
              <button
                type="button"
                id={`${base}-q${i}`}
                aria-expanded={isOpen}
                aria-controls={`${base}-a${i}`}
                onClick={() => {
                  if (!isOpen) trackCustom('FaqOpen', { index: i + 1 })
                  setOpen(isOpen ? null : i)
                }}
              >
                <span>{q}</span>
                <Plus className="lv-faq__icon" />
              </button>
            </h3>
            <div id={`${base}-a${i}`} role="region" aria-labelledby={`${base}-q${i}`} className="lv-faq__a" hidden={!isOpen}>
              <p>{a}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
