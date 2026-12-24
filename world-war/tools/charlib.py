"""Character construction kit: recombines, reproportions and sculpts Rocketbox humans into original caricatures,
tailors extra garments / armour / hair onto them, paints textures in UV space and writes compact GLB files."""
import json, struct, os, glob
import bpy  # noqa: registers mathutils
import numpy as np
from PIL import Image, ImageFilter

RB = os.environ.get('ROCKETBOX', '/home/user/microsoft/microsoft-rocketbox')
CACHE = os.environ.get('AVATAR_CACHE', '/tmp/avatar_cache')
rng = np.random.default_rng(7)

def norm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def lin(c): c = np.asarray(c, float); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)

def tga(name, part):
    g = glob.glob(f'{RB}/Assets/*/*/{name}/Textures/*_{part}.tga') + glob.glob(f'{RB}/Assets/*/{name}/Textures/*_{part}.tga')
    return Image.open(g[0]) if g else None

class Part:
    """Triangle soup with shared vertices, per-corner UVs, dense skin weights."""
    def __init__(s, v, f, uv, W, mat, morphs=None, eye=None, nrm=None, smooth=True, extras=None):
        s.v, s.f, s.uv, s.W, s.mat = np.asarray(v, float), np.asarray(f, int), np.asarray(uv, float), np.asarray(W, float), mat
        s.morphs = morphs or {}; s.eye = eye if eye is not None else np.zeros(len(s.v)); s.nrm = nrm; s.smooth = smooth
        s.extras = extras or {}
    def normals(s):
        if s.nrm is not None: return s.nrm
        a, b, c = s.v[s.f[:, 0]], s.v[s.f[:, 1]], s.v[s.f[:, 2]]
        fn = np.cross(b - a, c - a); n = np.zeros_like(s.v)
        for i in range(3): np.add.at(n, s.f[:, i], fn)
        return norm(n)
    def compact(s):
        used, inv = np.unique(s.f, return_inverse=True)
        return Part(s.v[used], inv.reshape(-1, 3), s.uv, s.W[used], s.mat, {k: d[used] for k, d in s.morphs.items()},
                    s.eye[used], None if s.nrm is None else s.nrm[used], s.smooth, s.extras)
    def pick(s, fm, mat=None):
        p = Part(s.v, s.f[fm], s.uv[fm], s.W, mat or s.mat, s.morphs, s.eye, s.nrm, s.smooth, dict(s.extras)); return p.compact()

class Char:
    def __init__(s, body, head=None, lower=None, cut=.0):
        d = np.load(f'{CACHE}/{body}.npz'); s.bones = [b.replace(' ', '_') for b in d['bones']]; s.bi = {b: i for i, b in enumerate(s.bones)}
        s.bpos = d['bpos'].copy(); s.parent = {}
        for b in s.bones: s.parent[b] = s._parent(b)
        s.body_src, s.head_src = body, head or body
        full = lambda d: Part(d['v'], d['f'], d['uv'], d['W'], 'body', {k[2:]: d[k] for k in d.files if k.startswith('m_')}, d['eye'])
        P = full(d); s.parts = {}
        b = P.pick(d['kind'] == 0, 'body'); b.morphs = {}; s.body_srcs = [body]
        if (d['kind'] == 3).any():   # separately textured headcloth joins the body on a double-width atlas
            Q = P.pick(d['kind'] == 3, 'body'); Q.morphs = {}; s.body_srcs.append(body + ':keffiyeh'); b.uv = b.uv * [.5, 1]; Q.uv = Q.uv * [.5, 1] + [.5, 0]; b = Part(np.vstack([b.v, Q.v]), np.vstack([b.f, Q.f + len(b.v)]), np.vstack([b.uv, Q.uv]), np.vstack([b.W, Q.W]), 'body')
        if lower:   # graft trousers/boots of another avatar; both halves share one double-width atlas
            l = np.load(f'{CACHE}/{lower}.npz'); Q = full(l).pick(l['kind'] == 0, 'body'); Q.morphs = {}; wy = s.bpos[s.bi['Pelvis']][1] + cut; s.body_srcs.append(lower)
            hands = lambda p: p.W[:, [i for n, i in s.bi.items() if any(k in n for k in ('Hand', 'Finger', 'Forearm', 'UpperArm', 'Clavicle'))]].sum(1) > .3
            cy = lambda p: p.v[p.f][..., 1].mean(1); up = (cy(b) > wy - .03) | hands(b)[b.f].any(1); lo = (cy(Q) < wy + .03) & ~hands(Q)[Q.f].any(1)
            torso = Q.uv[..., 0].mean(1); lo &= ~((torso > .30) & (torso < .70) & (Q.uv[..., 1].mean(1) > .16)) if 'Female' not in lower else True
            b, Q = b.pick(up), Q.pick(lo); b.uv = b.uv * [.5, 1]; Q.uv = Q.uv * [.5, 1] + [.5, 0]
            b = Part(np.vstack([b.v, Q.v]), np.vstack([b.f, Q.f + len(b.v)]), np.vstack([b.uv, Q.uv]), np.vstack([b.W, Q.W]), 'body')
        s.parts['body'] = b
        h = d
        if head and head != body:
            h = np.load(f'{CACHE}/{head}.npz'); P = full(h)
        off = s.bpos[s.bi['Neck']] - h['bpos'][s.bi['Neck']]; P.v = P.v + off
        s.parts['head'] = P.pick(h['kind'] == 1, 'head')
        if (h['kind'] == 2).any(): s.parts['opac'] = P.pick(h['kind'] == 2, 'opac')
        s.face = {n: p + off for n, p in zip(h['fbones'], h['fpos'])}
        s.src_hv = s.parts['head'].v.copy(); s.src_bv = s.parts['body'].v.copy(); s.nb0 = s.bpos[s.bi['Neck']][1]; s.src_face = {k: v.copy() for k, v in s.face.items()}
        s.sec = []; s.tex = {}; s.extra = []; s.zones = {}
        s.landmarks()
    @staticmethod
    def lower_jacket(n): return n in ('Business_Male_01', 'Business_Male_02', 'Business_Male_03', 'Business_Male_05', 'Pilot_Male_01', 'Business_Female_02')
    @staticmethod
    def _parent(b):
        if b == 'Pelvis': return None
        t = {'Spine': 'Pelvis', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
        if b in t: return t[b]
        side, n = b.split('_'); n0 = n
        ch = {'Clavicle': 'Spine2', 'UpperArm': f'{side}_Clavicle', 'Forearm': f'{side}_UpperArm', 'Hand': f'{side}_Forearm',
              'Thigh': 'Pelvis', 'Calf': f'{side}_Thigh', 'Foot': f'{side}_Calf', 'Toe0': f'{side}_Foot'}
        if n0 in ch: return ch[n0]
        return f'{side}_Hand' if len(n0) == 7 else f'{side}_{n0[:7] if n0[-1] == "1" else n0[:7] + "1"}'
    def landmarks(s):
        f, h = s.face, s.parts['head'].v
        L = {'eye': f['LEye'], 'browIn': f['LInnerEyebrow'], 'browOut': f['LOuterEyebrow'], 'brow': f['MMiddleEyebrow'], 'nose': f['MNose'],
             'mouth': (f['MUpperLip'] + f['MBottomLip']) / 2, 'corner': f['LMouthCorner'], 'cheek': f['LCheek'], 'jaw': f['LMasseter'],
             'upperLip': f['MUpperLip'], 'lowerLip': f['MBottomLip']}
        ey = L['eye']; front = h[(np.abs(h[:, 0]) < .012) & (h[:, 1] < L['mouth'][1] - .02) & (h[:, 1] > L['mouth'][1] - .07)]
        L['chin'] = front[np.argmax(front[:, 2] - .3 * front[:, 1])] if len(front) else L['mouth'] + [0, -.045, 0]
        e = h[(np.abs(h[:, 1] - ey[1] + .015) < .03)]; L['ear'] = e[np.argmax(e[:, 0])]
        up = h[(np.abs(h[:, 0]) < .1)]; top = up[np.argmax(up[:, 1])]
        L['top'] = top; L['skull'] = np.array([0, ey[1] + .035, s.bpos[s.bi['Head']][2] + .012])
        L['forehead'] = np.array([0, ey[1] + .06, L['brow'][2] - .015]); L['noseBridge'] = np.array([0, ey[1], L['brow'][2]])
        s.L = L
    # ---------------------------------------------------------------- proportions
    def reshape(s, **P):
        """Per-bone thickness/length edits. Keys are bone names (sides mirrored): (length, thickX, thickZ)."""
        n = len(s.bones); axis = np.zeros((n, 3)); S = np.zeros((n, 3, 3))
        child = {b: [c for c in s.bones if s.parent[c] == b] for b in s.bones}
        for i, b in enumerate(s.bones):
            c = child[b]; key = b.split('_')[-1]
            if c:
                pick = {'Spine2': 'Neck', 'Pelvis': 'Spine'}.get(b) or next((x for x in c if x.endswith(('Finger2',))), c[0])
                axis[i] = norm(s.bpos[s.bi[pick]] - s.bpos[i])
            else: axis[i] = axis[s.bi[s.parent[b]]]
            l, tx, tz = P.get(key, P.get(key[:6] if key.startswith('Finger') else '-', (1, 1, 1)))
            a = axis[i]
            if key in ('Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'Foot', 'Toe0'):
                S[i] = np.diag([tx, l, tz])
            else:
                S[i] = tx * np.eye(3) + (l - tx) * np.outer(a, a)
        new = s.bpos.copy()
        for i, b in enumerate(s.bones):
            p = s.parent[b]
            if p is None: continue
            j = s.bi[p]; o = s.bpos[i] - s.bpos[j]
            if b.endswith('Clavicle'): o = o * np.array([P.get('ShoulderW', 1)] * 1 + [1, 1]);
            elif b.endswith('UpperArm'): o = o * P.get('ShoulderW', 1)
            elif b.endswith('Thigh'): o = o * np.array([P.get('HipW', 1), 1, 1])
            elif b.endswith(('Toe0',)): o = S[j] @ o
            elif 'Finger' in b: o = S[j] @ o
            else:
                a = axis[j]; key = p.split('_')[-1]; l = P.get(key, (1, 1, 1))[0]; o = o + (l - 1) * a * (o @ a)
            new[i] = new[j] + o
        for p in s.parts.values(): p.v = s._lbs(p, S, new); p.morphs = {k: np.einsum('vb,bij,vj->vi', p.W, S, d) for k, d in p.morphs.items()}
        hi = s.bi['Head']
        for D in (s.face, s.L):
            for k in D: D[k] = new[hi] + S[hi] @ (D[k] - s.bpos[hi])
        s.bpos = new; s.ground()
    def _lbs(s, p, S, new):
        out = np.zeros_like(p.v)
        for b in range(len(s.bones)):
            w = p.W[:, b:b + 1]
            if w.max() > 0: out += w * (new[b] + (p.v - s.bpos[b]) @ S[b].T)
        return out
    def ground(s):
        y = s.parts['body'].v[:, 1].min()
        for p in s.parts.values(): p.v[:, 1] -= y
        s.bpos[:, 1] -= y
        for D in (s.face, s.L):
            for k in D: D[k] = D[k] - [0, y, 0]
    # ---------------------------------------------------------------- sculpting
    def sculpt(s, ops, parts=('head', 'opac')):
        """ops: (landmark|xyz, radius, scale xyz, move xyz). x is outward; sides are mirrored automatically."""
        for at, r, sc, mv in ops:
            c = np.array(s.L[at] if isinstance(at, str) else at, float); r = np.broadcast_to(np.array(r, float), 3)
            sc, mv = np.array(sc, float), np.array(mv, float)
            for side in ((1, -1) if abs(c[0]) > .004 else (1,)):
                cc = c * [side, 1, 1]; m = mv * [side, 1, 1]
                def disp(v):
                    d = np.sqrt((((v - cc) / r) ** 2).sum(-1)); w = np.clip(1 - d * d, 0, 1)[..., None] ** 2
                    return w * ((v - cc) * (sc - 1) + m), w
                for n in parts:
                    if n not in s.parts: continue
                    p = s.parts[n]; d, w = disp(p.v)
                    for sg, k in ((1, 1), (-1, -1)):
                        e = (p.eye * k) > .5
                        if e.any(): ec = s.L['eye'] * [sg, 1, 1]; d[e] = disp(ec[None])[0]
                    p.v = p.v + d
                    p.morphs = {k: q * (1 + np.where(np.abs(p.eye)[:, None] > .5, 0, w * (sc - 1))) for k, q in p.morphs.items()}
                if side == 1:
                    for k in s.L: s.L[k] = s.L[k] + disp(s.L[k][None])[0][0]
    def bulge(s, c, r, out, parts=('body',), dirn=None):
        """Push body surface outward around a centre (belly, chest, back, shoulders)."""
        for n in parts:
            p = s.parts[n]; nn = p.normals() if dirn is None else np.broadcast_to(norm(np.array(dirn, float)), p.v.shape)
            d = np.sqrt((((p.v - np.array(c)) / np.array(r)) ** 2).sum(-1)); w = np.clip(1 - d * d, 0, 1) ** 2
            p.v = p.v + nn * (w * out)[:, None]
    # ---------------------------------------------------------------- tessellation
    @staticmethod
    def tess(p, alpha=.7):
        n = p.normals(); f = p.f; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); es = np.sort(e, 1)
        u, inv = np.unique(es, axis=0, return_inverse=True); a, b = u[:, 0], u[:, 1]; F = len(f); m = inv.reshape(3, F).T + len(p.v)
        pa, pb = p.v[a], p.v[b]; mid = (pa + pb) / 2
        prj = lambda q, o, k: q - k * ((q - o) * k).sum(-1, keepdims=True)
        ph = (prj(mid, pa, n[a]) + prj(mid, pb, n[b])) / 2
        crease = sstep(.2, .75, (n[a] * n[b]).sum(-1))[:, None]
        nv = mid + (ph - mid) * alpha * crease
        cat = lambda x: np.concatenate([x, (x[a] + x[b]) / 2])
        uv = p.uv; mu = np.stack([(uv[:, 0] + uv[:, 1]) / 2, (uv[:, 1] + uv[:, 2]) / 2, (uv[:, 2] + uv[:, 0]) / 2], 1)
        nf = np.concatenate([np.stack([f[:, 0], m[:, 0], m[:, 2]], 1), np.stack([m[:, 0], f[:, 1], m[:, 1]], 1), np.stack([m[:, 2], m[:, 1], f[:, 2]], 1), m])
        nu = np.concatenate([np.stack([uv[:, 0], mu[:, 0], mu[:, 2]], 1), np.stack([mu[:, 0], uv[:, 1], mu[:, 1]], 1), np.stack([mu[:, 2], mu[:, 1], uv[:, 2]], 1), mu])
        return Part(np.concatenate([p.v, nv]), nf, nu, cat(p.W), p.mat, {k: cat(d) for k, d in p.morphs.items()}, cat(p.eye), None if p.nrm is None else norm(cat(p.nrm)), p.smooth, p.extras)
    # ---------------------------------------------------------------- skeleton helpers
    def add_bone(s, name, parent, pos):
        s.bones.append(name); s.bi[name] = len(s.bones) - 1; s.parent[name] = parent; s.bpos = np.vstack([s.bpos, np.array(pos, float)])
        for p in list(s.parts.values()) + s.extra: p.W = np.hstack([p.W, np.zeros((len(p.v), 1))])
        return s.bi[name]
    def rigid(s, n, bone): W = np.zeros((n, len(s.bones))); W[:, s.bi[bone]] = 1; return W
    def nearest_w(s, v, src='body', k=6):
        from scipy.spatial import cKDTree
        p = s.parts[src]; d, i = cKDTree(p.v).query(v, k=k); w = 1 / (d + 1e-4) ** 2; w /= w.sum(1, keepdims=True); return (p.W[i] * w[..., None]).sum(1)
    def add(s, v, f, mat, bone=None, W=None, uv=None, smooth=True, **ex):
        v, f = np.asarray(v, float), np.asarray(f, int)
        if W is None: W = s.rigid(len(v), bone) if bone else s.nearest_w(v)
        if uv is None: uv = boxuv(v, f)
        elif uv.ndim == 2: uv = uv[f]
        p = Part(v, f, uv, W, mat, smooth=smooth, extras=ex); s.extra.append(p); return p
    def torso(s, y): return s.bpos[s.bi['Spine2']] * [0, 0, 1] + [0, y, 0]
    def cut(s, part, fn): p = s.parts[part]; s.parts[part] = p.pick(~fn(p.v[p.f].mean(1)))
    # ---------------------------------------------------------------- garments grown from the body surface
    def shell(s, mask, offset, mat, src='body', smooth=2, thick=.004, uvscale=1.0, jitter=0, tess=True, hide=True, fine=False, **ex):
        """Duplicate a region of the body, push it out, relax it and close the hem. mask(v, W) -> bool per vertex."""
        p = s.parts[src] if src != 'both' else None
        if src == 'both':   # some bodies borrow their upper chest from the head mesh
            h = s.parts['head']; h = h.pick((np.abs(h.eye[h.f]).max(1) < .1) & (h.v[h.f][..., 1].max(1) < s.bpos[s.bi['Neck']][1] + .06)); b = s.parts['body']; p = Part(np.vstack([b.v, h.v]), np.vstack([b.f, h.f + len(b.v)]), np.vstack([b.uv, h.uv]), np.vstack([b.W, h.W]), 'body')
        m = mask(p.v, p); field = None
        if m.dtype != bool: field, m = m, m > 0; fm = (field[p.f] > -.05).any(1)
        else: fm = m[p.f].all(1)
        if not fm.any(): raise ValueError(f'empty shell {mat}')
        q = p.pick(fm, mat); q.morphs = {}
        if field is not None:
            q.uv = q.uv * 0
            for _ in range(2 if fine else 1): g = mask(q.v, q); q = s.tess(q.pick((g[q.f] > -.05).any(1)), .5)
            q = clip(q, mask(q.v, q)); tess = False
            if not len(q.f): raise ValueError(f'empty shell {mat}')
        # weld by position so seams do not open
        key = np.round(q.v, 4 if src == 'both' else 5); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
        q = Part(q.v[first], inv[q.f], q.uv, q.W[first], mat, extras=ex)
        q.f = q.f[(q.f[:, 0] != q.f[:, 1]) & (q.f[:, 1] != q.f[:, 2]) & (q.f[:, 0] != q.f[:, 2])] if len(q.f) else q.f
        q.uv = boxuv(q.v, q.f) * uvscale
        n = q.normals(); off = offset(q.v) if callable(offset) else offset; v0 = q.v.copy(); offv = np.broadcast_to(np.asarray(off, float), len(q.v)).copy()
        q.v = q.v + n * np.broadcast_to(np.asarray(off, float), len(q.v))[:, None]
        be = boundary(q.f); bset = np.unique(be) if len(be) else np.array([], int)
        nb = neighbours(q.f, len(q.v)); fixed = np.zeros(len(q.v), bool); fixed[bset] = True
        for _ in range(smooth):
            avg = nb @ q.v; q.v = np.where(fixed[:, None], q.v, q.v * .5 + avg * .5); d = ((q.v - v0) * n).sum(1); q.v = q.v + n * np.clip(offv * .85 - d, 0, None)[:, None]
        if len(be):
            bi = np.unique(be); mp = -np.ones(len(q.v), int); mp[bi] = np.arange(len(bi)) + len(q.v); n2 = q.normals()
            inn = q.v[bi] - n2[bi] * (np.mean(np.broadcast_to(np.asarray(off, float), 1)) if np.ndim(off) == 0 else .012) * 1.02 - n2[bi] * thick
            q.v = np.vstack([q.v, inn]); q.W = np.vstack([q.W, q.W[bi]]); a, b = be[:, 0], be[:, 1]
            nf = np.concatenate([np.stack([b, a, mp[a]], 1), np.stack([b, mp[a], mp[b]], 1)]); q.uv = np.concatenate([q.uv, boxuv(q.v, nf) * uvscale]); q.f = np.concatenate([q.f, nf])
        q.eye = np.zeros(len(q.v))
        if hide and src == 'body':
            fi = fm if field is None else (field[p.f] > .012).all(1); inner = np.zeros(len(p.v), bool); inner[np.unique(p.f[fi])] = True; rim = np.unique(p.f[~fi]); inner[rim] = False; p.hidden = getattr(p, 'hidden', np.zeros(len(p.f), bool)) | inner[p.f].all(1)
        if jitter: q.v = q.v + rng.normal(0, jitter, q.v.shape)
        if tess: q = s.tess(q, .6); q.mat = mat; q.extras = ex
        s.extra.append(q); return q
    # ---------------------------------------------------------------- cloth with simulated chains
    def cloth(s, name, parent, top, bottom, rows, mat, chains=4, bones=3, closed=False, thick=.006, wave=.012, stiff=.35, parents=None, blend=.0, scallop=0, **ex):
        """Ruled cloth between two polylines (N x 3). Adds chains of secondary bones that the runtime simulates."""
        top, bottom = np.asarray(top, float), np.asarray(bottom, float); N = len(top); R = rows
        t = np.linspace(0, 1, R + 1); V = np.zeros((R + 1, N, 3))
        for r, k in enumerate(t):
            ease = k ** .8; V[r] = top * (1 - k) + bottom * k; mid = (top + bottom) / 2
            out = norm(np.stack([V[r][:, 0], 0 * V[r][:, 0], V[r][:, 2] - s.torso(0)[2]], -1))
            V[r] += out * (np.sin(np.arange(N) * 2.1) * wave * k)[:, None]
        if scallop: V[-1][:, 1] += scallop * np.abs(np.sin(np.linspace(0, np.pi * chains * 2, N)))
        ci = np.linspace(0, N - 1, chains if not closed else chains + 1).round().astype(int)[:chains]; ids = []
        for c, i in enumerate(ci):
            pb = parents[c] if parents else parent; chain = []
            for b in range(bones):
                ry = b / bones * R; r0 = int(ry); pos = V[r0][i] * (1 - ry + r0) + V[min(r0 + 1, R)][i] * (ry - r0)
                nm = f'{name}{c}_{b}'; s.add_bone(nm, pb if b == 0 else chain[-1], pos); chain.append(nm)
            tip = V[-1][i]; ids.append(chain); s.sec.append(dict(bones=chain, tip=[round(float(x), 4) for x in (tip - s.bpos[s.bi[chain[-1]]])], stiff=stiff, kind=name))
        W = np.zeros(((R + 1) * N, len(s.bones))); pos_i = ci.astype(float)
        for r in range(R + 1):
            br = r / R * bones - .5
            for i in range(N):
                w = {}
                if closed:
                    u = i / (N - 1) * chains; a = int(np.floor(u)) % chains; b = (a + 1) % chains; k = u - np.floor(u)
                else:
                    u = i / (N - 1) * (chains - 1) if chains > 1 else 0; a = min(int(u), chains - 1); b = min(a + 1, chains - 1); k = u - a
                k = float(sstep(0, 1, k))
                for ch, wc in ((a, 1 - k), (b, k)):
                    if wc <= 0: continue
                    pn = parents[ch] if parents else parent
                    lo = int(np.floor(br)); fr = br - lo
                    for bb, wb in ((lo, 1 - fr), (lo + 1, fr)):
                        nm = pn if bb < 0 else ids[ch][min(bb, bones - 1)]; w[nm] = w.get(nm, 0) + wb * wc
                for nm, x in w.items(): W[r * N + i, s.bi[nm]] += x
        uu = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(bottom, axis=0), axis=1))]); vv = t * np.linalg.norm(bottom - top, axis=1).mean()
        uv = np.stack([np.broadcast_to(uu, (R + 1, N)), np.broadcast_to(vv[:, None], (R + 1, N))], -1).reshape(-1, 2)
        f = []
        for r in range(R):
            for i in range(N - 1): a = r * N + i; f += [[a, a + N, a + 1], [a + 1, a + N, a + N + 1]]
        f = np.array(f); v = V.reshape(-1, 3); tmp = Part(v, f, uv[f], W, mat); n = tmp.normals()
        c = s.torso(0); outw = ((v - c) * [1, 0, 1] * n).sum(-1).mean()
        if outw < 0: f = f[:, ::-1]; n = -n
        k = len(v); vb = np.vstack([v, v - n * thick]); fb = np.vstack([f, f[:, ::-1] + k])
        be = boundary(f); fb = np.vstack([fb, np.stack([be[:, 1], be[:, 0], be[:, 0] + k], 1), np.stack([be[:, 1], be[:, 0] + k, be[:, 1] + k], 1)])
        p = Part(vb, fb, np.vstack([uv, uv])[fb], np.vstack([W, W]), mat, nrm=np.vstack([n, -n]), extras=ex); s.extra.append(p); return p
    def hem(s, y0, y1, n=6, mask=None, stiff=.5, src='body', maxw=.75, name='hem'):
        """Give an existing garment hem (jacket skirts, kurta) its own simulated bones around the waist."""
        p = s.parts[src]; c = s.torso(0); ids = []
        sel = mask(p.v, p) & (p.v[:, 1] < y0) & (p.v[:, 1] > y1 - .06)
        if sel.sum() < 6: raise ValueError('hem mask empty')
        rad = np.array([np.abs(p.v[sel][:, 0]).max(), np.abs(p.v[sel][:, 2] - c[2]).max()])
        for i in range(n):
            a = (i + .5) / n * 2 * np.pi; pos = [np.sin(a) * rad[0] * .9, y0, c[2] + np.cos(a) * rad[1] * .9]; nm = f'{name}{i}_0'
            s.add_bone(nm, 'Pelvis', pos); ids.append(nm); s.sec.append(dict(bones=[nm], tip=[0, round(float(y1 - y0), 4), 0], stiff=stiff, kind='hem'))
        p = s.parts[src]; ang = (np.arctan2(p.v[:, 0], p.v[:, 2] - c[2]) / (2 * np.pi)) % 1 * n - .5; k = sstep(y0, y1, p.v[:, 1]) * maxw * sel
        lo = np.floor(ang).astype(int); fr = sstep(0, 1, ang - lo); add = np.zeros_like(p.W)
        for i in range(n):
            w = np.where(lo % n == i, 1 - fr, 0) + np.where((lo + 1) % n == i, fr, 0); add[:, s.bi[ids[i]]] = w * k
        p.W = p.W * (1 - k)[:, None] + add
    def chain(s, name, parent, pts, stiff=.4):
        ids = []
        for i, q in enumerate(pts[:-1]): nm = f'{name}_{i}'; s.add_bone(nm, parent if i == 0 else ids[-1], q); ids.append(nm)
        s.sec.append(dict(bones=ids, tip=[round(float(x), 4) for x in np.array(pts[-1]) - np.array(pts[-2])], stiff=stiff, kind=name)); return ids
    def chain_w(s, v, ids, parent):
        """Weights along a vertical chain by height."""
        ys = np.array([s.bpos[s.bi[i]][1] for i in ids]); W = np.zeros((len(v), len(s.bones)))
        for j, y in enumerate(v[:, 1]):
            k = np.searchsorted(-ys, -y); 
            if k == 0: W[j, s.bi[parent]] = 1
            else:
                nxt = ys[k] if k < len(ys) else ys[-1] - .08; fr = np.clip((ys[k - 1] - y) / max(ys[k - 1] - nxt, 1e-3), 0, 1)
                fr = float(sstep(0, 1, fr)) * .5; W[j, s.bi[ids[k - 1]]] += .5 + fr; W[j, s.bi[ids[k - 2] if k > 1 else parent]] += .5 - fr
        return W

# -------------------------------------------------------------------- mesh utils
def clip(p, g):
    """Cut a mesh along the zero line of a per-vertex field, keeping the positive side: gives garments clean hems."""
    g = np.where(np.abs(g) < 1e-4, 1e-4, g); V, W, F, new = list(p.v), list(p.W), [], {}
    def cut(a, b):
        k = (min(a, b), max(a, b))
        if k not in new: t = g[a] / (g[a] - g[b]); new[k] = len(V); V.append(p.v[a] * (1 - t) + p.v[b] * t); W.append(p.W[a] * (1 - t) + p.W[b] * t)
        return new[k]
    for t in p.f:
        n = [i for i in range(3) if g[t[i]] > 0]
        if len(n) == 3: F.append(list(t))
        elif len(n) == 1: a, b, c = t[n[0]], t[(n[0] + 1) % 3], t[(n[0] + 2) % 3]; F.append([a, cut(a, b), cut(a, c)])
        elif len(n) == 2: o = [i for i in range(3) if g[t[i]] <= 0][0]; c, a, b = t[o], t[(o + 1) % 3], t[(o + 2) % 3]; x, y = cut(b, c), cut(a, c); F += [[a, b, x], [a, x, y]]
    F = np.array(F, int).reshape(-1, 3); u, inv = np.unique(F, return_inverse=True); V, W = np.array(V)[u], np.array(W)[u]; F = inv.reshape(-1, 3); return Part(V, F, np.zeros((len(F), 3, 2)), W, p.mat)
def boundary(f):
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); k = np.sort(e, 1); _, inv, c = np.unique(k, axis=0, return_inverse=True, return_counts=True)
    return e[c[inv.ravel()] == 1]
def neighbours(f, n):
    from scipy.sparse import coo_matrix, diags
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)).tocsr(); A.data[:] = 1; d = np.asarray(A.sum(1)).ravel(); return diags(1 / np.maximum(d, 1)) @ A
def boxuv(v, f):
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; n = np.abs(np.cross(b - a, c - a)); ax = n.argmax(1); uv = np.zeros((len(f), 3, 2)); t = np.stack([a, b, c], 1)
    for k, (i, j) in enumerate(((2, 1), (0, 2), (0, 1))): m = ax == k; uv[m] = t[m][:, :, [i, j]]
    return uv
def lathe(profile, seg=24, center=(0, 0, 0), squash=(1, 1), axis='y'):
    """profile: list of (radius, height)."""
    pr = np.array(profile, float); a = np.linspace(0, 2 * np.pi, seg, endpoint=False); v = []
    for r, h in pr: v.append(np.stack([np.sin(a) * r * squash[0], np.full(seg, h), np.cos(a) * r * squash[1]], 1))
    v = np.concatenate(v); f = []
    for i in range(len(pr) - 1):
        for j in range(seg): a0, a1 = i * seg + j, i * seg + (j + 1) % seg; f += [[a0, a1, a0 + seg], [a1, a1 + seg, a0 + seg]]
    if axis == 'x': v = v[:, [1, 0, 2]] * [1, -1, 1]
    if axis == 'z': v = v[:, [0, 2, 1]] * [1, -1, 1]
    return v + np.array(center), np.array(f)
def box(c, h, bev=.15):
    h = np.array(h, float); c = np.array(c, float); b = h.min() * bev; v, f = [], []
    # bevelled box via 3 slabs hull: 24 vertices
    P = [];
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                s = np.array([sx, sy, sz]); P += [s * h - s * [0, b, b], s * h - s * [b, 0, b], s * h - s * [b, b, 0]]
    from scipy.spatial import ConvexHull
    P = np.array(P); H = ConvexHull(P); f = H.simplices.copy(); n = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); fl = (n * P[f].mean(1)).sum(1) < 0; f[fl] = f[fl][:, ::-1]
    return P + c, f
def tube(pts, r, seg=8, cap=True):
    pts = np.array(pts, float); n = len(pts); r = np.broadcast_to(np.array(r, float), n); T = norm(np.gradient(pts, axis=0)); up = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([1., 0, 0]); V = []
    for i in range(n):
        x = norm(np.cross(up, T[i])); y = np.cross(T[i], x); up = y; a = np.linspace(0, 2 * np.pi, seg, endpoint=False); V.append(pts[i] + (np.cos(a)[:, None] * x + np.sin(a)[:, None] * y) * r[i])
    V = np.concatenate(V); f = []
    for i in range(n - 1):
        for j in range(seg): a0, a1 = i * seg + j, i * seg + (j + 1) % seg; f += [[a0, a1, a0 + seg], [a1, a1 + seg, a0 + seg]]
    if cap:
        k = len(V); V = np.vstack([V, pts[0], pts[-1]])
        for j in range(seg): f += [[k, (j + 1) % seg, j], [k + 1, (n - 1) * seg + j, (n - 1) * seg + (j + 1) % seg]]
    return V, np.array(f)
def sphere(c, r, seg=16, rings=10):
    a = np.linspace(0, np.pi, rings); v, f = lathe([(max(np.sin(t), 1e-3), -np.cos(t)) for t in a], seg); return v * np.broadcast_to(np.array(r, float), 3) + np.array(c), f
def merge(*ms):
    v, f, k = [], [], 0
    for a, b in ms: v.append(a); f.append(np.array(b) + k); k += len(a)
    return np.concatenate(v), np.concatenate(f)
def rot(v, ax, deg, c=(0, 0, 0)):
    a = np.radians(deg); k = norm(np.array(ax, float)); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); R = np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
    return (np.asarray(v) - c) @ R.T + c

# -------------------------------------------------------------------- UV space painting
class UVMap:
    """Rasterises surface position, skin weights and coverage into UV space so textures can be painted in 3D."""
    def __init__(s, p, res, cls=None):
        s.res = res; s.pos = np.zeros((res, res, 3), np.float32); s.nrm = np.zeros((res, res, 3), np.float32); s.cov = np.zeros((res, res), bool); s.bone = np.zeros((res, res), np.int16); G = getattr(p, 'groups', None); s.g = np.zeros((res, res, G.shape[1] if G is not None else 1), np.float32)
        U = p.uv % 1.0000001 * res; U[..., 1] = res - U[..., 1]; n = p.normals(); dom = p.W.argmax(1)
        for t in range(len(p.f)):
            a, b, c = U[t]; x0, y0 = np.floor(U[t].min(0)).astype(int) - 1; x1, y1 = np.ceil(U[t].max(0)).astype(int) + 1
            x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, res), min(y1, res)
            if x1 <= x0 or y1 <= y0: continue
            X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(d) < 1e-9: continue
            w0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d; w1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d; w2 = 1 - w0 - w1; e = -.02
            m = (w0 >= e) & (w1 >= e) & (w2 >= e)
            if not m.any(): continue
            v = p.v[p.f[t]]; nn = n[p.f[t]]; yy, xx = np.nonzero(m); w = np.stack([w0[m], w1[m], w2[m]], 1)
            s.pos[yy + y0, xx + x0] = w @ v; s.nrm[yy + y0, xx + x0] = w @ nn; s.cov[yy + y0, xx + x0] = True; s.bone[yy + y0, xx + x0] = dom[p.f[t][0]]
            if G is not None: s.g[yy + y0, xx + x0] = w @ G[p.f[t]]
    def dilate(s, img, it=6):
        img = img.copy(); cov = s.cov.copy()
        for _ in range(it):
            acc = np.zeros_like(img); cnt = np.zeros(cov.shape)
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                c = np.roll(cov, (dy, dx), (0, 1)); acc += np.roll(img, (dy, dx), (0, 1)) * (c[..., None] if img.ndim == 3 else c); cnt += c
            g = (~cov) & (cnt > 0); img[g] = acc[g] / (cnt[g][:, None] if img.ndim == 3 else cnt[g]); cov |= g
        return img
def load_img(name, part, res): 
    if ':' in name: name, sub = name.split(':'); part = part.replace('body', sub)
    im = tga(name, part)
    return None if im is None else np.asarray(im.convert('RGBA' if part.startswith('opac') else 'RGB').resize((res, res), Image.LANCZOS), dtype=np.float32) / 255
def blur(a, r): 
    from scipy.ndimage import gaussian_filter
    return gaussian_filter(a, (r, r) + (0,) * (a.ndim - 2))
def fbm(res, f0=4, oct=5, seed=1):
    from scipy.ndimage import zoom
    g = np.random.default_rng(seed); o = np.zeros((res, res)); a = 1
    for i in range(oct): n = f0 * 2 ** i; z = zoom(g.random((n + 1, n + 1)), res / n, order=3)[:res, :res]; o += (z - .5) * a; a *= .5
    return o
def lum(c): return c[..., 0] * .3 + c[..., 1] * .59 + c[..., 2] * .11

# -------------------------------------------------------------------- baked occlusion
def bake_ao(parts, rays=40, dist=.35):
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    V, F, k = [], [], 0
    for p in parts: V.append(p.v); F.append(p.f + k); k += len(p.v)
    V, F = np.concatenate(V), np.concatenate(F); bvh = BVHTree.FromPolygons(V.tolist(), F.tolist())
    i = np.arange(rays) + .5; ph = np.arccos(1 - 2 * i / rays); th = np.pi * (1 + 5 ** .5) * i; D = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1); out = []
    for p in parts:
        n = p.normals(); ao = np.ones(len(p.v))
        for j, (v, nn) in enumerate(zip(p.v, n)):
            d = D[(D @ nn) > .15]; hit = 0; tot = 0; o = Vector(v + nn * .004)
            for r in d:
                w = r @ nn; tot += w; h = bvh.ray_cast(o, Vector(r), dist)
                if h[0] is not None: hit += w * (1 - (h[3] / dist) * .7)
            ao[j] = 1 - hit / max(tot, 1e-6)
        out.append(ao)
    return out

# -------------------------------------------------------------------- GLB writer (quantised, split by UV seam)
def write_glb(path, ch, prims, mats, meta):
    """prims: list of (Part, material index, ao). mats: list of dicts of glTF materials. Rest rotations are identity."""
    buf = bytearray(); views, acc = [], []
    def push(a, target=None, ctype=5126, typ='VEC3', normalized=False, mm=False, stride=None):
        while len(buf) % 4: buf.append(0)
        off = len(buf); b = a.tobytes(); buf.extend(b); v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(b)}
        if target: v['target'] = target
        if stride: v['byteStride'] = stride
        views.append(v); x = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(a), 'type': typ}
        if normalized: x['normalized'] = True
        if mm: x['min'], x['max'] = a.min(0).tolist(), a.max(0).tolist()
        acc.append(x); return len(acc) - 1
    out = []; mnames = sorted({k for p, _, _ in prims for k in p.morphs}); tris = 0
    for p, mi, ao in prims:
        F = len(p.f); vi = p.f.ravel(); uv = np.round(p.uv.reshape(-1, 2), 5); n = p.normals()
        key = np.concatenate([vi[:, None].astype(float), uv], 1)
        if not p.smooth:
            fn = norm(np.cross(p.v[p.f[:, 1]] - p.v[p.f[:, 0]], p.v[p.f[:, 2]] - p.v[p.f[:, 0]])); key = np.concatenate([key, np.repeat(np.round(fn, 2), 3, 0)], 1); cn = np.repeat(fn, 3, 0)
        else: cn = n[vi]
        u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); src = vi[first]; inv = inv.ravel(); tris += F
        W = p.W[src]; j = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, j, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-6); j[w <= 0] = 0
        wq = np.round(w * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
        at = {'POSITION': push(p.v[src].astype('<f4'), 34962, mm=True), 'NORMAL': push(np.hstack([np.round(cn[first] * 127), np.zeros((len(src), 1))]).astype('i1'), 34962, 5120, normalized=True, stride=4),
              'TEXCOORD_0': push(np.stack([uv[first][:, 0], 1 - uv[first][:, 1]], 1).astype('<f4'), 34962, typ='VEC2'),
              'JOINTS_0': push(j.astype('u1'), 34962, 5121, 'VEC4'), 'WEIGHTS_0': push(wq.astype('u1'), 34962, 5121, 'VEC4', True)}
        col = np.ones((len(src), 4)); col[:, 0] = ao[src] if ao is not None else 1; col[:, 1] = p.extras.get('thick', np.zeros(len(p.v)))[src] if isinstance(p.extras.get('thick'), np.ndarray) else 0
        at['COLOR_0'] = push(np.round(col * 255).astype('u1'), 34962, 5121, 'VEC4', True)
        idx = push(inv.astype('<u2' if len(src) < 65536 else '<u4'), 34963, 5123 if len(src) < 65536 else 5125, 'SCALAR')
        pr = {'attributes': at, 'indices': idx, 'material': mi}
        if p.morphs: pr['targets'] = [{'POSITION': push(p.morphs[k][src].astype('<f4'), 34962, mm=True)} for k in mnames]
        out.append(pr)
    nb = len(ch.bones); nodes = []
    for i, b in enumerate(ch.bones):
        p = ch.parent[b]; t = ch.bpos[i] - (ch.bpos[ch.bi[p]] if p else 0); nodes.append({'name': b, 'translation': [round(float(x), 6) for x in t]})
    for i, b in enumerate(ch.bones):
        c = [j for j, q in enumerate(ch.bones) if ch.parent[q] == b]
        if c: nodes[i]['children'] = c
    ibm = np.tile(np.eye(4), (nb, 1, 1)); ibm[:, 3, :3] = -ch.bpos; ib = push(ibm.astype('<f4').reshape(nb, 16), typ='MAT4')
    meshes = [];
    withm = [q for q in out if 'targets' in q]; no = [q for q in out if 'targets' not in q]
    if no: meshes.append({'name': 'body', 'primitives': no})
    if withm: meshes.append({'name': 'head', 'primitives': withm, 'weights': [0] * len(mnames), 'extras': {'targetNames': mnames}})
    root = len(nodes); kids = [ch.bi['Pelvis']]
    for i, m in enumerate(meshes): nodes.append({'name': m['name'], 'mesh': i, 'skin': 0}); kids.append(len(nodes) - 1)
    nodes.append({'name': 'root', 'children': kids})
    g = {'asset': {'version': '2.0', 'generator': 'world-war character builder'}, 'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': meshes,
         'skins': [{'joints': list(range(nb)), 'inverseBindMatrices': ib, 'skeleton': ch.bi['Pelvis']}], 'materials': mats, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}], 'extras': meta}
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); buf.extend(b'\0' * (-len(buf) % 4))
    with open(path, 'wb') as fh:
        fh.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf))); fh.write(struct.pack('<II', len(js), 0x4E4F534A)); fh.write(js); fh.write(struct.pack('<II', len(buf), 0x004E4942)); fh.write(buf)
    return tris
