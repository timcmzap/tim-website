"""Shrinks the Rocketbox images for the web.

    python3 tools/people/textures.py <rocketbox folder> [id ...]

For each person: colour for body and head, hair with its transparency, and one
image per part that packs the surface bumps (red, green) with how matt it is
(blue). Phones get the half-size set in src/people/small.
"""
import json, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter
ROOT, ONLY = sys.argv[1], sys.argv[2:]
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../src/people'); os.makedirs(OUT + '/small', exist_ok=True)
CAST = json.loads(subprocess.check_output(['node', '-e', f"import({json.dumps('file://' + HERE.replace(' ', '%20') + '/cast.mjs')}).then(m=>console.log(JSON.stringify(m.CAST)))"]))
# Full size for computers; phones get half.
SIZE = {'body': 1024, 'head': 1024, 'helmet': 256}

def save(im, name, q):
    im.save(f'{OUT}/{name}.webp', quality=q, method=6, alpha_quality=55)
    im.resize((max(1, im.width // 2), max(1, im.height // 2)), Image.LANCZOS).save(f'{OUT}/small/{name}.webp', quality=q, method=6, alpha_quality=55)

def bleed(im):
    """Carry hair colour out under the see-through parts, so edges have no pale fringe."""
    a = np.asarray(im).astype(np.float32); al = a[..., 3:] / 255; al = np.where(a[..., :3].sum(-1, keepdims=True) > 12, al, 0); c = a[..., :3] * al; w = al.copy(); out = np.where(al > 0.5, a[..., :3], 0); have = (al > 0.5) & (a[..., :3].sum(-1, keepdims=True) > 12)
    small = lambda x, r: np.asarray(Image.fromarray(x).resize((max(1, im.width // r), max(1, im.height // r)), Image.BOX).resize(im.size, Image.BILINEAR))
    for r in (2, 4, 8, 16, 32, 64):
        cb = np.stack([small(c[..., i], r) for i in range(3)], -1); wb = small(w[..., 0], r)[..., None]
        fill = cb / np.maximum(wb, 1e-4); use = (~have) & (wb > 0.004); out = np.where(use, fill, out); have = have | use
    return Image.fromarray(np.concatenate([np.where(have, out, c.sum((0, 1)) / max(w.sum(), 1)), a[..., 3:]], -1).clip(0, 255).astype(np.uint8), 'RGBA')

def not_boots(who, s):
    """1 everywhere on the body image except where it wraps a foot. Needs the .mesh made by build.mjs."""
    b = open(f'{OUT}/{who}.mesh', 'rb').read(); k = int.from_bytes(b[:4], 'little'); h = json.loads(b[4:4 + k]); n = h['n']; at = 4 + k; pad = lambda x: (x + 3) // 4 * 4; y = np.frombuffer(b, np.uint16, n * 3, at).reshape(-1, 3)[:, 1] / 65535 * h['sz'][1] + h['lo'][1]; at += pad(n * 6) + pad(n * 3); uv = np.frombuffer(b, np.int16, n * 2, at).reshape(-1, 2) / 16383; at += pad(n * 4) + pad(n * 4) * 2; tri = np.frombuffer(b, np.uint16, h['tris'], at).reshape(-1, 3)
    from PIL import ImageDraw
    m = Image.new('L', (s, s), 255); d = ImageDraw.Draw(m); _, a, c = next(g for g in h['groups'] if g[0] == 'body')
    for t in tri[a // 3:(a + c) // 3]:
        if y[t].max() < 0.3: q = [(uv[i][0] % 1 * s, (1 - uv[i][1] % 1) * s) for i in t]; d.polygon(q, fill=0, outline=0); d.line(q + q[:1], fill=0, width=5)
    return (np.asarray(m).astype(np.float32) / 255)[..., None]

for c in CAST:
    if ONLY and c['id'] not in ONLY: continue
    d = os.path.join(ROOT, 'Assets/Avatars', c['from'], 'Textures'); line = c['id']
    for f in sorted(os.listdir(d)):
        m = re.match(r'\w+?_(body|head|helmet|opacity)_color\.tga$', f)
        if not m: continue
        part = m[1]; im = Image.open(os.path.join(d, f))
        if part == 'opacity':
            im = im.convert('RGBA'); k = 1024 / im.width; im = bleed(im.resize((1024, round(im.height * k)), Image.LANCZOS) if k < 1 else im); save(im, f"{c['id']}-hair", 72); line += f' hair {im.size}'; continue
        s = SIZE[part]; im = im.convert('RGB').resize((s, s), Image.LANCZOS)
        if c['id'] == 'kate' and part == 'head':  # A hair grip that reads as a scratch at this size: cover it with the hair beside it.
            x0, y0, x1, y1 = 655, 24, 715, 138; w = x1 - x0; mk = Image.new('L', (w, y1 - y0), 0); mk.paste(255, (8, 8, w - 8, y1 - y0 - 8)); im.paste(im.crop((x0 - w, y0, x1 - w, y1)), (x0, y0), mk.filter(ImageFilter.GaussianBlur(4)))
        if c.get('vest') and part == 'body':  # Hi-vis is a fluorescent lime yellow: brighter than paint, and greener than the photo made it.
            h, q, l = np.asarray(im.convert('HSV')).astype(np.float32).transpose(2, 0, 1); on = (np.clip(1 - np.abs(h - 37) / 13, 0, 1) * np.clip((q - 70) / 50, 0, 1))[..., None] ** 0.5; on = on * not_boots(c['id'], im.size[0]); hi = np.asarray(im).astype(np.float32); lum = (l / 255)[..., None]; im = Image.fromarray((hi * (1 - on) + np.array([222, 250, 38]) * np.clip(lum * 1.06, 0, 1) * on).clip(0, 255).astype(np.uint8))
        save(im, f"{c['id']}-{part}", 82)
        nm = np.asarray(Image.open(os.path.join(d, f.replace('color', 'normal'))).convert('RGB').resize((s, s), Image.LANCZOS)).astype(np.float32); sp = np.asarray(Image.open(os.path.join(d, f.replace('color', 'specular'))).convert('L').resize((s, s), Image.LANCZOS)).astype(np.float32) / 255
        ro = {'body': 0.95 - 0.55 * sp ** 0.8, 'head': 0.66 - 0.38 * sp ** 0.8, 'helmet': 0.42 - 0.2 * sp}[part]; pk = np.stack([nm[..., 0], nm[..., 1], ro.clip(0, 1) * 255], -1).clip(0, 255).astype(np.uint8)
        save(Image.fromarray(pk), f"{c['id']}-{part}-n", 78); line += f' {part} shine {sp.mean():.2f}'
    kb = lambda p: sum(os.path.getsize(os.path.join(p, f)) for f in os.listdir(p) if f.startswith(c['id'] + '-') and f.endswith('.webp')) // 1024
    print(line, f"| {kb(OUT)} kB, phones {kb(OUT + '/small')} kB", flush=True)
