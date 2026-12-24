"""Tailoring helpers shared by the fighter recipes, plus the GLB/texture export."""
import sys, time, subprocess
from charlib import *
from hairlib import hair, beard_cards, strand_atlas, Scalp
from paint import paint_head, paint_body, default_beard, match_neck
F = {}
def fighter(fn): F[fn.__name__] = fn; return fn

# ---------------------------------------------------------------------------- shared tailoring
HERO = dict(ShoulderW=1.13, UpperArm=(1.02, 1.24, 1.24), Forearm=(1.0, 1.2, 1.2), Hand=(1.14, 1.16, 1.16), Finger=(1.1, 1.14, 1.14), Clavicle=(1, 1.1, 1.1),
            Spine2=(1.0, 1.12, 1.14), Spine1=(1.0, 1.08, 1.1), Spine=(1.0, 1.04, 1.05), Pelvis=(1, 1.02, 1.02), Neck=(.92, 1.24, 1.2), Head=(1.19, 1.19, 1.19), Thigh=(1.03, 1.14, 1.14), Calf=(1.02, 1.12, 1.12), Foot=(1.05, 1.1, 1.1), Toe0=(1.05, 1.1, 1.1))
def prop(**k): d = dict(HERO); d.update(k); return d
def suit(c): return {'A': lambda c: ~c['hand'] & ~c['foot'] & (c['L'] < .30) & ~((c['y'] > .862) & (c['x'] > .33) & (c['x'] < .64)), 'C': lambda c: (c['y'] > .862) & (c['x'] > .33) & (c['x'] < .64) & c['cov'], 'B': lambda c: ~c['hand'] & ~c['foot'] & (c['L'] >= .30) & ~((c['y'] > .862) & (c['x'] > .33) & (c['x'] < .64))}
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
def ring(ch, y, n, a0=-180, a1=180, off=.01, parts=('body',), rmax=.6):
    """Points around the body at height y. Angle 0 is front, +90 the fighter's left."""
    ray = surf(ch, parts); c = ch.torso(y); out = []
    for a in np.radians(np.linspace(a0, a1, n)):
        d = np.array([np.sin(a), 0, np.cos(a)]); h = ray(c + d * rmax, -d, rmax); r = np.linalg.norm(h - c) if h is not None else .15; out.append(c + d * (r + off))
    return np.array(out)
def arm_mask(p, ch): return sum(p.W[:, ch.bi[f'{s}_{b}']] for s in 'LR' for b in ('Forearm', 'Hand')) + sum(p.W[:, i] for b, i in ch.bi.items() if 'Finger' in b)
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
def bow(ch, mat, y=None, w=.062, h=.026):
    y = y or ch.bpos[ch.bi['Neck']][1] - .03; z = front_z(ch, 0, y) + .012; V, FF = [], []; n, m = 17, 7
    for i in range(n):
        t = i / (n - 1) * 2 - 1; hh = h * (.38 + .62 * abs(t) ** .6)
        for j in range(m): q = j / (m - 1) * 2 - 1; V.append([t * w, y + q * hh + .002 * np.sin(t * 9), z + .011 * (1 - q * q) * (.6 + .4 * np.sin(abs(t) * 3)) - .012 * abs(t)])
    for i in range(n - 1):
        for j in range(m - 1): a = i * m + j; FF += [[a, a + m, a + 1], [a + 1, a + m, a + m + 1]]
    ch.add(np.array(V), FF, mat, 'Spine2'); v, f = sphere([0, y, z + .008], [.013, .017, .010], 12, 8); ch.add(v, f, mat, 'Spine2')
def pin(ch, x, y, mat='metal|#d9a441|.25|1', r=.011):
    z = front_z(ch, x, y); v, f = sphere([x, y, z + .002], [r, r, .004], 14, 6); ch.add(v, f, mat, 'Spine2')
def cape(ch, mat, lining=None, y1=.28, half=100, chains=5, bones=4, w=1.35, off=.03, stiff=.18, clasp='metal|#d9a441|.28|1', yt=None):
    yt = yt or ch.bpos[ch.bi['Neck']][1] - .015; N = 26; ang = np.radians(np.linspace(180 - half, 180 + half, N)); c = ch.torso(yt); ray = surf(ch, ('body', 'head')); top = []
    for a in ang:
        s = np.sin(a); x = s * .19 * w / 1.2; h = ray([x, 2.4, c[2] - .03 + np.cos(a) * .05 - .02], [0, -1, 0], 3); y = (h[1] if h is not None else yt) + .012; top.append([x, min(y, yt + .06), c[2] - .02 + np.cos(a) * .10])
    top = np.array(top); bot = np.stack([np.sin(ang) * .42 * w, np.full(N, y1), c[2] - .12 + np.cos(ang) * .2], 1); ch.cloth('cape', 'Spine2', top, bot, 14, mat, chains, bones, stiff=stiff, wave=.02, thick=.008)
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
def drop_hair(ch, keep=.045):
    if 'opac' not in ch.parts: return
    p = ch.parts['opac']; c = p.v[p.f].mean(1); e = ch.L['eye']; d = np.minimum(np.linalg.norm(c - e, axis=1), np.linalg.norm(c - e * [-1, 1, 1], axis=1)); m = d < keep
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
    z = {'A': lambda c: ~c['low'] & ~c['hand'], 'B': lambda c: c['low'] & ~c['foot'] & ~c['hand']}; z.update(extra or {}); paint_body(ch, z, skin, over=over, **k)
def dark_shoes(k=.22):
    def f(out, N, S, Z, c): m = blur((c['foot'] & c['cov']).astype(float), 1)[..., None]; return out * (1 - m) + out * k * m, N, S, Z
    return f
def shoulder_pads(ch, mat, r=(.095, .075, .10), dy=.028, layers=2, trim=None):
    for s in 'LR':
        c = ch.bpos[ch.bi[f'{s}_UpperArm']]; sg = 1 if s == 'L' else -1
        for i in range(layers):
            v, f = lathe([(1e-3, 1), (.45, .9), (.8, .58), (1.0, .06), (1.03, -.12), (.96, -.10)], 26); v = v * np.array(r) * (1 + i * .10); v = rot(v, (0, 0, 1), -sg * (34 + i * 24)); ch.add(v + c + [sg * (.012 + i * .034), dy - i * .046, 0], f, mat, f'{s}_UpperArm')
            if trim: a = np.linspace(0, 2 * np.pi, 30); q = np.stack([np.sin(a) * 1.03, np.full(30, -.10), np.cos(a) * 1.03], 1) * np.array(r) * (1 + i * .10); q = rot(q, (0, 0, 1), -sg * (34 + i * 24)); v, f = tube(q + c + [sg * (.012 + i * .034), dy - i * .046, 0], .005, 6, False); ch.add(v, f, trim, f'{s}_UpperArm')
def cuirass(ch, mat, off=.013, y0=None, trim=None, abs_=True):
    y0 = y0 or ch.bpos[ch.bi['Spine']][1] - .02; ny = ch.bpos[ch.bi['Neck']][1]
    m = lambda v, p: (torso_only(ch)(v, p)) & (v[:, 1] > y0) & (v[:, 1] < ny - .02) & (np.abs(v[:, 0]) < ch.bpos[ch.bi['L_UpperArm']][0] * .92)
    q = ch.shell(m, off, mat, smooth=3); c = ch.torso(0)
    if abs_:   # chase a muscle pattern into the plate
        f = q.v[:, 2] > c[2]; x, y = q.v[:, 0], q.v[:, 1]; t = (y - y0) / (ny - y0); g = np.zeros(len(q.v)); g -= .0055 * np.exp(-(x / .008) ** 2) * (t < .8) * (t > .05)
        for yy in (.22, .36, .50): g -= .005 * np.exp(-((t - yy) / .022) ** 2) * (np.abs(x) < .075)
        for sg in (1, -1): g += .013 * np.exp(-(((x - sg * .075) / .062) ** 2 + ((t - .70) / .12) ** 2)); g += .004 * np.exp(-(((x - sg * .036) / .03) ** 2 + ((t % .14 - .07) / .05) ** 2)) * (t < .55)
        q.v[:, 2] += g * f
    if trim:
        for yy in (y0 + .004,): belt_at(ch, yy, .014, trim, off=off + .006)
def pteruges(ch, mat, stud, y=None, L=.26, n=18, off=.02):
    """Hanging leather strips around the hips on a simulated ring."""
    y = y or ch.bpos[ch.bi['Spine']][1] - .02; N = n * 3 + 1; a = np.radians(np.linspace(-180, 180, N)); r = ring(ch, y, N, off=off); r[-1] = r[0]; c = ch.torso(y); o = norm((r - c) * [1, 0, 1]); b = r + o * .055 - [0, L, 0]; ch.cloth('skirt', 'Pelvis', r, b, 7, mat, 8, 2, closed=True, stiff=.45, wave=.0, thick=.007, scallop=.0)
    for i in range(n): k = i * 3 + 1; q = r[k] * .12 + b[k] * .88; j = int(i / n * 8) % 8; v, f = sphere(q + o[k] * .006, [.009, .009, .005], 10, 6); W = ch.nearest_w(v, 'body', 1) * 0; W[:, ch.bi[f'skirt{j}_1']] = 1; ch.add(v, f, stud, W=W)
def skirt(ch, name, mat, y, y1, flare=.10, n=61, chains=8, bones=3, off=.012, stiff=.3, a0=-180, a1=180, wave=.012, rows=12, parent='Pelvis'):
    r = ring(ch, y, n, a0, a1, off=off); 
    if a1 - a0 >= 359: r[-1] = r[0]
    c = ch.torso(y); o = norm((r - c) * [1, 0, 1]); b = r + o * flare; b[:, 1] = y1; ch.cloth(name, parent, r, b, rows, mat, chains, bones, closed=a1 - a0 >= 359, stiff=stiff, wave=wave); return r, b
def hat_base(ch, dy=.0): L = ch.L; return np.array([0, L['skull'][1] + .045 + dy, L['skull'][2]]), float(max(L['ear'][0] - .012, .085))
def tilt(v, c, x=-6, z=0): return rot(rot(v, (1, 0, 0), x, c), (0, 0, 1), z, c)
def natural_hair(ch, col, info): info['hair'] = col; return info
