'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { copy, legal } from '@/content/lp/agence-voyage'
import { setOverlay } from './overlay'
import { CONSENT_EVENT, getConsent, loadPixel, PIXEL_ID, setConsent, type Consent as C } from './tracking'

const subscribe = (cb: () => void) => {
  window.addEventListener(CONSENT_EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(CONSENT_EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

/**
 * Consent for the Meta Pixel. Renders nothing at all unless NEXT_PUBLIC_META_PIXEL_ID is set.
 * Accept → pixel loads (PageView). Refuse → nothing is loaded. The choice is remembered.
 */
export function Consent() {
  const consent = useSyncExternalStore<C | 'unknown'>(subscribe, getConsent, () => 'unknown')

  useEffect(() => {
    if (PIXEL_ID && consent === 'granted') loadPixel()
  }, [consent])

  const show = !!PIXEL_ID && consent === null
  useEffect(() => {
    setOverlay('consent', show)
    return () => setOverlay('consent', false)
  }, [show])

  if (!show) return null
  return (
    <section className="lv-consent" aria-label={copy.consent.label}>
      <p>
        {copy.consent.text}{' '}
        <a href={legal.privacy}>{copy.consent.more}</a>
      </p>
      <div className="lv-consent__actions">
        <button type="button" className="lv-consent__btn" onClick={() => setConsent('denied')}>
          {copy.consent.refuse}
        </button>
        <button type="button" className="lv-consent__btn lv-consent__btn--primary" onClick={() => setConsent('granted')}>
          {copy.consent.accept}
        </button>
      </div>
    </section>
  )
}
