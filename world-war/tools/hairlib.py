"""Sculpted hair: a displaced scalp volume plus layered strand cards that follow a flow field."""
import numpy as np
from PIL import Image, ImageDraw
from charlib import *
from charlib import rng

def strand_atlas(path, S=1024):
    """Left half: tileable opaque streaks for volumes. Right half: four alpha strand cards."""
    r = np.random.default_rng(3); H = S // 2; out = np.zeros((S, S, 4), np.float32)
    x = np.arange(H); y = np.arange(S); n = np.zeros((S, H))
    for f, a in ((9, .30), (23, .30), (61, .28), (120, .22)):
        g = r.random(f); ph = np.sin(y / S * 2 * np.pi)[:, None] * 5 + np.sin(y / S * 4 * np.pi + 1)[:, None] * 2
        u = ((x[None] + ph) / H * f) % f; i = u.astype(int); k = u - i; k = k * k * (3 - 2 * k); n += a * (g[i] * (1 - k) + g[(i + 1) % f] * k)
    n = (n - n.min()) / (n.max() - n.min()); out[:, :H, :3] = (.60 + .40 * n)[..., None]; out[:, :H, 3] = 1
    ss = 3; W = H // 4
    for c in range(4):
        im = Image.new('L', (W * ss, S * ss), 0); al = Image.new('L', (W * ss, S * ss), 0); d, da = ImageDraw.Draw(im), ImageDraw.Draw(al); cnt = [70, 55, 42, 30][c]
        for i in range(cnt):
            x0 = r.uniform(.16, .84); conv = r.uniform(.25, .6) * [.6, .8, 1, 1][c]; L = r.uniform(.6, 1.0) if i > cnt * .5 else r.uniform(.8, 1); br = r.uniform(.45, 1); w = r.uniform(.9, 2.4); A, P = r.uniform(0, .05), r.uniform(0, 6); pts = []
            for t in np.linspace(0, L, 26): pts.append(((x0 + (.5 - x0) * conv * t ** 1.5 + A * np.sin(t * 5 + P)) * W * ss, t * S * ss))
            for q in range(25):
                wd = max(1, int(round(w * ss * (1 - (q / 25) ** 3 * .75)))); d.line(pts[q:q + 2], fill=int(255 * br), width=wd + ss * 2); da.line(pts[q:q + 2], fill=255, width=wd)
        a = np.asarray(im.resize((W, S), Image.LANCZOS), np.float32) / 255; b = np.asarray(al.resize((W, S), Image.LANCZOS), np.float32) / 255
        t = np.linspace(0, 1, S)[:, None]; x1 = H + c * W; out[:, x1:x1 + W, :3] = np.maximum(a, .4)[..., None]; out[:, x1:x1 + W, 3] = np.clip(b * 1.25, 0, 1) * sstep(0, .02, t)
    Image.fromarray((out[:, :H, :3] * 255).astype(np.uint8), 'RGB').save(path.replace('hair.webp', 'hairvol.webp'), quality=88); out[:, H:, :3] = np.maximum(out[:, H:, :3], .55); Image.fromarray((out * 255).astype(np.uint8), 'RGBA').save(path, quality=88, exact=True)

class Scalp:
    def __init__(s, ch):
        from mathutils.bvhtree import BVHTree
        from mathutils import Vector
        p = ch.parts['head']; s.ch = ch; s.V = Vector; s.bvh = BVHTree.FromPolygons(p.v.tolist(), p.f.tolist()); s.c = ch.L['skull'].copy(); s.L = ch.L
    def hit(s, d):
        h = s.bvh.ray_cast(s.V(s.c + d * .45), s.V(-d), .6); return np.array(h[0]) if h[0] is not None else s.c + d * .1
    @staticmethod
    def dir(az, el): return np.array([np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)])

def auto_line(ch, side=8, back=-20, up=3, fmin=None):
    """Hairline measured from the painted scalp hair so the sculpted volume grows exactly out of it."""
    P, m = ch.headU.pos, ch.hairmask > .5; e = ch.src_face['LEye']; c = np.array([0, e[1] + .035, (e[2] - ch.L['eye'][2]) + ch.L['skull'][2]]); q = P[m] - c; q = q / np.linalg.norm(q, axis=1)[:, None]; az = np.degrees(np.abs(np.arctan2(q[:, 0], q[:, 2]))); el = np.degrees(np.arcsin(q[:, 1])); xs = np.arange(0, 181, 9.); ys = []
    for x in xs:
        s = el[(np.abs(az - x) < 7)]; lo = np.percentile(s, 6) if len(s) > 30 else 40; ys.append(max(lo + up, np.interp(x, [0, 50, 80, 110, 150, 180], [-90, 0 + side, side, side, back, back])))
    ys = np.convolve(np.pad(ys, 1, 'edge'), [.25, .5, .25], 'valid')
    if fmin is not None: ys = np.where(xs < 45, np.maximum(ys, fmin), ys)
    xs, ys = np.radians(xs), np.radians(ys); return lambda az: float(np.interp(abs(az), xs, ys))

def hair(ch, line, thick, flow='back', color='#222222', cards=260, length=.07, lift=.35, width=.016, wild=0., droop=.0, inset=.0, seed=1, cardskip=None, tipcolor=None, mat='hair', rim=90, curl=0.):
    """line(az)-> lowest elevation covered (radians); thick(az, el)-> metres of volume. az 0 = front, +pi/2 = model left."""
    sc = Scalp(ch); r = np.random.default_rng(seed); NA, NE = 72, 20; V = np.zeros((NE + 1, NA + 1, 3)); D = np.zeros_like(V); TH = np.zeros((NE + 1, NA + 1)); E = np.zeros((NE + 1, NA + 1))
    azs = np.linspace(-np.pi, np.pi, NA + 1)
    for i, az in enumerate(azs):
        lo = line(az)
        for j in range(NE + 1):
            k = j / NE; el = lo + (np.pi / 2 - lo) * k; d = Scalp.dir(az, el); edge = float(np.clip(k / .42, 0, 1)) ** .75; edge = edge * edge * (3 - 2 * edge) * .5 + edge * .5; t = thick(az, el) * edge + .0012 - (1 - edge) * .0035 - inset; h = sc.hit(d); V[j, i] = h + d * t; D[j, i] = d; TH[j, i] = t; E[j, i] = el
    top = V[NE].mean(0); V[NE] = top
    def fl(p, d):
        c = p - sc.c
        if callable(flow): f = flow(p, d, c)
        elif flow == 'back': f = np.array([0.02 * np.sign(c[0]), .15, -1.])
        elif flow == 'side': f = np.array([-1., .1, -.15])
        elif flow == 'sideL': f = np.array([1., .1, -.15])
        elif flow == 'fwd': f = np.array([0, -.1, 1.])
        else: f = np.array([c[0], -.4, c[2]]) # radial, falling from the crown
        f = f - d * (f @ d); return norm(f)
    def uvof(p, d):
        c = (p - sc.c) / .1
        if flow == 'back': return np.array([c[0] * .9, np.arctan2(c[2], c[1] + .3)])
        if flow in ('side', 'sideL'): return np.array([c[2] * .9, np.arctan2(c[0], c[1] + .3)])
        return np.array([np.arctan2(c[0], c[2]) * 1.2, np.arcsin(np.clip(d[1], -1, 1))])
    v = V.reshape(-1, 3); uv = np.array([uvof(p, d) for p, d in zip(v, D.reshape(-1, 3))]); uv = np.stack([.5 * ((uv[:, 0] * .5) % 1.0) * 0 + uv[:, 0] * .25, uv[:, 1] * .45], 1)
    f = []; N = NA + 1
    for j in range(NE):
        for i in range(NA): a = j * N + i; f += [[a, a + 1, a + N], [a + 1, a + N + 1, a + N]]
    f = np.array(f); fuv = uv[f].copy(); span = fuv[..., 0].max(1) - fuv[..., 0].min(1); bad = span > .6; fuv[bad] = fuv[bad][:, :1]
    col = hexc(color); vol = Part(v, f, fuv, ch.rigid(len(v), 'Head'), mat + '_vol', extras=dict(color=color)); ch.extra.append(vol)
    if cards:
        CV, CF, CU, CN = [], [], [], []; k = 0; SEG = 6
        for q in range(cards + rim):
            az = r.uniform(-np.pi, np.pi); lo = line(az); u = r.random() ** .8 if q < cards else r.uniform(-.02, .05); el = lo + (np.pi / 2 - lo) * u
            if r.random() > np.cos(el) + .25: continue
            if cardskip and cardskip(az, el): continue
            d = Scalp.dir(az, el); t = thick(az, el) * min(1, u / .42) ** .75 if u > 0 else 0; p = sc.hit(d) + d * (t + (.0005 if q < cards else -.002)); L = (length(az, el) if callable(length) else length) * r.uniform(.65, 1.2); card = r.integers(0, 4); w = width * r.uniform(.7, 1.3); dirv = norm(fl(p, d) + d * (lift * r.uniform(.3, 1.2)) + r.normal(0, .12 + wild, 3)); pts = [p]; ph = r.uniform(0, 6)
            for g in range(SEG):
                c = pts[-1] - sc.c; dd = norm(c); dirv = norm(dirv + fl(pts[-1], dd) * (.22 if lift > .15 else .5) - np.array([0, 1, 0]) * droop * (g / SEG) + curl * np.array([np.sin(ph + g * 1.7), 0, np.cos(ph + g * 1.7)]))
                nx = pts[-1] + dirv * L / SEG; h = sc.hit(norm(nx - sc.c)); mn = np.linalg.norm(h - sc.c) + t * .96 + .0025; cur = np.linalg.norm(nx - sc.c)
                if cur < mn: nx = sc.c + (nx - sc.c) / cur * mn
                pts.append(nx)
            pts = np.array(pts); T = norm(np.gradient(pts, axis=0)); O = norm(pts - sc.c); S = norm(np.cross(T, O)); wt = w * np.sin(np.linspace(.5, 2.9, SEG + 1)) ** .5
            CV.append(np.stack([pts - S * wt[:, None] / 2, pts + S * wt[:, None] / 2], 1).reshape(-1, 3)); x0 = .5 + card * .125; vv = np.linspace(0.995, .005, SEG + 1); CU.append(np.stack([np.stack([np.full(SEG + 1, x0 + .004), vv], 1), np.stack([np.full(SEG + 1, x0 + .121), vv], 1)], 1).reshape(-1, 2)); CN.append(np.repeat(norm(O + T * -.15), 2, 0))
            for g in range(SEG): a = k + g * 2; CF += [[a, a + 1, a + 2], [a + 1, a + 3, a + 2]]
            k += (SEG + 1) * 2
        CV, CF, CU, CN = np.concatenate(CV), np.array(CF), np.concatenate(CU), np.concatenate(CN)
        ch.extra.append(Part(CV, CF, CU[CF], ch.rigid(len(CV), 'Head'), mat + '_card', nrm=CN, extras=dict(color=tipcolor or color)))

def beard_cards(ch, region, color, n=160, length=.03, width=.014, out=.5, down=1., seed=5):
    """region(p, L) -> 0..1 density for head vertices."""
    p = ch.parts['head']; r = np.random.default_rng(seed); nn = p.normals(); w = np.array([region(q, ch.L) for q in p.v]) * (np.abs(p.eye) < .1); w[nn[:, 2] < -.3] = 0
    if w.sum() < 1e-3: raise ValueError('beard region empty')
    CV, CF, CU, CN = [], [], [], []; k = 0; SEG = 3
    for i in r.choice(len(w), n, p=w / w.sum()):
        o = p.v[i] - nn[i] * .002 + r.normal(0, .0025, 3); T = norm(nn[i] * out * r.uniform(.4, 1.3) + np.array([0, -down, .15]) + r.normal(0, .15, 3)); S = norm(np.cross(T, nn[i])); L = length * r.uniform(.6, 1.2) * (.5 + .5 * w[i]); wd = width * r.uniform(.6, 1.2); c = r.integers(1, 4)
        pts = np.array([o + T * L * g / SEG + np.array([0, -.25, -.1]) * L * (g / SEG) ** 2 for g in range(SEG + 1)]); wt = wd * np.array([.7, 1, .8, .3]); CV.append(np.stack([pts - S * wt[:, None] / 2, pts + S * wt[:, None] / 2], 1).reshape(-1, 3)); x0 = .5 + c * .125; vv = np.linspace(.995, .01, SEG + 1); CU.append(np.stack([np.stack([np.full(SEG + 1, x0 + .004), vv], 1), np.stack([np.full(SEG + 1, x0 + .121), vv], 1)], 1).reshape(-1, 2)); CN.append(np.repeat(nn[i][None], (SEG + 1) * 2, 0))
        for g in range(SEG): a = k + g * 2; CF += [[a, a + 1, a + 2], [a + 1, a + 3, a + 2]]
        k += (SEG + 1) * 2
    CF = np.array(CF); CU = np.concatenate(CU); ch.extra.append(Part(np.concatenate(CV), CF, CU[CF], ch.rigid(k, 'Head'), 'hair_card', nrm=np.concatenate(CN), extras=dict(color=color)))
