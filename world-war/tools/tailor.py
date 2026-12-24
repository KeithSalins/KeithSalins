"""Tailoring helpers shared by the fighter recipes, plus the GLB/texture export."""
import sys, time, subprocess
from charlib import *
from hairlib import hair, auto_line, beard_cards, strand_atlas, Scalp
from paint import paint_head, paint_body, default_beard, match_neck
F = {}
def fighter(fn): F[fn.__name__] = fn; return fn

# ---------------------------------------------------------------------------- shared tailoring
HERO = dict(ShoulderW=1.13, UpperArm=(1.02, 1.24, 1.24), Forearm=(1.0, 1.2, 1.2), Hand=(1.14, 1.16, 1.16), Finger=(1.1, 1.14, 1.14), Clavicle=(1, 1.1, 1.1),
            Spine2=(1.0, 1.12, 1.14), Spine1=(1.0, 1.08, 1.1), Spine=(1.0, 1.04, 1.05), Pelvis=(1, 1.02, 1.02), Neck=(.92, 1.24, 1.2), Head=(1.19, 1.19, 1.19), Thigh=(1.03, 1.14, 1.14), Calf=(1.02, 1.12, 1.12), Foot=(1.05, 1.1, 1.1), Toe0=(1.05, 1.1, 1.1))
def prop(**k): d = dict(HERO); d.update(k); return d
def suit(c): return {'A': lambda c: ~c['hand'] & ~c['foot'] & (c['L'] < .30) & ~((c['y'] > .862) & (c['x'] > .33) & (c['x'] < .64)), 'C': lambda c: (c['y'] > .862) & (c['x'] > .33) & (c['x'] < .64) & c['cov'] & ~c['foot'] & ~c['low'], 'B': lambda c: ~c['hand'] & ~c['foot'] & (c['L'] >= .30) & ~((c['y'] > .862) & (c['x'] > .33) & (c['x'] < .64))}
def surf(ch, parts=('body',)):
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    V, FF, k = [], [], 0
    for n in parts: p = ch.parts[n] if isinstance(n, str) else n; V.append(p.v); FF.append(p.f + k); k += len(p.v)
    b = BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(FF).tolist())
    def ray(o, d, m=2): h = b.ray_cast(Vector(o), Vector(d), m); return None if h[0] is None else np.array(h[0])
    return ray
def front_z(ch, x, y, back=False, parts=('body',)):
    h = surf(ch, parts)([x, y, -1.5 if back else 1.5], [0, 0, 1 if back else -1], 3); return h[2] if h is not None else ch.torso(0)[2]
def ring(ch, y, n, a0=-180, a1=180, off=.01, parts=('body',), rmax=.30):
    """Points around the body at height y. Angle 0 is front, +90 the fighter's left."""
    ray = surf(ch, parts); c = ch.torso(y); out = []
    for a in np.radians(np.linspace(a0, a1, n)):
        d = np.array([np.sin(a), 0, np.cos(a)]); h = ray(c + d * rmax, -d, rmax); r = np.linalg.norm(h - c) if h is not None else .15; out.append(c + d * (r + off))
    return np.array(out)
def arm_mask(p, ch): return sum(p.W[:, ch.bi[f'{s}_{b}']] for s in 'LR' for b in ('Forearm', 'Hand')) + sum(p.W[:, i] for b, i in ch.bi.items() if 'Finger' in b)
def tw(ch, v, p): return (sum(p.W[:, ch.bi[b]] for b in ('Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck')) + .5 * sum(p.W[:, ch.bi[f'{s}_Clavicle']] for s in 'LR') - .42) * .12
def torso_only(ch, extra=0): return lambda v, p: (sum(p.W[:, ch.bi[b]] for b in ('Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck')) > .5)
def suit_hem(ch, stiff=.5):
    sp = ch.bpos[ch.bi['Spine']][1]; uvb = ch.parts['body']; ti = np.zeros(len(uvb.v), bool); u = uvb.uv; m = (u[..., 0] > .27) & (u[..., 0] < .71) & (u[..., 1] > .15); ti[np.unique(uvb.f[m.all(1)])] = True
    ch.hem(sp + .02, sp - .20, 6, lambda v, p: ti, stiff)
def long_tie(ch, mat, length=.62, w0=.026, w1=.046, y0=None, n=5):
    y = y0 or ch.bpos[ch.bi['Neck']][1] - .035; ys = np.linspace(y, y - length, 15); ray = surf(ch); pts = []
    zlast = None
    for yy in ys:
        h = ray([0, yy, 1.5], [0, 0, -1], 3); z = (h[2] if h is not None else zlast) + .008; z = z if zlast is None else max(z, zlast - .012); zlast = z; pts.append([0, yy, z])
    pts = np.array(pts); ids = ch.chain('tie', 'Spine2', [pts[i] for i in (2, 5, 8, 11, 14)], .3); V, FF = [], []; t = np.linspace(0, 1, 15)
    for i, q in enumerate(pts):
        w = (w0 + (w1 - w0) * t[i] ** 1.1) if i < 14 else .002; q = q - ([0, 0, 0] if i < 14 else [0, -.0, 0]); b = .010
        for x, z in ((-1, 0), (-.5, b * .8), (0, b), (.5, b * .8), (1, 0), (0, -.004)): V.append(q + [x * w, 0, z])
    for i in range(14):
        for j in range(6): a, b = i * 6 + j, i * 6 + (j + 1) % 6; FF += [[a, a + 6, b], [b, a + 6, b + 6]]
    V = np.array(V); W = ch.chain_w(V, ids, 'Spine2'); ch.add(V, FF, mat, W=W, uv=np.stack([V[:, 0], V[:, 1]], 1))
    knot(ch, mat, [0, y + .012, pts[0][2] + .002])
def knot(ch, mat, c, w=.027, h=.024):
    rows = [(1.06, 1, .55), (1.0, .72, .95), (.80, -.2, 1.0), (.62, -.95, .7)]; V, FF = [], []; n = 9
    for wx, yy, zz in rows:
        for i in range(n): t = i / (n - 1) * 2 - 1; V.append([t * w * wx, yy * h, .013 * zz * (1 - abs(t) ** 3) + .001])
    for r in range(3):
        for i in range(n - 1): a = r * n + i; FF += [[a, a + n, a + 1], [a + 1, a + n, a + n + 1]]
    ch.add(np.array(V) + c, FF, mat, 'Spine2')
def bow(ch, mat, y=None, w=.062, h=.026, dy=.045):
    y = y or ch.bpos[ch.bi['Neck']][1] - dy; z = max(front_z(ch, 0, y - .01), front_z(ch, .03, y)) + .012; V, FF = [], []; n, m = 17, 7
    for i in range(n):
        t = i / (n - 1) * 2 - 1; hh = h * (.38 + .62 * abs(t) ** .6)
        for j in range(m): q = j / (m - 1) * 2 - 1; V.append([t * w, y + q * hh + .002 * np.sin(t * 9), z + .011 * (1 - q * q) * (.6 + .4 * np.sin(abs(t) * 3)) - .012 * abs(t)])
    for i in range(n - 1):
        for j in range(m - 1): a = i * m + j; FF += [[a, a + m, a + 1], [a + 1, a + m, a + m + 1]]
    ch.add(np.array(V), FF, mat, 'Spine2'); v, f = sphere([0, y, z + .008], [.013, .017, .010], 12, 8); ch.add(v, f, mat, 'Spine2')
def pin(ch, x, y, mat='metal|#d9a441|.25|1', r=.011):
    z = front_z(ch, x, y); v, f = sphere([x, y, z + .002], [r, r, .004], 14, 6); ch.add(v, f, mat, 'Spine2')
def cape(ch, mat, lining=None, y1=.28, half=100, chains=5, bones=4, w=1.35, off=.03, stiff=.18, clasp='metal|#d9a441|.28|1', yt=None, trim=None):
    yt = yt or ch.bpos[ch.bi['Neck']][1] - .015; N = 26; ang = np.radians(np.linspace(180 - half, 180 + half, N)); c = ch.torso(yt); ray = surf(ch, ('body', 'head')); top = []
    for a in ang:
        s = np.sin(a); x = s * .19 * w / 1.2; h = ray([x, 2.4, c[2] - .03 + np.cos(a) * .05 - .02], [0, -1, 0], 3); y = (h[1] if h is not None else yt) + .012; top.append([x, min(y, yt + .06), c[2] - .02 + np.cos(a) * .10])
    top = np.array(top); bot = np.stack([np.sin(ang) * .42 * w, np.full(N, y1), c[2] - .12 + np.cos(ang) * .2], 1); p = ch.cloth('cape', 'Spine2', top, bot, 14, mat, chains, bones, stiff=stiff, wave=.02, thick=.008)
    if trim: # gold edging that shares the cloth's bones
        e = np.concatenate([np.arange(15) * N, 14 * N + np.arange(1, N), np.arange(13, -1, -1) * N + N - 1]); path = p.v[e]; v, f = tube(path, .008, 6); own = np.concatenate([np.repeat(np.arange(len(e)), 6), [0, len(e) - 1]]); ch.add(v, f, trim, W=p.W[e][own])
    for s in (1, -1):
        if clasp: i = 0 if s < 0 else -1; q = top[0 if top[0][0] * s > 0 else -1]; v, f = sphere(q + [0, .0, .012], [.024, .024, .012], 14, 8); ch.add(v, f, clasp, 'Spine2')
def belt_at(ch, y, h, mat, buckle=None, off=.014, bone='Pelvis', n=41, bw=.034):
    r = ring(ch, y, n, off=off); sm = r.copy()
    for _ in range(3): sm[:-1] = (np.roll(sm[:-1], 1, 0) + np.roll(sm[:-1], -1, 0) + sm[:-1] * 2) / 4; sm[-1] = sm[0]
    r = sm; c = ch.torso(y); o = norm((r - c) * [1, 0, 1]); V = np.concatenate([r - o * .012 + [0, h, 0], r + [0, h * .9, 0], r - [0, h * .9, 0], r - o * .012 - [0, h, 0]]); f = []
    for k in range(3):
        for i in range(n - 1): a = k * n + i; f += [[a, a + n, a + 1], [a + 1, a + n, a + n + 1]]
    a = np.linspace(0, 1, n) * 1.0; ch.add(V, f, mat, uv=np.stack([np.tile(a, 4), np.repeat([0, .02, .06, .08], n)], 1))
    if buckle: v, f = box([0, y, r[n // 2][2] + .004], [bw, h * 1.25, .006]); ch.add(v, f, buckle, bone); v, f = box([0, y, r[n // 2][2] + .009], [bw * .6, h * .75, .004]); ch.add(v, f, mat, bone)
def boots(ch, y, mat, off=.007): ch.shell(lambda v, p: sum(p.W[:, ch.bi[f'{s}_{b}']] for s in 'LR' for b in ('Calf', 'Foot', 'Toe0')) * (v[:, 1] < y) > .4, off, mat, smooth=1)
def gloves(ch, mat, off=.005, up=.0): ch.shell(lambda v, p: sum(p.W[:, i] for b, i in ch.bi.items() if 'Finger' in b or b.endswith('Hand')) > .4, off, mat, smooth=1)

# ---------------------------------------------------------------------------- export
def material(m):
    if m in ('body', 'head', 'opac'): return {'name': m, 'pbrMetallicRoughness': {}, 'extras': {'detail': m}}
    a = m.split('|'); d = a[0]; c = lin(hexc(a[1])).tolist() if len(a) > 1 else [1, 1, 1]
    return {'name': m, 'pbrMetallicRoughness': {'baseColorFactor': [round(x, 5) for x in c] + [1], 'roughnessFactor': float(a[2]) if len(a) > 2 else .7, 'metallicFactor': float(a[3]) if len(a) > 3 else 0},
            'extras': {'detail': d, **({'zone': a[4]} if len(a) > 4 and a[4] else {}), **({'glow': float(a[5])} if len(a) > 5 else {})}}
def export(ch, fid, out, info):
    match_neck(ch); t0 = time.time(); base = [ch.parts[k] for k in ch.parts]; groups = {}
    for p in ch.extra:
        p.W = np.hstack([p.W, np.zeros((len(p.v), len(ch.bones) - p.W.shape[1]))]) if p.W.shape[1] < len(ch.bones) else p.W
        m = p.mat if not p.mat.startswith('hair') or '|' in p.mat else f"{p.mat}|{p.extras['color']}|.42|0"; groups.setdefault(m, []).append(p)
    solids = [p for p in ch.extra if not p.mat.startswith('hair_card')]; ao = bake_ao(base + solids); aod = {id(p): a for p, a in zip(base + solids, ao)}; prims, mats = [], []
    for k, p in ch.parts.items():
        a = aod[id(p)]
        if getattr(p, 'hidden', None) is not None: p.f, p.uv = p.f[~p.hidden], p.uv[~p.hidden]
        if k in ('body', 'head'):
            q = Part(p.v, p.f, p.uv, np.hstack([p.W, a[:, None]]), k, p.morphs, p.eye); t = ch.tess(q, .7); a = t.W[:, -1]; t.W = t.W[:, :-1]; p = t
            p.morphs = {n: np.where(np.abs(d) < 4e-5, 0, d) for n, d in p.morphs.items()}
        else: p.morphs = {n: d for n, d in p.morphs.items()}
        mats.append(material(k)); prims.append((p, len(mats) - 1, a))
    for m, ps in groups.items():
        k = 0; V, FF, UV, W, NN, A = [], [], [], [], [], []
        for p in ps: V.append(p.v); FF.append(p.f + k); UV.append(p.uv); W.append(p.W); NN.append(p.normals()); A.append(aod.get(id(p), np.ones(len(p.v)))); k += len(p.v)
        mats.append(material(m)); prims.append((Part(np.concatenate(V), np.concatenate(FF), np.concatenate(UV), np.concatenate(W), m, nrm=np.concatenate(NN), smooth=ps[0].smooth), len(mats) - 1, np.concatenate(A)))
    b = ch.bpos; g = lambda n: b[ch.bi[n]]; d = lambda a, c: float(np.linalg.norm(g(a) - g(c))); hv = ch.parts['head'].v
    met = dict(hipY=(g('L_Thigh')[1] + g('Pelvis')[1]) / 2, hipW=abs(g('L_Thigh')[0]), spine=g('L_UpperArm')[1] + .02 - g('Pelvis')[1], shoulderW=abs(g('L_UpperArm')[0]), neck=g('Head')[1] - g('L_UpperArm')[1] - .02, head=float(hv[:, 1].max() - g('Head')[1]), upperArm=d('L_UpperArm', 'L_Forearm'), foreArm=d('L_Forearm', 'L_Hand'), thigh=d('L_Thigh', 'L_Calf'), shin=d('L_Calf', 'L_Foot'), ankle=float(g('L_Foot')[1]), bulk=float(info.get('bulk', 1)))
    meta = dict(id=fid, metrics={k: round(float(v), 4) for k, v in met.items()}, secondary=ch.sec, height=round(float(hv[:, 1].max()), 3)); os.makedirs(f'{out}/{fid}', exist_ok=True)
    tris = write_glb(f'{out}/{fid}/model.glb', ch, prims, mats, meta)
    for k, im in ch.tex.items():
        a = Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)); a = a.resize((a.width // 2, a.height // 2), Image.LANCZOS) if k.endswith(('orm', 'zone')) else a; a.save(f'{out}/{fid}/{k}.webp', quality=90 if 'normal' in k else 86, method=4)
    if 'opac' in ch.parts:
        im = tga(ch.head_src, 'opacity_color').resize((1024, 1024), Image.LANCZOS); o = np.asarray(im, np.float32) / 255
        if info.get('hair'): l = lum(o); md = np.median(l[o[..., 3] > .6]); o = np.concatenate([np.clip(hexc(info['hair'])[None, None] * np.clip(l / md, .3, 2.2)[..., None], 0, 1), o[..., 3:]], -1)
        Image.fromarray((o * 255).astype(np.uint8), 'RGBA').save(f'{out}/{fid}/opac.webp', quality=86)
    json.dump(meta, open(f'{out}/{fid}/meta.json', 'w')); print(f'{fid}: {tris} tris, {len(ch.bones)} bones, {len(prims)} prims, h={meta["height"]}, {os.path.getsize(f"{out}/{fid}/model.glb") // 1024}KB, {time.time() - t0:.1f}s', flush=True)

# lashes only: drop the source hair cards but keep eyelashes
def drop_hair(ch, keep=.045, kill=None):
    if 'opac' not in ch.parts: return
    p = ch.parts['opac']
    if kill: u = p.uv.mean(1); p = p.pick(~kill(u[:, 0], u[:, 1]))
    c = p.v[p.f].mean(1); e = ch.L['eye']; d = np.minimum(np.linalg.norm(c - e, axis=1), np.linalg.norm(c - e * [-1, 1, 1], axis=1)); m = d < keep
    if m.any(): ch.parts['opac'] = p.pick(m)
    else: del ch.parts['opac']
def az_line(front, side, back, temple=None):
    """Hairline elevation as a function of azimuth, in degrees."""
    xs = np.radians([0, 38, 62, 95, 130, 180]); ys = np.radians([front, front if temple is None else temple, (front + side) / 2, side, back, back]); return lambda az: float(np.interp(abs(az), xs, ys))


# ---------------------------------------------------------------------------- looks shared by several recipes
def man(body, head=None, **k): ch = Char(body, head or body); ch.reshape(**prop(**k)); return ch
def suited(ch, skin, tie='silk|#b8121e|.34|0|C', tl=.60, hemk=.45, shirt=None, over=None):
    suit_hem(ch, hemk); paint_body(ch, suit(ch), skin, over=over)
    if tie: long_tie(ch, tie, tl)
def split(ch, skin, over=None, extra=None, **k): # A upper garment, B legs
    z = {'A': lambda c: ~c['lgi'] & ~c['foot'] & ~c['hand'], 'B': lambda c: c['lgi'] & ~c['foot'] & ~c['hand']}; z.update(extra or {}); paint_body(ch, z, skin, over=over, **k)
def dark_shoes(k=.22):
    def f(out, N, S, Z, c): m = blur((c['foot'] & c['cov']).astype(float), 1)[..., None]; return out * (1 - m) + out * k * m, N, S, Z
    return f
def shoulder_pads(ch, mat, r=(.095, .075, .10), dy=.028, layers=2, trim=None):
    for s in 'LR':
        c = ch.bpos[ch.bi[f'{s}_UpperArm']]; sg = 1 if s == 'L' else -1
        for i in range(layers):
            v, f = lathe([(1e-3, 1), (.45, .9), (.8, .58), (1.0, .06), (1.03, -.12), (.96, -.10)][::-1], 26); v = v * np.array(r) * (1 + i * .10); v = rot(v, (0, 0, 1), -sg * (26 + i * 22)); ch.add(v + c + [sg * (.012 + i * .034), dy - i * .046, 0], f, mat, f'{s}_UpperArm')
            if trim: a = np.linspace(0, 2 * np.pi, 30); q = np.stack([np.sin(a) * 1.03, np.full(30, -.10), np.cos(a) * 1.03], 1) * np.array(r) * (1 + i * .10); q = rot(q, (0, 0, 1), -sg * (26 + i * 22)); v, f = tube(q + c + [sg * (.012 + i * .034), dy - i * .046, 0], .005, 6, False); ch.add(v, f, trim, f'{s}_UpperArm')
def torso_ray(ch, arm=.0):
    """Ray caster against the torso, neck and upper chest only, so arms never block the tailoring rays."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    b, h = ch.parts['body'], ch.parts['head']; kb = (tw(ch, b.v, b)[b.f] > arm).all(1); kh = (h.v[h.f][..., 1].max(1) < ch.bpos[ch.bi['Neck']][1] + .075) & (np.abs(h.eye[h.f]).max(1) < .1); t = BVHTree.FromPolygons(np.vstack([b.v, h.v]).tolist(), np.vstack([b.f[kb], h.f[kh] + len(b.v)]).tolist())
    def ray(o, d, m=2.): q = t.ray_cast(Vector(o), Vector(d), m); return None if q[0] is None else np.array(q[0])
    return ray
def wrap(ch, O, D, mat, off, sm=1.6, closed=True, relief=None, far=.45, lip=.012):
    """Hammered plate: a smooth grid (rows x angles) shrink-wrapped to the torso from outside. O, D: origins and outward directions."""
    from scipy.ndimage import gaussian_filter
    ray = torso_ray(ch); n, m = D.shape[:2]; R = np.full((n, m), np.nan)
    for i in range(n):
        for j in range(m):
            q = ray(O[i, j] + D[i, j] * far, -D[i, j], far)
            if q is not None: R[i, j] = np.linalg.norm(q - O[i, j])
    mode = ('nearest', 'wrap' if closed else 'nearest'); ok = ~np.isnan(R); w = gaussian_filter(ok.astype(float), 3, mode=mode); f = gaussian_filter(np.where(ok, R, 0), 3, mode=mode) / np.maximum(w, 1e-3); R = np.where(ok, R, f); S = gaussian_filter(R, sm, mode=mode); S = gaussian_filter(np.maximum(S, R - off * .35), .8, mode=mode) + off
    if relief is not None: S = S + relief
    rows = [S[0] - lip, *S, S[-1] - lip]; oo = np.concatenate([O[:1], O, O[-1:]]); dd = np.concatenate([D[:1], D, D[-1:]]); V = (oo + dd * np.array(rows)[..., None]).reshape(-1, 3); FF = []; n += 2; e = m if closed else m - 1
    for i in range(n - 1):
        for j in range(e): a, b = i * m + j, i * m + (j + 1) % m; FF += [[a, b, a + m], [b, b + m, a + m]]
    FF = np.array(FF); q = Part(V, FF, np.zeros((len(FF), 3, 2)), np.zeros((len(V), len(ch.bones))), 'x').normals()
    if (q * dd.reshape(-1, 3)).sum() < 0: FF = FF[:, ::-1]
    return ch.add(V, FF, mat)
def cuirass(ch, mat, off=.018, y0=None, trim=None, abs_=True, straps=True):
    y0 = y0 or ch.bpos[ch.bi['Spine']][1] - .02; N, S = ch.bpos[ch.bi['Neck']], ch.bpos[ch.bi['L_UpperArm']]; m, n = 72, 40; a = np.linspace(-np.pi, np.pi, m, endpoint=False); side = np.abs(np.sin(a)) ** 7; top = (N[1] - .030 + .012 * np.abs(np.sin(2 * a))) * (1 - side) + (S[1] - .115) * side; k = np.linspace(0, 1, n)[:, None]; Y = y0 + (top - y0) * k; c = ch.torso(0); cz = c[2] - .005
    O = np.stack([np.zeros((n, m)), Y, np.full((n, m), cz)], -1); D = np.broadcast_to(np.stack([np.sin(a), 0 * a, np.cos(a)], -1), (n, m, 3)).copy(); rel = None
    if abs_:
        t = (Y - y0) / (N[1] - y0); x = np.sin(a)[None] * .15; f = (np.cos(a) > .2)[None] * 1.; rel = -.006 * np.exp(-(x / .009) ** 2) * (t < .82) * (t > .04)
        for yy in (.20, .34, .48): rel = rel - .005 * np.exp(-((t - yy) / .022) ** 2) * sstep(.085, .06, np.abs(x))
        rel = rel - .006 * np.exp(-((t - .60 + .10 * (np.abs(x) / .1) ** 2) / .022) ** 2) * sstep(.12, .09, np.abs(x)); rel = rel + .007 * np.exp(-(((np.abs(x) - .072) / .05) ** 2 + ((t - .74) / .11) ** 2)); rel = rel * f
    wrap(ch, O, D, mat, off, relief=rel)
    for s in (1, -1) if straps else ():   # shoulder straps joining breast and back plates
        ray = torso_ray(ch); P = []
        for q in np.linspace(-1, 1, 13):
            h = ray([s * S[0] * .60, 2.4, N[2] + .01 + q * .085], [0, -1, 0], 3); P.append(h if h is not None else (P[-1] if P else np.array([s * S[0] * .6, N[1] - .02, N[2] + q * .085])))
        P = np.array(P); P[1:-1] = (P[:-2] + P[1:-1] * 2 + P[2:]) / 4; P[:, 1] += off * .8; w = .030; V = np.concatenate([P + [-w, -.012, 0], P + [-w * .9, 0, 0], P + [w * .9, -.004, 0], P + [w, -.016, 0]]); FF = []
        for r in range(3):
            for i in range(12): e = r * 13 + i; FF += [[e, e + 1, e + 13], [e + 1, e + 14, e + 13]]
        FF = np.array(FF); nn = np.cross(V[FF[24, 1]] - V[FF[24, 0]], V[FF[24, 2]] - V[FF[24, 0]]); ch.add(V, FF if nn[1] > 0 else FF[:, ::-1], mat)
    if trim: belt_at(ch, y0 + .004, .014, trim, off=off + .004)
def collar_disc(ch, e0, e1, mat, off=.009, side=22, rows=9):
    """Broad collar band between two elevations (degrees) seen from inside the upper chest."""
    N = ch.bpos[ch.bi['Neck']]; m = 64; a = np.linspace(-np.pi, np.pi, m, endpoint=False); k = np.linspace(0, 1, rows)[:, None]; sd = np.abs(np.sin(a)) ** 2; E = np.radians((e0 + (e1 - e0) * k) + sd * side * (1 - (e0 + (e1 - e0) * k) / 70)); O = np.broadcast_to(np.array([0, N[1] - .085, N[2] + .01]), (rows, m, 3)); D = np.stack([np.sin(a) * np.cos(E), np.sin(E), np.cos(a) * np.cos(E)], -1); wrap(ch, O, D, mat, off, sm=1.2, lip=.007)
def pteruges(ch, mat, stud, y=None, L=.26, n=18, off=.02):
    """Hanging leather strips around the hips on a simulated ring."""
    y = y or ch.bpos[ch.bi['Spine']][1] - .02; N = n * 3 + 1; a = np.radians(np.linspace(-180, 180, N)); r = ring(ch, y, N, off=off); r[-1] = r[0]; c = ch.torso(y); o = norm((r - c) * [1, 0, 1]); b = r + o * .085 - [0, L, 0]; ch.cloth('skirt', 'Pelvis', r, b, 7, mat, 8, 2, closed=True, stiff=.45, wave=.0, thick=.007, scallop=.0)
    for i in range(n): k = i * 3 + 1; q = r[k] * .12 + b[k] * .88; j = int(i / n * 8) % 8; v, f = sphere(q + o[k] * .006, [.009, .009, .005], 10, 6); ch.add(v, f, stud, f'skirt{j}_1')
def skirt(ch, name, mat, y, y1, flare=.10, n=61, chains=8, bones=3, off=.012, stiff=.3, a0=-180, a1=180, wave=.012, rows=12, parent='Pelvis'):
    r = ring(ch, y, n, a0, a1, off=off); 
    if a1 - a0 >= 359: r[-1] = r[0]
    c = ch.torso(y); o = norm((r - c) * [1, 0, 1]); b = r + o * flare; b[:, 1] = y1; ch.cloth(name, parent, r, b, rows, mat, chains, bones, closed=a1 - a0 >= 359, stiff=stiff, wave=wave); return r, b
def hat_base(ch, dy=.0): L = ch.L; return np.array([0, L['skull'][1] + .045 + dy, L['skull'][2]]), float(max(L['ear'][0] - .012, .085))
def tilt(v, c, x=-6, z=0): return rot(rot(v, (1, 0, 0), x, c), (0, 0, 1), z, c)
def natural_hair(ch, col, info): info['hair'] = col; return info

def button(ch, y, mat, r=.0085, x=0):
    z = front_z(ch, x, y, parts=('body', ch.extra[-1]) if False else ('body',)); z = max(z, max((p.v[(np.abs(p.v[:, 0] - x) < .03) & (np.abs(p.v[:, 1] - y) < .03)][:, 2].max(initial=-9) for p in ch.extra if len(p.v) > 400 and not p.mat.startswith('hair')), default=-9)); v, f = sphere([x, y, z + .001], [r, r, .005], 12, 6); ch.add(v, f, mat, 'Spine2' if y > ch.bpos[ch.bi['Spine1']][1] else 'Spine')
def pocket_square(ch, mat, x=.10, y=None):
    y = y or ch.bpos[ch.bi['Spine2']][1] + .035; near = lambda p: p.v[(np.abs(p.v[:, 0] - x) < .03) & (np.abs(p.v[:, 1] - y) < .03)][:, 2].max(initial=-9); z = max([front_z(ch, x, y)] + [near(p) for p in ch.extra if len(p.v) > 400 and not p.mat.startswith('hair')])
    V = np.array([[-.022, -.008, 0], [-.024, .016, .003], [-.008, .010, .008], [.0, .030, .004], [.010, .009, .008], [.022, .020, .003], [.022, -.008, 0]]) + [x, y, z + .001]; ch.add(V, [[0, 2, 1], [0, 4, 2], [2, 4, 3], [0, 6, 4], [4, 6, 5]], mat, 'Spine2')
def chain_neck(ch, mat, r=.0026, drop=.115, w=.088):
    ray = surf(ch, ('body', 'head')); y0 = ch.bpos[ch.bi['Neck']][1]; P = []
    for t in np.linspace(-1, 1, 41):
        x = t * w * (1 - .12 * abs(t) ** 6); y = y0 + .012 - drop * (1 - abs(t) ** 2.4); h = ray([x, y, 1.5], [0, 0, -1], 3)
        if h is not None: P.append(h + [0, 0, .0035])
    P = np.array(P)
    for _ in range(4): P[1:-1] = P[1:-1] * .5 + (P[:-2] + P[2:]) * .25; P[1:-1, 2] += .0004
    back = []
    for s, e in ((-1, P[0]), (1, P[-1])):
        q = []
        for k in np.linspace(.1, 1, 9): h = ray([e[0] * (1 - .55 * k * k), 2.2, e[2] - .12 * k], [0, -1, 0], 3); h2 = ray([e[0] * 2.2, e[1] + .03 * k, e[2] - .12 * k], [-s, 0, 0], 2); q.append((h2 if h2 is not None and abs(h2[0]) < abs(e[0]) * 1.4 else e * [1 - .4 * k, 1, 1] + [0, .03 * k, -.12 * k]) + [s * .003, 0, 0])
        back.append(q)
    P = np.vstack([np.array(back[0])[::-1], P, np.array(back[1])]); v, f = tube(P, r, 6, False); ch.add(v, f, mat, 'Spine2')

def vest_field(ch, y0, y1, arm=.93, dip=0.):
    """Sleeveless garment: hem at y0, collar at y1, arm holes around the shoulder joints, optional front V."""
    a = ch.bpos[ch.bi['L_UpperArm']]; c = ch.torso(0)
    def f(v, p):
        x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; hole = np.sqrt(((x - a[0] * 1.06) / .062) ** 2 + ((y - a[1] + .045) / .115) ** 2) - 1; armw = arm_mask(p, ch) + sum(p.W[:, ch.bi[f'{s}_UpperArm']] for s in 'LR')
        g = np.minimum(np.minimum(y - y0, y1 - y), np.minimum(hole * .06, (.72 - armw) * .1)); g = np.where(x > a[0] * 1.02, np.minimum(g, (a[1] - .10 - y)), g)
        if dip: g = np.minimum(g, np.where(z > c[2], (x - np.clip((y - (y1 - dip)) / dip, 0, 1) * .075), 1))
        return g
    return f

# ---------------------------------------------------------------------------- headwear, armour and trim for the historical fighters
def head_fit(ch, el=24, off=.006):
    """Centre, half width and half depth of the skull at hat-band height."""
    sc = Scalp(ch); y = sc.hit(Scalp.dir(np.pi / 2, np.radians(el)))[1]; g = lambda d: np.array(sc.bvh.ray_cast(sc.V([0, y, sc.c[2]] + np.array(d) * .4), sc.V(-np.array(d, float)), .6)[0] or sc.c); f, b, r = g([0, 0, 1])[2], g([0, 0, -1])[2], g([1, 0, 0])[0]
    return np.array([0, y, (f + b) / 2]), r + off, (f - b) / 2 + off
def put(ch, m, mat, bone='Head', **k): ch.add(m[0], m[1], mat, bone, **k)
def brimmed(ch, mat, band, crown, brim=1.45, curl=.02, dip=.012, el=24, x=-7, z=0, off=.007):
    c, rx, rz = head_fit(ch, el, off); v, f = lathe([(1.0, -.012), (1.02, -.004), (brim * .8, .0), (brim, curl), (brim * 1.005, curl + .005), (brim * .8, .007), (1.03, .006)] + crown, 48); a = np.arctan2(v[:, 0], v[:, 2]); r = np.hypot(v[:, 0], v[:, 2]); v[:, 1] -= dip * np.cos(2 * a + np.pi) * -1 * np.clip((r - 1.03) / (brim - 1), 0, 1) * (v[:, 1] < .05); v = v * [rx, 1, rz] + c; put(ch, (tilt(v, c, x, z), f), mat)
    if band: b = [(1.012, .006), (1.03, .010), (1.03, .034), (1.012, .038)]; v, f = lathe(b, 48); put(ch, (tilt(v * [rx, 1, rz] + c, c, x, z), f), band)
def bicorne(ch, mat, trim, cockade):
    c, rx, rz = head_fit(ch, 22, .008); U, Vn = 41, 12; W = rx * 2.05; V, FF = [], []; edge = []
    H = lambda u: .155 * (1 - abs(u) ** 2.2) ** .6 + .018; lo = lambda u: -.018 * abs(u) ** 2 - .010 + .03 * abs(u) ** 5
    for sg in (1, -1):
        base = len(V)
        for i in range(U):
            u = i / (U - 1) * 2 - 1; x = u * W; q = x / (rx * 1.04); zf = rz * np.sqrt(max(1 - q * q, 0)) if abs(q) < 1 else 0; zf = max(zf, .016 * (1 - .5 * abs(u)))
            for j in range(Vn): v = j / (Vn - 1); flare = .020 * np.sin(v * np.pi) * (1 - u * u); V.append(c + [x, lo(u) + v * H(u), sg * (zf * (1 - v ** 1.6) + flare + .007)])
            if sg == 1: edge.append(c + [x, lo(u) + H(u), 0])
        for i in range(U - 1):
            for j in range(Vn - 1): a = base + i * Vn + j; t = [[a, a + Vn, a + 1], [a + 1, a + Vn, a + Vn + 1]]; FF += t if sg > 0 else [q[::-1] for q in t]
    V = np.array(V); put(ch, (tilt(V, c, -4), FF), mat); v, f = tube(tilt(np.array(edge), c, -4), .0075, 8); put(ch, (v, f), trim)
    p = tilt(np.array([c + [rx * .55, .085, rz * .55 + .030]]), c, -4)[0]
    for r, m, d in ((.026, 'silk|#a80f16|.4|0', 0), (.018, 'silk|#f0ede4|.4|0', .004), (.010, 'silk|#24407c|.4|0', .008)): v, f = sphere(p + [0, 0, d], [r, r, .005], 18, 6); put(ch, (v, f), m)
def laurel(ch, mat, el=30, n=13):
    c, rx, rz = head_fit(ch, el, .010); V, FF, k = [], [], 0
    for s in (1, -1):
        for i in range(n):
            for lay in (0, 1):
                a = np.radians(12 + i / (n - 1) * 150); p = c + [s * np.sin(a) * rx, .010 * lay + .006 * np.sin(i), np.cos(a) * rz]; o = norm(np.array([s * np.sin(a) / rx, 0, np.cos(a) / rz])); t = norm(np.array([-s * np.cos(a) * rx, 0, np.sin(a) * rz])); up = np.array([0, 1., 0]); d = norm(t + up * (.75 if lay else -.45) + o * .35); w = norm(np.cross(d, o)); L, B = .040, .011
                V += [p, p + d * L * .45 + w * B + o * .002, p + d * L, p + d * L * .45 - w * B + o * .002, p + d * L * .45 + o * .007]; FF += [[k, k + 1, k + 4], [k + 1, k + 2, k + 4], [k + 2, k + 3, k + 4], [k + 3, k, k + 4], [k + 1, k, k + 3], [k + 1, k + 3, k + 2]]; k += 5
    put(ch, (np.array(V), np.array(FF)), mat); a = np.radians(np.linspace(-165, 165, 50)); v, f = tube(c + np.stack([np.sin(a) * rx, 0 * a, np.cos(a) * rz], 1), .004, 6); put(ch, (v, f), mat)
def limb_field(ch, a, b, t0, t1):
    def f(v, p):
        g = np.full(len(v), -1.)
        for s in 'LR': A, B = ch.bpos[ch.bi[f'{s}_{a}']], ch.bpos[ch.bi[f'{s}_{b}']]; d = B - A; L = np.linalg.norm(d); t = ((v - A) @ d) / L / L; w = sum(p.W[:, i] for n, i in ch.bi.items() if n.startswith(s + '_') and any(k in n for k in ('Arm', 'arm', 'Hand', 'Finger') if 'arm' in a.lower()) or n.startswith(s + '_') and 'arm' not in a.lower() and any(k in n for k in ('Thigh', 'Calf', 'Foot', 'Toe'))); g = np.maximum(g, np.minimum(np.minimum(t - t0, t1 - t) * L, (w - .5) * .1))
        return g
    return f
def limb_plate(ch, a, b, t0, t1, mat, off=.009, trim=None, smooth=2):
    ch.shell(limb_field(ch, a, b, t0, t1), off, mat, smooth=smooth)
    if trim:
        for t in (t0, t1): h = .012; ch.shell(limb_field(ch, a, b, t - .025, t + .025), off + .004, trim, smooth=1, hide=False, fine=True)
def sash(ch, mat, w=.05, x0=-.115, x1=.17, y1=None, trim=None):
    y1 = y1 or ch.bpos[ch.bi['Spine']][1]; ray = surf(ch); n = ch.bpos[ch.bi['Neck']]; P = []; up = ray([x0, 2.2, n[2] - .01], [0, -1, 0], 3)
    for back in (0, 1):
        t = np.linspace(0, 1, 18)
        for k in (t if not back else t[::-1]):
            x = x0 + (x1 - x0) * k; y = up[1] - .02 + (y1 - up[1] + .02) * k; h = ray([x, y, -1.5 if back else 1.5], [0, 0, 1 if back else -1], 3); P.append(h if h is not None else np.array([x, y, P[-1][2] if P else n[2]]))
        if not back: e = ch.torso(y1); h = ray([1.2, y1 - .01, n[2] - .02], [-1, 0, 0], 3)
        if not back and h is not None and abs(h[0]) < .3: P.append(h)
    P.append(up + [0, .0, -.03]); P.append(up); P = np.array(P); m = len(P)
    for _ in range(3): P = P * .5 + (np.roll(P, 1, 0) + np.roll(P, -1, 0)) * .25
    c = np.array([ch.torso(y)[2] for y in P[:, 1]]); O = norm(np.stack([P[:, 0] * .8, np.clip(P[:, 1] - n[1] + .02, 0, 1) * 6, P[:, 2] - c], 1)); T = norm(np.roll(P, -1, 0) - np.roll(P, 1, 0)); B = norm(np.cross(O, T)); V, FF = [], []; row = [(-1, .002), (-.9, .012), (0, .015), (.9, .012), (1, .002)]
    for b, o in row: V.append(P + B * b * w + O * o)
    for r in range(4):
        for i in range(m): a, b2 = r * m + i, r * m + (i + 1) % m; FF += [[a, a + m, b2], [b2, a + m, b2 + m]]
    V = np.concatenate(V); FF = np.array(FF); q = Part(V, FF, np.zeros((len(FF), 3, 2)), ch.nearest_w(V), 'x').normals(); O5 = np.tile(O, (5, 1)); FF = FF[:, ::-1] if (q * O5).sum() < 0 else FF; ch.add(V, FF, mat)
    if trim:
        for b in (-.82, .82): v, f = tube(np.vstack([P + B * b * w + O * .014, (P + B * b * w + O * .014)[:1]]), .0035, 6, False); ch.add(v, f, trim)
def fur(ch, P, N, bone, color, L=.045, w=.022, per=6, seed=1, down=.4):
    r = np.random.default_rng(seed); CV, CF, CU, CN = [], [], [], []; k = 0; SEG = 3; W = ch.nearest_w(np.repeat(P, per * (SEG + 1) * 2, 0)) if bone is None else ch.rigid(len(P) * per * (SEG + 1) * 2, bone)
    for p, n in zip(P, N):
        for _ in range(per):
            T = norm(n + r.normal(0, .55, 3) - [0, down, 0]); S = norm(np.cross(T, n + r.normal(0, .3, 3))); l = L * r.uniform(.6, 1.25); o = p + r.normal(0, .010, 3) - n * .004; c = r.integers(0, 3); x0 = .5 + c * .125; t = np.linspace(0, 1, SEG + 1); pts = o + T * (t * l)[:, None] - np.array([0, 1, 0]) * (t ** 2 * l * .3)[:, None]; wt = w * np.array([.8, 1, .8, .4]) * r.uniform(.7, 1.2)
            CV.append(np.stack([pts - S * wt[:, None] / 2, pts + S * wt[:, None] / 2], 1).reshape(-1, 3)); vv = .995 - t * .985; CU.append(np.stack([np.stack([np.full(SEG + 1, x0 + .004), vv], 1), np.stack([np.full(SEG + 1, x0 + .121), vv], 1)], 1).reshape(-1, 2)); CN.append(np.repeat(norm(n + T * .4)[None], (SEG + 1) * 2, 0))
            for g in range(SEG): a = k + g * 2; CF += [[a, a + 1, a + 2], [a + 1, a + 3, a + 2]]
            k += (SEG + 1) * 2
    CF = np.array(CF); CU = np.concatenate(CU); ch.extra.append(Part(np.concatenate(CV), CF, CU[CF], W, 'hair_card', nrm=np.concatenate(CN), extras=dict(color=color)))
def epaulette(ch, mat):
    for s in 'LR':
        c = ch.bpos[ch.bi[f'{s}_UpperArm']]; sg = 1 if s == 'L' else -1; h = surf(ch)([c[0] + sg * .012, 2.3, c[2]], [0, -1, 0], 3); y = h[1] + .008; o = np.array([c[0] + sg * .012, y, c[2]]); v, f = lathe([(1e-3, .012), (.6, .010), (.95, .003), (1, -.006), (.9, -.010)][::-1], 26); v = rot(v * [.062, 1, .066], (0, 0, 1), -sg * 20) + o; ch.add(v, f, mat, f'{s}_UpperArm'); st, sf = box(o + [-sg * .062, .012, 0], [.045, .005, .026]); ch.add(rot(st, (0, 0, 1), -sg * 12, o), sf, mat, f'{s}_Clavicle')
        for a in np.radians(np.linspace(-95, 95, 19)): p = o + rot(np.array([[sg * np.cos(a) * .060, -.004, np.sin(a) * .064]]), (0, 0, 1), -sg * 20)[0]; v, f = tube([p, p + [sg * .010 * np.cos(a), -.022, .004 * np.sin(a)], p + [sg * .010 * np.cos(a), -.048, .004 * np.sin(a)]], [.0048, .0052, .0042], 5); ch.add(v, f, mat, f'{s}_UpperArm')
