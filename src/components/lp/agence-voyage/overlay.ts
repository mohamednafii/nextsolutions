'use client'

import { useSyncExternalStore } from 'react'

/**
 * Which overlays are open on the landing page (menu, demo preview, consent bar). The sticky order
 * bar hides while any of them is open, so nothing overlaps.
 */
const open = new Set<string>()
const listeners = new Set<() => void>()

export function setOverlay(name: string, isOpen: boolean) {
  const had = open.has(name)
  if (isOpen === had) return
  if (isOpen) open.add(name)
  else open.delete(name)
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useAnyOverlayOpen() {
  return useSyncExternalStore(subscribe, () => open.size > 0, () => false)
}
