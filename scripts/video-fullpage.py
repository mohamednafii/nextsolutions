"""Full-page capture from a device-mockup scroll video (used for the Réalisations section).

The presentation videos (1080x1350) show a site scrolling inside a laptop or a phone. This rebuilds the whole page:
it crops the screen, finds the scroll offset between consecutive frames, and keeps each row the first time it
enters the bottom of the screen (sticky headers never smear the page).

  python scripts/video-fullpage.py video.mp4 out.png x0 x1 y0 y1 [band_top band_bottom]

Geometry of the Next Solutions videos:  laptop  125 955 276 792 22 516   ·   phone  320 760 264 1192 0 890
Then export to public/images/realisations/<id>-desktop.webp / -mobile.webp (WebP q84) and set the height in content/showcase.ts.
"""
import subprocess, sys, numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
x0, x1, y0, y1 = map(int, sys.argv[3:7])
W, H = x1 - x0, y1 - y0
bt = int(sys.argv[7]) if len(sys.argv) > 7 else 0
bb = int(sys.argv[8]) if len(sys.argv) > 8 else H

cmd = ['ffmpeg', '-v', 'error', '-i', src, '-vf', f'crop={W}:{H}:{x0}:{y0}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
raw = subprocess.run(cmd, capture_output=True).stdout
frames = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
print('frames', len(frames))

def gray(f):
    return f[bt:bb, ::2].astype(np.float32).mean(axis=2)

# first frame that shows the page (bright enough, then stable)
lum = frames[:, bt:bb, ::4].mean(axis=(1, 2, 3))
start = 0
for i in range(len(frames) - 6):
    if lum[i] > 60 and all(np.abs(gray(frames[i + k]) - gray(frames[i + k + 1])).mean() < 0.3 for k in range(5)):
        start = i
        break
print('start', start)

def offset(a, b, lo=-20, hi=None):
    """dy such that b[r] == a[r + dy] (content moved up by dy)."""
    best, bdy = 1e9, 0
    h = a.shape[0]
    hi = hi or int(h * 0.6)
    pa, pb = a.mean(axis=1), b.mean(axis=1)
    sc = []
    for dy in range(lo, hi + 1):
        if dy >= 0:
            sc.append((np.abs(pa[dy:] - pb[: h - dy]).mean(), dy))
        else:
            sc.append((np.abs(pa[: h + dy] - pb[-dy:]).mean(), dy))
    sc.sort()
    for _, dy in sc[:8]:
        if dy >= 0:
            d = np.abs(a[dy:] - b[: h - dy])
        else:
            d = np.abs(a[: h + dy] - b[-dy:])
        # trim edges to ignore partial rows
        s = d[20:-20].mean()
        if s < best:
            best, bdy = s, dy
    return bdy, best

pos = 0.0
canvas = np.zeros((H * 40, W, 3), np.uint8)
written = np.zeros(H * 40, bool)

def paint(f, p):
    top = p + bt
    for r in range(bt, bb):
        y = p + r
        if not written[y]:
            canvas[y] = f[r]
            written[y] = True

prev = gray(frames[start])
# rows above the band on the first frame (page top): copy, and inpaint the camera notch (desktop) between its edges
if bt:
    top = frames[start][:bt].astype(np.float32).copy()
    nx0, nx1 = W // 2 - 36, W // 2 + 36
    for r in range(bt):
        a, b = top[r, nx0 - 1], top[r, nx1]
        t = np.linspace(0, 1, nx1 - nx0)[:, None]
        top[r, nx0:nx1] = a * (1 - t) + b * t
    canvas[:bt] = top.astype(np.uint8)
    written[:bt] = True
paint(frames[start], 0)
last_good = start
for i in range(start + 1, len(frames)):
    g = gray(frames[i])
    dy, err = offset(prev, g)
    if err > 12:  # cut / transition: skip
        continue
    pos += dy
    if pos < 0:
        pos = 0
    paint(frames[i], int(round(pos)))
    prev = g
    last_good = i

end = int(round(pos)) + bb
img = canvas[:end]
# fill any holes with the row above
for y in range(1, end):
    if not written[y]:
        img[y] = img[y - 1]
Image.fromarray(img).save(out)
print('size', img.shape, 'last', last_good)
