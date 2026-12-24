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
    paint_body(ch, {'skin': lambda c: c['cov'] & (c['warm'] | (c['L'] > .3) | (c['P'][..., 1] > 1.12)), 'A': lambda c: c['P'][..., 1] < 1.12}, '#c99570', nstr=1.8, fill=.16); paint_body(ch, {'A': lambda c: ~c['foot']}, half=1, over=dark_shoes())
    y = ch.bpos[ch.bi['Pelvis']][1] + .055; belt_at(ch, y, .02, 'leather|#1b1410|.4|0', 'metal|#c9a24b|.25|1')
    v = ring(ch, ch.bpos[ch.bi['Neck']][1] - .04, 30, off=.004); v = np.array([[q[0] * .72, q[1] - .11 * max(0, np.cos(np.radians(a))) ** 2, q[2]] for q, a in zip(v, np.linspace(-180, 180, 30))]); ray = surf(ch, ('body', 'head'))
    for q in v[8:22]: h = ray([q[0], q[1], 1.5], [0, 0, -1], 3); q[2] = h[2] + .003 if h is not None else q[2]
    tv, tf = tube(v, .0028, 6, False); ch.add(tv, tf, 'metal|#d9b45a|.22|1', 'Spine2'); return ch, dict(bulk=1.1)

@fighter
def barry():
    ch = man('Business_Male_05', ShoulderW=1.14, Neck=(1.0, 1.12, 1.12), Head=(1.2, 1.12, 1.16), Thigh=(1.05, 1.08, 1.08), Calf=(1.05, 1.08, 1.08))
    ch.sculpt([('ear', .05, (1.28, 1.22, 1.1), (.012, .002, .004)), ('jaw', .055, (.95, 1.04, 1), (-.003, -.003, 0)), ('chin', .04, (1.0, 1.06, 1), (0, -.005, .003)), ('mouth', .03, (1.12, 1.05, 1), (0, .001, .001)), ('eye', .028, (.98, .9, 1), (0, 0, 0)), ('forehead', .06, (.98, 1.05, 1), (0, .004, .003)), ('cheek', .03, (1, 1, 1), (.002, .003, .004))])
    drop_hair(ch); paint_head(ch, '#8a5b3b', scalp='color', hair='#55504c', brow='#2a211c', age=1.35, eye='#3a2516', lips='#7d4a3c'); suited(ch, '#8a5b3b'); pin(ch, .115, ch.bpos[ch.bi['Spine2']][1] + .04)
    hair(ch, az_line(42, 12, -8, 34), lambda az, el: .0045 + .004 * max(0, np.sin(el)), 'radial', '#4a4542', cards=520, length=.012, lift=.9, width=.012, seed=8, rim=40); return ch, dict(bulk=1.0)

@fighter
def kim():
    ch = Char('Male_Adult_10', 'Business_Male_02'); ch.reshape(**prop(ShoulderW=1.16, Pelvis=(1, 1.2, 1.28), Spine=(1, 1.28, 1.42), Spine1=(1, 1.26, 1.4), Spine2=(1, 1.24, 1.26), Thigh=(.90, 1.28, 1.28), Calf=(.88, 1.2, 1.2), UpperArm=(.95, 1.34, 1.34), Forearm=(.95, 1.25, 1.25), Neck=(.62, 1.55, 1.5), Head=(1.16, 1.26, 1.2)))
    ch.bulge(ch.torso(1.02) + [0, 0, .12], (.26, .26, .22), .07)
    ch.sculpt([('cheek', .06, (1.22, 1.05, 1.05), (.014, -.006, .004)), ('jaw', .07, (1.22, 1, 1), (.020, -.004, .004)), ('chin', .05, (1.25, .95, 1), (0, .002, .002)), ([0, 0, 0] + ch.L['chin'] + [0, -.035, -.03], .06, (1.3, 1, 1), (0, -.012, .012)), ('eye', .03, (.95, .78, 1), (0, 0, -.003)), ('mouth', .03, (.8, 1, 1), (0, .002, .003)), ('nose', .025, (1.1, .95, 1), (0, 0, 0))])
    drop_hair(ch); paint_head(ch, '#dcae86', scalp='color', hair='#5c4c42', brow='#17120f', blush=.1, age=.8, eye='#22160f'); split(ch, '#dcae86', extra={'C': lambda c: ~c['low'] & ~c['hand'] & (c['L'] > .5)})
    hair(ch, az_line(46, 38, 34, 44), lambda az, el: .020 + .030 * np.clip(np.sin(el) - .3, 0, 1) + .012 * max(0, np.cos(az)) * np.cos(el), lambda p, d, c: np.array([-.35 * np.sign(c[0]), .5, -.9]), '#15110f', cards=560, length=.05, lift=.08, width=.02, seed=2)
    z = front_z(ch, 0, 1.2); return ch, dict(bulk=1.3)

@fighter
def xi():
    ch = man('Business_Male_02', ShoulderW=1.2, Pelvis=(1, 1.14, 1.2), Spine=(1, 1.2, 1.26), Spine1=(1, 1.18, 1.24), Spine2=(1, 1.2, 1.2), Neck=(.74, 1.42, 1.34), Head=(1.16, 1.24, 1.18)); ch.bulge(ch.torso(1.08) + [0, 0, .12], (.22, .22, .2), .03)
    ch.sculpt([('cheek', .055, (1.12, 1.02, 1.03), (.009, -.004, .003)), ('jaw', .065, (1.14, 1, 1), (.012, -.002, .002)), ('chin', .045, (1.18, .95, 1), (0, .002, .002)), ('eye', .03, (.92, .74, 1), (0, 0, -.002)), ('nose', .028, (1.18, 1, 1.02), (0, -.002, .002)), ('mouth', .032, (1.05, .9, 1), (0, 0, .002)), ('forehead', .07, (1.04, 1.06, 1), (0, .006, .003))])
    drop_hair(ch); paint_head(ch, '#d3a179', scalp='color', hair='#4a4038', brow='#1b1512', age=1.1, eye='#22170f'); suited(ch, '#d3a179', tl=.62); pin(ch, .112, ch.bpos[ch.bi['Spine2']][1] + .045, 'silk|#c01018|.3|0', .012)
    hair(ch, az_line(38, 10, -18, 32), lambda az, el: .011 + .016 * np.clip(np.sin(el), 0, 1) + .010 * max(0, np.cos(az)) * np.cos(el), lambda p, d, c: np.array([.9 if c[0] > -.03 else -.5, .1, -.55]), '#14110f', cards=560, length=.055, lift=.03, width=.02, seed=6); return ch, dict(bulk=1.18)

@fighter
def manu():
    ch = man('Business_Male_03', ShoulderW=1.09, Pelvis=(1, .96, .96), Spine=(1, .98, .98), Head=(1.17, 1.13, 1.15), Thigh=(1.02, 1.04, 1.04)); L = {}
    ch.sculpt([('nose', .026, (.82, 1.06, 1.14), (0, -.002, .007)), ('noseBridge', .02, (.85, 1, 1), (0, 0, .005)), ('jaw', .05, (.95, 1, 1), (-.003, 0, 0)), ('chin', .035, (.92, 1, 1), (0, -.002, .005)), ('eye', .028, (1.02, .95, 1), (0, 0, .0)), ('mouth', .028, (.94, .88, 1), (0, 0, .001)), ('forehead', .06, (1, 1.08, 1), (0, .008, .003))])
    drop_hair(ch); paint_head(ch, '#dcab88', scalp='color', hair='#6a5444', brow='#4a3626', age=1.1, eye='#5f8fc4', blush=.05); suited(ch, '#dcab88', tl=.58); pin(ch, .108, ch.bpos[ch.bi['Spine2']][1] + .045)
    hair(ch, az_line(40, 8, -14, 34), lambda az, el: .009 + .014 * np.clip(np.sin(el), 0, 1) + .012 * np.exp(-((az - .5) / .7) ** 2) * np.cos(el), lambda p, d, c: np.array([-.75, .25, -.6]), '#4b3525', cards=560, length=.06, lift=.05, width=.018, seed=9, tipcolor='#5c4330'); return ch, dict(bulk=.95)

@fighter
def volo():
    ch = Char('Male_Adult_09', 'Male_Adult_20'); ch.reshape(**prop(ShoulderW=1.18, UpperArm=(.98, 1.34, 1.34), Forearm=(1, 1.26, 1.26), Spine2=(1, 1.18, 1.18), Neck=(.84, 1.34, 1.28), Thigh=(.97, 1.12, 1.12), Calf=(.97, 1.1, 1.1)))
    ch.sculpt([('jaw', .055, (1.05, 1, 1), (.004, 0, 0)), ('nose', .026, (1.05, 1, 1.06), (0, 0, .003)), ('eye', .028, (.98, .86, 1), (0, 0, -.001)), ('brow', .04, (1.05, 1, 1), (0, -.003, .004)), ('mouth', .028, (.95, .95, 1), (0, 0, .001))])
    drop_hair(ch); paint_head(ch, '#cf9d78', scalp='color', hair='#4a3a30', brow='#2c2019', age=1.4, beard='Male_Adult_05', beard_color='#4a3a2e', stubble=.35, eye='#6a5a3a')
    split(ch, '#cf9d78', extra={'skin': lambda c: c['warm'] & ~c['low']}, over=dark_shoes(.35)); hair(ch, az_line(42, 14, -10, 36), lambda az, el: .006 + .008 * np.clip(np.sin(el), 0, 1), 'fwd', '#2e221b', cards=600, length=.022, lift=.35, width=.014, seed=3)
    belt_at(ch, ch.bpos[ch.bi['Pelvis']][1] + .05, .02, 'leather|#2a2119|.5|0', 'metal|#8a8d92|.35|1'); return ch, dict(bulk=1.0)
