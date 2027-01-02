"""Develops the raw light from render.mjs into pictures: python3 finish.py look <dir> <name> [...]"""
import sys, json, numpy as np
np.seterr(all='ignore')
from PIL import Image

def load(d, n):
    m = json.load(open(f'{d}/{n}.json')); a = np.fromfile(f'{d}/{n}.raw', np.float32).reshape(4, m['H'], m['W'], 4); return a, m

def film(x):  # a gentle film curve: soft shoulder, slight toe, colours ease towards white
    x = np.maximum(x, 0); A = np.array([[.842, .0784, .0792], [.0423, .8784, .0792], [.0424, .0784, .8791]]); x = x @ A.T
    x = np.clip((np.log2(x + 1e-9) + 12.47393) / 16.5, 0, 1); x2 = x * x; x4 = x2 * x2
    y = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232
    l = (y @ np.array([.2126, .7152, .0722]))[..., None]; y = l + (np.maximum(y, 0) ** 1.12 - l) * 1.14
    B = np.linalg.inv(A); return np.clip(y @ B.T, 0, 1)

def calm(a, rounds=2):
    """Takes out the last of the speckle without touching edges or texture: smooths the light, not the surface."""
    a = a.copy(); alb = a[3, ..., :3] + .02; op = (a[0, ..., 3:] > .5).astype(np.float32); la = np.log(alb)
    for k in range(3):
        L = a[k, ..., :3] / alb
        for r in range(rounds):
            s = 1 << r; lum = np.log(L.mean(-1, keepdims=True) + .01); blur = sum(np.roll(lum, (i, j), (0, 1)) for i in (-1, 0, 1) for j in (-1, 0, 1)) / 9; T = np.zeros_like(L); W = np.zeros_like(lum)
            for i in range(-2, 3):
                for j in range(-2, 3):
                    q = lambda m: np.roll(m, (i * s, j * s), (0, 1)); w = np.exp(-(i * i + j * j) / 4.5 - np.abs(q(la) - la).sum(-1, keepdims=True) * 5 - (q(blur) - blur) ** 2 * (40 if k < 2 else 25)) * (q(op) == op); T += w * q(L); W += w
            L = T / W
        a[k, ..., :3] = np.where(op > 0, L * alb, a[k, ..., :3])
    return a

def feather(a, sides=.13, foot=.05):  # let the shadow on the page melt away before the picture's edge
    h, w = a.shape[1:3]; s = lambda t: (lambda c: c * c * (3 - 2 * c))(np.clip(t, 0, 1)); x = np.arange(w) / w; y = np.arange(h) / h; f = (s(np.minimum(x, 1 - x) / sides)[None] * s((1 - y) / foot)[:, None]).astype(np.float32)
    a = a.copy(); page = a[3, ..., :3].sum(-1) == 0
    for k in (0, 1): a[k, ..., 3] = np.where(page, a[k, ..., 3] * f, a[k, ..., 3])
    return a

def mix(a, when, lights=1.0, dusk=4.7):
    if when == 'day': rgb = a[0, ..., :3] * 1.42 + a[2, ..., :3] * .24 * lights; al = a[0, ..., 3]
    else: rgb = a[1, ..., :3] * dusk * np.array([1.0, .97, 1.0]) + a[2, ..., :3] * 2.6 * lights; al = a[1, ..., 3]
    next_door = a[3, ..., 3]  # the plain white neighbours step back
    if when == 'day': al = al * (1 - .22 * next_door)
    else: rgb = rgb * (1 - .66 * next_door[..., None])
    return rgb, np.clip(al, 0, 1)

def develop(a, when, lights=1.0, dusk=4.7):
    rgb, al = mix(a, when, lights, dusk); solid = np.maximum(al, 1e-3)[..., None]
    c = film(rgb / solid) ; return np.concatenate([c, al[..., None]], -1)

def shrink(im, f):
    h, w, c = im.shape; h2, w2 = h // f * f, w // f * f; p = im[:h2, :w2].copy(); p[..., :3] *= p[..., 3:]; p = p.reshape(h2 // f, f, w2 // f, f, c).mean((1, 3)); p[..., :3] /= np.maximum(p[..., 3:], 1e-4); return p

def over(im, bg): b = np.array([int(bg[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return im[..., :3] * im[..., 3:] + b * (1 - im[..., 3:])
def pil(x): return Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8))

def webp(im, path, w, q=82):  # resize with see-through edges handled properly, then save
    h = round(im.shape[0] * w / im.shape[1]); p = im.copy(); p[..., :3] *= p[..., 3:]
    ch = [np.asarray(Image.fromarray(p[..., c].astype(np.float32), 'F').resize((w, h), Image.LANCZOS)) for c in range(4)]; p = np.clip(np.stack(ch, -1), 0, 1); p[..., :3] = np.clip(p[..., :3] / np.maximum(p[..., 3:], 1e-3), 0, 1)
    Image.fromarray((p * 255 + .5).astype(np.uint8), 'RGBA').save(path, quality=q, alpha_quality=85, method=6)

ITEMS = ('solar', 'battery', 'heatpump', 'ev')

def blur(x, r):  # a soft box blur, twice
    for _ in range(2):
        for ax in (0, 1): x = sum(np.roll(x, i, ax) for i in range(-r, r + 1)) / (2 * r + 1)
    return x

def layer(base, with_it, box):
    """What to lay over the plain picture to get the one with something added. Solid where the picture changed,
    clear where it didn't, and only as dark as the new shadow on the page, which has to stay see-through."""
    h, w = base.shape[:2]; b, n = base[..., 3:], with_it[..., 3:]; diff = np.abs(with_it[..., :3] - base[..., :3]).max(-1) * (n[..., 0] > .5)
    near = blur(diff, 2); m = np.clip((near - .012) / .03, 0, 1); m = np.maximum(m, np.clip((diff - .05) / .05, 0, 1)); m = np.clip(blur(m, 1) * 1.5, 0, 1)
    x0, y0, x1, y1 = box; x, y = np.arange(w), np.arange(h); e = 10.  # fade out at the edge of what was traced, unless that is the picture's edge
    fx = np.minimum(np.where(x0 > 0, (x - x0) / e, 1), np.where(x1 < w, (x1 - x) / e, 1)); fy = np.minimum(np.where(y0 > 0, (y - y0) / e, 1), np.where(y1 < h, (y1 - y) / e, 1)); f = (np.clip(fx, 0, 1)[None] * np.clip(fy, 0, 1)[:, None])[..., None]
    solid = (b > .97) & (n > .97); shade = np.clip((n - b) / np.maximum(1 - b, 1e-3), 0, 1); shade = np.where(shade < .012, 0, shade); a = np.where(solid, m[..., None], shade) * f
    rgb = np.where(solid, with_it[..., :3], (with_it[..., :3] * n - (1 - a) * base[..., :3] * b) / np.maximum(a, 1e-3)); return np.concatenate([np.clip(rgb, 0, 1), a], -1)

def additions(d, n, items=ITEMS):
    a, _ = load(d, n); a = feather(calm(a))
    for it in items:
        c, m = load(d, f'{n}-{it}'); x0, y0, x1, y1 = m['box']; raw, _ = load(d, n); k = np.zeros(c.shape[1:3], bool); k[y0:y1, x0:x1] = True; c = np.where(k[None, ..., None], c, raw); c = feather(calm(c))
        for when in ('day', 'dusk'): yield it, when, develop(a, when, 1, 5.8), develop(c, when, 1, 5.8), m['box']

if __name__ == '__main__' and sys.argv[1] == 'add':  # python3 finish.py add <dir> <site folder> <name> [...]
    d, site = sys.argv[2:4]
    for n in sys.argv[4:]:
        n, _, only = n.partition(':')  # semi:ev does just the car
        for it, when, base, full, box in additions(d, n, [only] if only else ITEMS):
            L = layer(base, full, box); webp(L, f'{site}/img/{n}-{when}-{it}.webp', 1080, 80); back = L[..., :3] * L[..., 3:] + (1 - L[..., 3:]) * base[..., :3] * base[..., 3:]; off = np.abs(back - full[..., :3] * full[..., 3:]).max(-1)
            print(n, it, when, f'{(L[..., 3] > .02).mean() * 100:.1f}% of the picture, furthest from the real thing: {np.percentile(off, 99.9):.3f}')

if __name__ == '__main__' and sys.argv[1] == 'page':  # python3 finish.py page <dir> <site folder> <name> [...]
    import os; d, site = sys.argv[2:4]; os.makedirs(site + '/img', exist_ok=True)
    for n in sys.argv[4:]:
        a, m = load(d, n); a = calm(a); home = n != 'street'; a = feather(a) if home else a
        for when in ('day', 'dusk'):
            for li, on in (('off', 0), ('on', 1)):
                im = develop(a, when, on, 5.8 if home else 4.7); f = f'{site}/img/{n}-{when}-{li}'
                if n != 'street':
                    webp(im, f + '.webp', 480)
                    if on: webp(im, f + '-big.webp', 1080, 80)  # the labelled house on the result
                else: W = im.shape[1]; webp(im, f + '-2x.webp', W, 72); webp(im, f + '.webp', W // 2, 80); c = im[:, W // 2 - 910:W // 2 + 910]; webp(c, f + '-small.webp', 1820, 78)
        if n == 'street':
            f = m['frame']; X = lambda p: (p[0] - f[0]) / (f[1] - f[0]); Y = lambda p: 1 - (p[1] - f[2]) / (f[3] - f[2]); out = []
            for p, q in m['marks']: x = sorted((X(p), X(q))); y = sorted((Y(p), Y(q))); out.append([round(v * 10000) for v in (x[0], y[0], x[1], y[1])])
            out = sorted({tuple(o) for o in out if o[2] > 0 and o[0] < 10000}); open(site + '/js/windows.js', 'w').write('// Where each window is on the street picture, in ten-thousandths of its width and height. Made by apps/tariff-checker/render.\nexport default ' + json.dumps(out, separators=(',', ':')) + ';\n'); print(len(out), 'windows')
        print(n, 'done')

if __name__ == '__main__' and sys.argv[1] == 'look':
    d = sys.argv[2]
    for n in sys.argv[3:]:
        a, m = load(d, n); a = calm(a); pil(over(develop(a, 'day'), '#FFFFFF')).save(f'{d}/{n}-day.png'); pil(over(develop(a, 'dusk'), '#211B17')).save(f'{d}/{n}-dusk.png'); print(n, m['W'], m['H'])
