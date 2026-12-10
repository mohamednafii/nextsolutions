'use client'

import { useEffect, useRef } from 'react'
import type { Shot } from '@/content/showcase'
import { ScrollPreview } from './ScrollPreview'

type P = [number, number]
type Geo = {
  /** Size of the device render (px of the webp). */
  render: P
  /** Screen corners in the render: TL, TR, BR, BL. */
  quad: [P, P, P, P]
  /** Size of the capture mapped on the screen by scripts/device-mockup.py. */
  cap: P
  /** Status-bar band at the top of the screen (capture px) left to the render (phone). */
  top: number
  /** Corner radii of the live layer, in capture px. */
  radius: string
}

/**
 * Screen geometry of the shared laptop and phone renders — the same numbers as
 * scripts/device-mockup.py (LAPTOP / PHONE quads minus the trim offset, capture
 * sizes and radius / status-bar ratios). Keep both in sync.
 */
export const LAPTOP: Geo = { render: [1440, 905], quad: [[492, 104], [1414, 34], [1302, 707], [344, 659]], cap: [829, 518], top: 0, radius: '10px' }
export const PHONE: Geo = { render: [675, 1483], quad: [[67, 12], [634, 97], [657, 1434], [67, 1449]], cap: [440, 952], top: 57, radius: '0 0 57px 57px' }

/** 3×3 homography (row-major) mapping the 4 `src` points onto the 4 `dst` points. */
function homography(src: P[], dst: P[]): number[] {
  const a: number[][] = []
  src.forEach(([x, y], i) => {
    const [u, v] = dst[i]
    a.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u])
    a.push([0, 0, 0, x, y, 1, -v * x, -v * y, v])
  })
  // Gaussian elimination on the 8×9 augmented matrix.
  for (let c = 0; c < 8; c++) {
    let p = c
    for (let r = c + 1; r < 8; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r
    ;[a[c], a[p]] = [a[p], a[c]]
    for (let r = 0; r < 8; r++) {
      if (r === c) continue
      const f = a[r][c] / a[c][c]
      for (let k = c; k < 9; k++) a[r][k] -= f * a[c][k]
    }
  }
  const h = a.map((row, i) => row[8] / row[i])
  return [...h, 1]
}

/** CSS matrix3d placing a layer of the capture (below the status band) on the render's screen, in render px. */
function matrixOf(g: Geo): string {
  const [w, h] = g.cap
  const [a, b, c, d, e, f, gg, hh, i] = homography(
    [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ],
    g.quad,
  )
  // Layer y=0 is capture y=top: compose with a translation (0, top).
  const t = g.top
  const m = [a, b, c + b * t, d, e, f + e * t, gg, hh, i + hh * t]
  // matrix3d is column-major: (m00 m10 0 m20, m01 m11 0 m21, 0 0 1 0, m02 m12 0 m22)
  return `matrix3d(${m[0]},${m[3]},0,${m[6]},${m[1]},${m[4]},0,${m[7]},0,0,1,0,${m[2]},${m[5]},0,${m[8]})`
}
const MATRIX = new Map<Geo, string>()
const matrix = (g: Geo) => MATRIX.get(g) ?? (MATRIX.set(g, matrixOf(g)), MATRIX.get(g)!)

/**
 * The real website, live on a device render's screen: a layer the size of
 * the capture, projected onto the screen quad (matrix3d), showing the full
 * page; while `playing` it scrolls (ScrollPreview). At rest it shows the top of
 * the page, i.e. exactly what the render shows underneath, so it can load late
 * without a visible change. Sits inside the render's box; no pointer events.
 */
export function LiveScreen({ geo, page, playing }: { geo: Geo; page: Shot; playing: boolean }) {
  const box = useRef<HTMLDivElement>(null)

  // Render px → box px.
  useEffect(() => {
    const el = box.current!
    const ro = new ResizeObserver(() => el.style.setProperty('--ls-s', String(el.offsetWidth / geo.render[0])))
    ro.observe(el)
    return () => ro.disconnect()
  }, [geo])

  return (
    <div ref={box} className="ls" aria-hidden="true">
      <div className="ls-layer" style={{ width: geo.cap[0], height: geo.cap[1] - geo.top, borderRadius: geo.radius, transform: `scale(var(--ls-s, 0)) ${matrix(geo)}` }}>
        <ScrollPreview shot={page} alt="" playing={playing} sizes={`${geo.cap[0]}px`} className="sp-fill" />
      </div>
    </div>
  )
}
