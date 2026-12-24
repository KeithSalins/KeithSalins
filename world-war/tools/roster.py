"""Recipes for every fighter. All faces are generic library humans sculpted into fictional caricatures."""
from tailor import *

@fighter
def don():
    ch = Char('Business_Male_01', 'Business_Male_07')
    ch.reshape(**prop(ShoulderW=1.2, Spine=(1, 1.2, 1.32), Spine1=(1, 1.18, 1.28), Spine2=(1, 1.2, 1.22), Pelvis=(1, 1.14, 1.2), Thigh=(1, 1.2, 1.2), Hand=(1.0, 1.05, 1.05), Finger=(.92, 1.08, 1.08), Neck=(.8, 1.4, 1.35), Head=(1.17, 1.17, 1.17)))
    ch.bulge(ch.torso(1.08) + [0, 0, .12], (.24, .24, .2), .05)
    ch.sculpt([('jaw', .06, (1.12, 1, 1), (.006, -.004, 0)), ('chin', .045, (1.1, 1.05, 1), (0, -.004, .004)), ([.0, 0, 0] + ch.L['chin'] + [0, -.03, -.02], .05, (1.2, 1, 1), (0, -.012, .012)), ('mouth', .03, (.86, 1.15, 1.15), (0, 0, .006)), ('eye', .028, (.96, .82, 1), (0, 0, -.002)), ('brow', .04, (1.1, 1, 1), (0, -.004, .007)), ('cheek', .04, (1, 1, 1), (.004, -.004, .004))])
    drop_hair(ch); suit_hem(ch, .45)
    paint_head(ch, '#d98a55', scalp='color', hair='#d9b36a', brow='#d8b777', blush=.12, age=1.2, eye='#6d8fae', extra=tan_goggles)
    z = suit(ch); paint_body(ch, z, '#d9956a')
    bump = lambda az, el, d0, s: float(np.exp(-((Scalp.dir(az, el) - norm(np.array(d0, float))) ** 2).sum() / s))
    def sweep(p, d, c): return np.array([-.8, .1, .35]) if d[1] > .62 and d[2] > -.2 else np.array([-.25, .12, -1.])
    hair(ch, az_line(33, 0, -30, 27), lambda az, el: .014 + .036 * bump(az, el, (.25, .75, .75), .35) + .014 * bump(az, el, (0, 1, -.3), .5), sweep, '#d9b25e', cards=520, length=.085, lift=.02, width=.022, seed=4, tipcolor='#ecc97a')
    long_tie(ch, 'silk|#b8121e|.34|0|C', .70, .028, .052); pin(ch, .115, 1.36 * ch.bpos[ch.bi['Spine2']][1] / 1.32)
    return ch, dict(bulk=1.25)

def tan_goggles(out, N, P, Fc, U, sk):
    for s in (1, -1): k = sstep(.022, .010, np.linalg.norm((P - Fc['LEye'] * [s, 1, 1])[..., :2] * [1, 1.35], axis=-1)) * sk * .35; out = out * (1 - k[..., None]) + np.clip(out * [1.12, 1.22, 1.35], 0, 1) * k[..., None]
    return out, N

@fighter
def vlad():
    ch = Char('Sports_Male_01', lower='Male_Adult_05', cut=.05)
    ch.reshape(**prop(ShoulderW=1.2, UpperArm=(1.0, 1.32, 1.32), Spine2=(1, 1.2, 1.2), Forearm=(1, 1.28, 1.28), Neck=(.86, 1.4, 1.3)))
    for s in (1, -1): ch.bulge(ch.torso(1.33) + [.09 * s, 0, .1], (.1, .09, .12), .014)
    ch.sculpt([('cheek', .035, (1.1, 1, 1), (.004, .002, .002)), ('eye', .026, (.92, .74, 1), (0, .001, -.003)), ('nose', .025, (.86, 1.05, 1.1), (0, -.003, .003)), ('mouth', .028, (.86, .75, 1), (0, 0, -.001)), ('chin', .04, (.95, 1, 1), (0, 0, .003)), ('forehead', .07, (1.05, 1, 1), (0, .008, .004)), ('jaw', .05, (1.06, 1, 1), (.002, 0, 0))])
    drop_hair(ch); paint_head(ch, '#c99570', tex='Male_Adult_14', scalp='color', hair='#8f7a5e', brow='#8d7355', age=1.3, eye='#7fa3bd')
    paint_body(ch, {'skin': lambda c: c['cov'] & (c['warm'] | (c['L'] > .3))}, '#c99570', nstr=1.8); paint_body(ch, {'A': lambda c: ~c['foot']}, half=1)
    y = ch.bpos[ch.bi['Pelvis']][1] + .055; belt_at(ch, y, .02, 'leather|#1b1410|.4|0', 'metal|#c9a24b|.25|1')
    v = ring(ch, ch.bpos[ch.bi['Neck']][1] - .04, 30, off=.004); v = np.array([[q[0] * .72, q[1] - .11 * max(0, np.cos(np.radians(a))) ** 2, q[2]] for q, a in zip(v, np.linspace(-180, 180, 30))]); ray = surf(ch, ('body', 'head'))
    for q in v[8:22]: h = ray([q[0], q[1], 1.5], [0, 0, -1], 3); q[2] = h[2] + .003 if h is not None else q[2]
    tv, tf = tube(v, .0028, 6, False); ch.add(tv, tf, 'metal|#d9b45a|.22|1', 'Spine2'); return ch, dict(bulk=1.1)
