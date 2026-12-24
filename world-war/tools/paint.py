"""UV-space painting for heads and bodies: skin tone, hair, beard transplants, dye zones, roughness/metal/fabric maps."""
from charlib import *

def paint_head(ch, skin, tex=None, hair=None, res=1024, scalp='keep', beard=None, beard_color=None, beard_mask=None, stubble=0., stubble_color='#3a302a', stache=None, brow=None, lips=None, blush=.0, age=1.0, eye=None, extra=None, gloss=0., hairline=None):
    src = tex or ch.head_src; C = load_img(src, 'head_color', res); N = load_img(src, 'head_normal', res); S = lum(load_img(src, 'head_specular', res));
    NTE = (np.mgrid[0:res, 0:res][0] / res < .58) | (np.mgrid[0:res, 0:res][1] / res > .36)
    p = ch.parts['head']; q = Part(ch.src_hv, p.f, p.uv, p.W, 'x'); U = UVMap(q, res); P = U.pos; mlip = ch.src_face['MBottomLip']; NTE |= U.cov & (P[..., 1] < mlip[1] - .055) & (np.linalg.norm(P - mlip, axis=-1) > .06)
    if tex: # face painted from another avatar: fill what its neck does not cover with the original, tone-matched
        o = load_img(ch.head_src, 'head_color', res); k = sstep(.40, .47, np.mgrid[0:res, 0:res][0] / res) * NTE; k = np.maximum(k, (lum(C) < .03) * NTE); k = blur(k.astype(float), 6); k = np.maximum(k, blur((lum(C) < .03).astype(float), 3) * NTE)[..., None]
        ref = np.s_[int(.41 * res):int(.44 * res), int(.45 * res):int(.55 * res)]; tone = np.median(C[ref].reshape(-1, 3), 0) / np.maximum(np.median(o[ref].reshape(-1, 3), 0), .02); C = C * (1 - k) + np.clip(o * tone, 0, 1) * k; N = N * (1 - k) + load_img(ch.head_src, 'head_normal', res) * k
    F = ch.src_face; cov = U.cov; ey = F['LEye'][1]; yy, xx = np.mgrid[0:res, 0:res] / res; ax = np.abs(P[..., 0])
    skinuv = cov & ((yy < .58) | (xx > .36)) & ~((yy > .55) & (xx < .36) & ~((P[..., 1] < F['MBottomLip'][1] - .055) & (np.linalg.norm(P - F['MBottomLip'], axis=-1) > .06))); cheek = np.zeros_like(cov); d = np.linalg.norm(P - F['LCheek'] * [1, 1, 1], axis=-1); cheek = (np.minimum(d, np.linalg.norm(P - F['LCheek'] * [-1, 1, 1], axis=-1)) < .02) & skinuv; base = C[cheek].mean(0); tgt = hexc(skin); hole = blur(((lum(C) < .022) & ((yy < .58) | (xx > .36)) & (yy > .3)).astype(float), 3)[..., None]; C = C * (1 - np.clip(hole * 2.5, 0, 1)) + base * np.clip(hole * 2.5, 0, 1); L = lum(C); ratio = L / lum(base)
    front = P[..., 2] - F['MMiddleEyebrow'][2]; up = P[..., 1] - ey
    hz = sstep(.028, .05, up + np.clip(-front - .03, 0, .1) * 1.1) + sstep(-.055, -.10, front) * sstep(-.075, -.05, up); hz = np.clip(hz, 0, 1) * skinuv   # where scalp hair may live
    sat = (C.max(-1) - C.min(-1)) / np.maximum(C.max(-1), .05); hm = hz * np.clip(sstep(.80, .55, ratio) + sstep(.30, .18, sat) * .9, 0, 1); hm = blur(hm, res / 700)
    out = C.copy(); tint = tgt / np.maximum(base, .05); sk = np.clip(C * tint, 0, 1); m = (skinuv & cov).astype(float)[..., None]; out = out * (1 - m) + sk * m
    hk = (np.clip(blur(hz, 6), 0, 1) * (1 - hm))[..., None] * skinuv[..., None] * (scalp != 'keep'); out = out * (1 - hk) + tgt * np.clip(ratio, .62, .96)[..., None] * hk   # even out the pale scalp ring the source texture hides under hair
    if scalp == 'bald': out = out * (1 - hm[..., None]) + (tgt * (.93 + .1 * fbm(res, 10, 4))[..., None]) * hm[..., None]
    if hair is not None and scalp != 'bald':
        det = np.clip(L / max(L[hm > .6].mean() if (hm > .6).any() else .2, .03), .35, 1.2); hc = hexc(hair) * det[..., None]; out = out * (1 - hm[..., None]) + np.clip(hc, 0, 1) * hm[..., None]
    if hairline is not None:   # paint a scalp under sculpted hair
        k = hairline(P, F, up, front) * skinuv; k = blur(k, 5); st = .75 + .5 * fbm(res, 60, 3, 9); out = out * (1 - k[..., None]) + np.clip(hexc(hair or '#333') * .75 * st[..., None], 0, 1) * k[..., None]
    if beard:
        B = load_img(beard, 'head_color', res); BN = load_img(beard, 'head_normal', res); bd = load_cache(beard); bs = B[(np.abs(xx - .5) < .06) & (np.abs(yy - .16) < .02)].mean(0); ub = beard_mask(P, F, up, front) if beard_mask else default_beard(P, F, up, front)
        br = lum(B) / lum(bs); hairy = np.clip(np.abs(br - 1) * 3.2 + sstep(.45, .25, (B.max(-1) - B.min(-1)) / np.maximum(B.max(-1), .05)), 0, 1); k = blur(ub * np.clip(hairy, 0, 1), 1.2)[..., None] * skinuv[..., None]
        bc = hexc(beard_color) * np.clip(lum(B) / .42, .3, 1.9)[..., None] if beard_color else B; out = out * (1 - k) + np.clip(bc, 0, 1) * k; N = N * (1 - k) + BN * k
    if stubble: k = default_beard(P, F, up, front) * stubble * (.65 + .7 * np.random.default_rng(2).random((res, res))); k = blur(k, .6)[..., None]; out = out * (1 - k) + hexc(stubble_color) * k
    if stache: # (colour, half width, height, density)
        c, hw, hh, dens = stache; u = F['MUpperLip']; k = sstep(hw, hw * .82, ax) * sstep(hh, hh * .7, np.abs(P[..., 1] - (u[1] + hh * .75 + .0015))) * (front > -.03) * skinuv; k = blur(k.astype(float), 1.5) * (dens * (.7 + .5 * np.random.default_rng(5).random((res, res)))); k = np.clip(k, 0, 1)[..., None]; out = out * (1 - k) + hexc(c) * (.7 + .5 * np.random.default_rng(6).random((res, res)))[..., None] * k
    if brow:
        by = np.interp(ax, [0, F['LInnerEyebrow'][0], F['LOuterEyebrow'][0]], [F['LInnerEyebrow'][1]] * 2 + [F['LOuterEyebrow'][1]]); k = sstep(.013, .006, np.abs(P[..., 1] - by - .001)) * sstep(.012, .018, ax) * sstep(.062, .052, ax) * (front > -.05) * skinuv; drk = np.clip(sstep(.95, .62, ratio), 0, 1); k = np.clip(k * np.maximum(drk, .25 if not isinstance(brow, tuple) else brow[1]), 0, 1)[..., None]; bc = hexc(brow if isinstance(brow, str) else brow[0]); out = out * (1 - k) + bc * np.clip(.7 + .6 * ratio[..., None], 0, 1.4) * k
    ml = np.linalg.norm((P - (F['MUpperLip'] + F['MBottomLip']) / 2) / np.array([.027, .011, .03]), axis=-1); lipm = sstep(1.05, .75, ml) * skinuv
    if lips: k = (lipm * .7)[..., None]; out = out * (1 - k) + hexc(lips) * np.clip(ratio + .25, .5, 1.3)[..., None] * k
    if blush:
        for sg in (1, -1): k = (sstep(.035, .0, np.linalg.norm(P - F['LCheek'] * [sg, 1, 1], axis=-1)) * blush * skinuv)[..., None]; out = out * (1 - k) + out * np.array([1.12, .72, .68]) * k
        k = (sstep(.02, .0, np.linalg.norm(P - F['MNose'], axis=-1)) * blush * skinuv)[..., None]; out = out * (1 - k) + out * np.array([1.12, .74, .7]) * k
    eyeuv = (yy > .84) & (xx < .36) & (xx > .16); 
    if eye: iris = eyeuv & (np.hypot(xx - .262, yy - .932) < .021) & (np.hypot(xx - .262, yy - .932) > .009); out[iris] = out[iris] * .35 + hexc(eye) * (.35 + lum(out[iris])[..., None])
    if extra: out, N = extra(out, N, P, F, U, skinuv)
    n = (N * 2 - 1); n[..., :2] *= 1.25 * age; n = norm(n); N = n * .5 + .5; N[~cov] = [.5, .5, 1]
    rough = np.clip(.64 - S * .55 - lipm * .12 - gloss, .25, .8); rough = np.where(hm > .5, .6, rough); rough = np.where(eyeuv, .08, rough); fab = np.zeros((res, res)); metal = np.zeros((res, res))
    ch.tex['head_color'] = U.dilate(np.clip(out, 0, 1), 8); ch.tex['head_normal'] = N; ch.tex['head_orm'] = np.stack([fab, rough, metal], -1); ch.hairmask = hm; ch.headU = U; ch.headskin = skinuv

def load_cache(n): return np.load(f'{CACHE}/{n}.npz')
def default_beard(P, F, up, front):
    m = F['MBottomLip']; ax = np.abs(P[..., 0]); line = np.interp(ax, [0, .03, .06, .08], [m[1] + .018, m[1] + .010, m[1] + .03, m[1] + .075]); k = sstep(.006, -.006, P[..., 1] - line) * sstep(m[1] - .085, m[1] - .06, P[..., 1]); lip = np.linalg.norm((P - (F['MUpperLip'] + m) / 2)[..., :2] / np.array([.026, .010]), axis=-1); return k * sstep(.9, 1.2, lip) * (P[..., 2] > F['LMasseter'][2] - .06)

def paint_body(ch, zones, skin=None, res=1024, over=None, rough=None, nstr=1.3, half=0, fill=0., plain=''):
    """zones: dict name in A/B/C -> mask fn(ctx). Zones become dyeable at runtime."""
    n = ch.body_srcs[half]; C = load_img(n, 'body_color', res); N = load_img(n, 'body_normal', res); S = lum(load_img(n, 'body_specular', res)); p = ch.parts['body']; multi = len(ch.body_srcs) > 1; fuv = p.uv; fm = np.ones(len(p.f), bool)
    if multi: fm = (p.uv[..., 0].mean(1) >= .5) == bool(half); fuv = p.uv * [2, 1] - [half, 0]
    q = Part(ch.src_bv, p.f[fm], fuv[fm], p.W, 'x'); gs = lambda *k: p.W[:, [i for b, i in ch.bi.items() if any(x in b for x in k)]].sum(1); q.groups = np.stack([gs('Foot', 'Toe'), gs('Hand', 'Finger'), gs('Thigh', 'Calf')], 1); U = UVMap(q, res); yy, xx = np.mgrid[0:res, 0:res] / res; bn = np.array(ch.bones, dtype=object)[U.bone]
    sat = (C.max(-1) - C.min(-1)) / np.maximum(C.max(-1), .04); L = lum(C)
    ctx = dict(P=U.pos, C=C, L=L, sat=sat, x=xx, y=yy, cov=U.cov, hand=np.char.find(U_str(bn), 'Finger') >= 0, foot=U.g[..., 0] > .5, warm=(C[..., 0] > C[..., 2] * 1.35) & (L > .3) & (sat > .22), ch=ch, res=res)
    ctx['legs'] = (np.char.find(U_str(bn), 'Thigh') >= 0) | (np.char.find(U_str(bn), 'Calf') >= 0) | (np.char.find(U_str(bn), 'Pelvis') >= 0) & (U.pos[..., 1] < ch.src_bv[:, 1].max() * .62); ctx['low'] = U.pos[..., 1] < ch.src_bv[:, 1].max() * .60; ctx['arms'] = np.char.find(U_str(bn), 'arm') >= 0; ctx['arms'] |= np.char.find(U_str(bn), 'Arm') >= 0; ctx['bn'] = U_str(bn)
    ctx['hand'] |= (np.char.find(U_str(bn), 'Hand') >= 0) & ctx['warm']; ctx['skin'] = (zones.pop('skin')(ctx) if 'skin' in zones else ctx['hand']) & U.cov
    fem = 'Female' in n; ctx['lgi'] = (yy > .515) & ((xx < .33) | (xx > .67)) if fem else (yy < .45) & ((xx < .30) | (xx > .70)); ctx['tor'] = ~ctx['lgi'] & ~ctx['foot'] & ~ctx['hand']
    out = C.copy()
    if fill: # patch stray dark texels inside skin from their surroundings
        bad = ctx['skin'] & (L < fill); good = (ctx['skin'] & ~bad).astype(float); bad = blur(bad.astype(float), 1.5) > .15; g = np.where(bad, 0, good); w = blur(g, 14); f = blur(C * g[..., None], 14) / np.maximum(w, 1e-3)[..., None]; k = blur(bad.astype(float), 1.2)[..., None] * (w > .02)[..., None]; out = out * (1 - k) + f * k; C = out.copy(); L = lum(C)
    if skin is not None and ctx['skin'].any(): b = np.median(C[ctx['skin']], 0); k = blur(ctx['skin'].astype(float), 1)[..., None]; out = out * (1 - k) + np.clip(C * (hexc(skin) / b), 0, 1) * k
    Z = np.zeros((res, res, 3), np.float32)
    for i, z in enumerate('ABC'):
        if z not in zones: continue
        m = zones[z](ctx) & U.cov & ~ctx['skin']
        if not m.any(): print('  empty zone', z, ch.body_src); continue
        md = np.median(L[m]); det = blur(L, 1.0) / max(md, .02); det = .5 * np.clip(1 + (det - 1) * (.55 if md < .15 else .9), .35, 1.75); det = np.clip(.5 + (blur(N[..., 1], 1.2) - .5) * .7 + (blur(N[..., 0], 1.2) - .5) * .3, .3, .7) if z in plain else det; mm = m.astype(np.float32); out = out * (1 - mm[..., None]) + det[..., None] * mm[..., None]; Z[..., i] = mm
    if over: out, N, S, Z = over(out, N, S, Z, ctx)
    nn = N * 2 - 1; nn[..., :2] *= nstr; N = norm(nn) * .5 + .5; N[~U.cov] = [.5, .5, 1]
    fab = blur((U.cov & ~ctx['skin'] & ~ctx['foot']).astype(float), 1); r = np.where(ctx['skin'], .62 - S * .35, .92 - S * .3); r = np.where(ctx['foot'], .38 - S * .2, r)
    if rough: r = rough(r, ctx)
    T = {'body_color': U.dilate(np.clip(out, 0, 1), 8), 'body_normal': N, 'body_orm': np.stack([fab, np.clip(r, .1, 1), np.zeros((res, res))], -1), 'body_zone': U.dilate(Z, 4)}; ch.ctx = ctx
    ch.btex = getattr(ch, 'btex', {}); ch.btex[half] = T
    if half == 0: ch.ctx0 = ctx
    if len(ch.btex) == len(ch.body_srcs): ch.tex.update({k: np.concatenate([ch.btex[i][k] for i in range(len(ch.body_srcs))], 1) for k in T})
def U_str(a): return a.astype(str)

def match_neck(ch):
    """Pull head and body skin toward each other around the collar so the texture seam disappears."""
    if 'body_color' not in ch.tex or 'skin' not in getattr(ch, 'ctx0', {}): return
    H, B, U, c = ch.tex['head_color'], ch.tex['body_color'], ch.headU, ch.ctx0; n = len(ch.body_srcs); res = c['res']; hy, by = U.pos[..., 1], c['P'][..., 1]; ny = ch.nb0; sk = c['skin'] & (np.abs(c['P'][..., 0]) < .16)
    hm, bm = ch.headskin & (hy < ny + .035) & (hy > ny - .05), sk & (by > ny - .05) & (by < ny + .04)
    if hm.sum() < 200 or bm.sum() < 200: return
    b0 = B[:, :res] if n > 1 else B; h, b = np.median(H[hm], 0), np.median(b0[bm], 0); mid = (h + b) / 2; kh = sstep(ny + .075, ny - .01, hy)[..., None] * ch.headskin[..., None]; kb = sstep(ny - .20, ny - .02, by)[..., None] * c['skin'][..., None]; H[:] = np.clip(H * (1 - kh + kh * mid / np.maximum(h, .03)), 0, 1); b0[:] = np.clip(b0 * (1 - kb + kb * mid / np.maximum(b, .03)), 0, 1)
