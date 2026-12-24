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
    hair(ch, az_line(22, 2, -34, 20), lambda az, el: .014 + .036 * bump(az, el, (.25, .75, .75), .35) + .014 * bump(az, el, (0, 1, -.3), .5), sweep, '#d9b25e', cards=520, length=.085, lift=.02, width=.022, seed=4, tipcolor='#ecc97a')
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
    y = ch.bpos[ch.bi['Pelvis']][1] + .055; belt_at(ch, y + .012, .027, 'leather|#1b1410|.4|0', 'metal|#c9a24b|.25|1', off=.016)
    hair(ch, auto_line(ch, 14, -10), lambda az, el: .0025 + .002 * max(0, np.sin(el)), lambda p, d, c: np.array([-.8, .1, .15]), '#a08a68', cards=420, length=.03, lift=.02, width=.014, seed=12, rim=60); chain_neck(ch, 'metal|#d9b45a|.22|1'); return ch, dict(bulk=1.1)

@fighter
def barry():
    ch = man('Business_Male_05', ShoulderW=1.14, Neck=(1.0, 1.12, 1.12), Head=(1.2, 1.12, 1.16), Thigh=(1.05, 1.08, 1.08), Calf=(1.05, 1.08, 1.08))
    ch.sculpt([('ear', .05, (1.28, 1.22, 1.1), (.012, .002, .004)), ('jaw', .055, (.95, 1.04, 1), (-.003, -.003, 0)), ('chin', .04, (1.0, 1.06, 1), (0, -.005, .003)), ('mouth', .03, (1.12, 1.05, 1), (0, .001, .001)), ('eye', .028, (.98, .9, 1), (0, 0, 0)), ('forehead', .06, (.98, 1.05, 1), (0, .004, .003)), ('cheek', .03, (1, 1, 1), (.002, .003, .004))])
    drop_hair(ch); paint_head(ch, '#8a5b3b', scalp='color', hair='#55504c', brow='#2a211c', age=1.35, eye='#3a2516', lips='#7d4a3c'); suited(ch, '#8a5b3b'); pin(ch, .115, ch.bpos[ch.bi['Spine2']][1] + .04)
    hair(ch, auto_line(ch, 14, -6), lambda az, el: .0035 + .004 * max(0, np.sin(el)), 'radial', '#5a5450', cards=700, length=.011, lift=.9, width=.012, seed=8, rim=60); return ch, dict(bulk=1.0)

@fighter
def kim():
    ch = Char('Male_Adult_10', 'Business_Male_02'); ch.reshape(**prop(ShoulderW=1.16, Pelvis=(1, 1.2, 1.28), Spine=(1, 1.28, 1.42), Spine1=(1, 1.26, 1.4), Spine2=(1, 1.24, 1.26), Thigh=(.90, 1.28, 1.28), Calf=(.88, 1.2, 1.2), UpperArm=(.95, 1.34, 1.34), Forearm=(.95, 1.25, 1.25), Neck=(.62, 1.55, 1.5), Head=(1.16, 1.26, 1.2)))
    ch.bulge(ch.torso(1.02) + [0, 0, .12], (.26, .26, .22), .07)
    ch.sculpt([('cheek', .06, (1.22, 1.05, 1.05), (.014, -.006, .004)), ('jaw', .07, (1.22, 1, 1), (.020, -.004, .004)), ('chin', .05, (1.25, .95, 1), (0, .002, .002)), ([0, 0, 0] + ch.L['chin'] + [0, -.035, -.03], .06, (1.3, 1, 1), (0, -.012, .012)), ('eye', .03, (.95, .78, 1), (0, 0, -.003)), ('mouth', .03, (.8, 1, 1), (0, .002, .003)), ('nose', .025, (1.1, .95, 1), (0, 0, 0))])
    drop_hair(ch); paint_head(ch, '#dcae86', scalp='color', hair='#2a221e', brow='#17120f', blush=.1, age=.8, eye='#22160f'); split(ch, '#dcae86', extra={'C': lambda c: ~c['low'] & ~c['hand'] & (c['L'] > .5)})
    hair(ch, auto_line(ch, 30, 24), lambda az, el: .020 + .030 * np.clip(np.sin(el) - .3, 0, 1) + .012 * max(0, np.cos(az)) * np.cos(el), lambda p, d, c: np.array([-.35 * np.sign(c[0]), .5, -.9]), '#15110f', cards=560, length=.05, lift=.08, width=.02, seed=2)
    z = front_z(ch, 0, 1.2); return ch, dict(bulk=1.3)

@fighter
def xi():
    ch = man('Business_Male_02', ShoulderW=1.2, Pelvis=(1, 1.14, 1.2), Spine=(1, 1.2, 1.26), Spine1=(1, 1.18, 1.24), Spine2=(1, 1.2, 1.2), Neck=(.74, 1.42, 1.34), Head=(1.16, 1.24, 1.18)); ch.bulge(ch.torso(1.08) + [0, 0, .12], (.22, .22, .2), .03)
    ch.sculpt([('cheek', .055, (1.12, 1.02, 1.03), (.009, -.004, .003)), ('jaw', .065, (1.14, 1, 1), (.012, -.002, .002)), ('chin', .045, (1.18, .95, 1), (0, .002, .002)), ('eye', .03, (.92, .74, 1), (0, 0, -.002)), ('nose', .028, (1.18, 1, 1.02), (0, -.002, .002)), ('mouth', .032, (1.05, .9, 1), (0, 0, .002)), ('forehead', .07, (1.04, 1.06, 1), (0, .006, .003))])
    drop_hair(ch); paint_head(ch, '#d3a179', scalp='color', hair='#2a2420', brow='#1b1512', age=1.1, eye='#22170f'); suited(ch, '#d3a179', tl=.62); pin(ch, .112, ch.bpos[ch.bi['Spine2']][1] + .045, 'silk|#c01018|.3|0', .012)
    hair(ch, auto_line(ch, 8, -18), lambda az, el: .011 + .016 * np.clip(np.sin(el), 0, 1) + .010 * max(0, np.cos(az)) * np.cos(el), lambda p, d, c: np.array([.9 if c[0] > -.03 else -.5, .1, -.55]), '#14110f', cards=560, length=.055, lift=.03, width=.02, seed=6); return ch, dict(bulk=1.18)

@fighter
def manu():
    ch = man('Business_Male_03', ShoulderW=1.09, Pelvis=(1, .96, .96), Spine=(1, .98, .98), Head=(1.17, 1.13, 1.15), Thigh=(1.02, 1.04, 1.04)); L = {}
    ch.sculpt([('nose', .026, (.82, 1.06, 1.14), (0, -.002, .007)), ('noseBridge', .02, (.85, 1, 1), (0, 0, .005)), ('jaw', .05, (.95, 1, 1), (-.003, 0, 0)), ('chin', .035, (.92, 1, 1), (0, -.002, .005)), ('eye', .028, (1.02, .95, 1), (0, 0, .0)), ('mouth', .028, (.94, .88, 1), (0, 0, .001)), ('forehead', .06, (1, 1.08, 1), (0, .008, .003))])
    drop_hair(ch); paint_head(ch, '#dcab88', scalp='color', hair='#6a5444', brow='#4a3626', age=1.1, eye='#5f8fc4', blush=.05); suited(ch, '#dcab88', tl=.58); pin(ch, .108, ch.bpos[ch.bi['Spine2']][1] + .045)
    hair(ch, auto_line(ch, 8, -14), lambda az, el: .009 + .014 * np.clip(np.sin(el), 0, 1) + .012 * np.exp(-((az - .5) / .7) ** 2) * np.cos(el), lambda p, d, c: np.array([-.75, .25, -.6]), '#4b3525', cards=560, length=.06, lift=.05, width=.018, seed=9, tipcolor='#5c4330'); return ch, dict(bulk=.95)

@fighter
def volo():
    ch = Char('Male_Adult_09', 'Male_Adult_20'); ch.reshape(**prop(ShoulderW=1.18, UpperArm=(.98, 1.34, 1.34), Forearm=(1, 1.26, 1.26), Spine2=(1, 1.18, 1.18), Neck=(.84, 1.34, 1.28), Thigh=(.97, 1.12, 1.12), Calf=(.97, 1.1, 1.1)))
    ch.sculpt([('jaw', .055, (1.05, 1, 1), (.004, 0, 0)), ('nose', .026, (1.05, 1, 1.06), (0, 0, .003)), ('eye', .028, (.98, .86, 1), (0, 0, -.001)), ('brow', .04, (1.05, 1, 1), (0, -.003, .004)), ('mouth', .028, (.95, .95, 1), (0, 0, .001))])
    drop_hair(ch); paint_head(ch, '#cf9d78', scalp='color', hair='#4a3a30', brow='#2c2019', age=1.4, beard='Male_Adult_05', beard_color='#4a3a2e', stubble=.35, eye='#6a5a3a')
    split(ch, '#cf9d78', plain='A', extra={'skin': lambda c: c['warm'] & ~c['low']}, over=dark_shoes(.35)); hair(ch, auto_line(ch, 10, -10), lambda az, el: .006 + .008 * np.clip(np.sin(el), 0, 1), 'fwd', '#2e221b', cards=600, length=.022, lift=.35, width=.014, seed=3)
    belt_at(ch, ch.bpos[ch.bi['Pelvis']][1] + .05, .02, 'leather|#2a2119|.5|0', 'metal|#8a8d92|.35|1'); return ch, dict(bulk=1.0)

@fighter
def bojo():
    ch = man('Business_Male_01', 'Business_Male_07', ShoulderW=1.18, Pelvis=(1, 1.16, 1.22), Spine=(1, 1.22, 1.32), Spine1=(1, 1.2, 1.28), Spine2=(1, 1.2, 1.22), Neck=(.74, 1.44, 1.38), Head=(1.18, 1.2, 1.18), Thigh=(.96, 1.2, 1.2), Calf=(.95, 1.16, 1.16)); ch.bulge(ch.torso(1.05) + [0, 0, .12], (.22, .22, .2), .035)
    ch.sculpt([('cheek', .05, (1.1, 1.04, 1.04), (.006, -.003, .004)), ('jaw', .06, (1.1, 1, 1), (.008, -.002, .002)), ('chin', .045, (1.1, .95, 1), (0, .002, .003)), ('nose', .03, (1.1, 1.05, 1.1), (0, -.001, .004)), ('eye', .028, (.92, .8, 1), (-.001, 0, -.003)), ('mouth', .032, (1.0, .85, 1), (0, 0, .002))])
    drop_hair(ch); paint_head(ch, '#e3ab8c', scalp='color', hair='#d9c48c', brow='#cdb27a', blush=.35, age=1.0, eye='#7a9fc0'); suited(ch, '#e3ab8c', 'silk|#7c1420|.4|0|C', .52, .6)
    r = np.random.default_rng(3); ph = r.uniform(0, 6, 8); lump = lambda az, el: .5 + .5 * np.sin(az * 3 + ph[0]) * np.cos(el * 5 + ph[1])
    hair(ch, az_line(17, -4, -34, 14), lambda az, el: .020 + .022 * np.clip(np.sin(el), 0, 1) + .010 * lump(az, el), lambda p, d, c: np.array([.7 * np.sin(c[2] * 30 + 1), -.25, .7 * np.cos(c[0] * 25)]) + [.2, -.1, .25 if d[2] > 0 else -.6], '#dcc07a', cards=760, length=.085, lift=.32, width=.02, wild=.32, droop=.16, seed=15, tipcolor='#efdca4', rim=140); return ch, dict(bulk=1.2)

@fighter
def justin():
    ch = Char('Business_Male_06', 'Male_Adult_02'); ch.reshape(**prop(ShoulderW=1.15, Pelvis=(1, .98, .98), Head=(1.17, 1.14, 1.15), Thigh=(1.05, 1.08, 1.08), Calf=(1.05, 1.06, 1.06)))
    ch.sculpt([('jaw', .05, (1.02, 1.04, 1), (0, -.002, 0)), ('chin', .035, (.95, 1.05, 1), (0, -.002, .003)), ('nose', .026, (.92, 1.04, 1.05), (0, 0, .003)), ('eye', .028, (.98, .88, 1), (0, 0, -.001)), ('mouth', .028, (1.05, .92, 1), (0, 0, .001))])
    drop_hair(ch); paint_head(ch, '#dda883', scalp='color', hair='#3a2a20', brow='#33241b', age=.9, eye='#5a4632', stubble=.12); split(ch, '#dda883', over=dark_shoes(.5))
    hair(ch, auto_line(ch, -4, -24), lambda az, el: .014 + .018 * np.clip(np.sin(el), 0, 1) + .008 * np.cos(az * 2 + 1), lambda p, d, c: np.array([.75, .2, -.55 + .4 * np.sin(c[0] * 40)]), '#33231a', cards=640, length=.075, lift=.10, width=.02, wild=.08, curl=.08, seed=21, tipcolor='#4a3426')
    gloves(ch, 'leather|#b3141c|.38|0|C', .013); belt_at(ch, ch.bpos[ch.bi['Pelvis']][1] + .06, .019, 'leather|#14100e|.4|0', 'metal|#c4c8cc|.25|1'); return ch, dict(bulk=.95)

@fighter
def javi():
    ch = Char('Male_Adult_07', 'Male_Adult_01'); ch.reshape(**prop(ShoulderW=1.17, Head=(1.17, 1.17, 1.16)))
    ch.sculpt([('cheek', .045, (1.08, 1, 1), (.004, -.002, .002)), ('jaw', .055, (1.08, 1, 1), (.006, 0, 0)), ('eye', .028, (1.08, 1.05, 1), (0, 0, .001)), ('nose', .026, (1.05, .98, 1.05), (0, 0, .002)), ('brow', .04, (1.05, 1, 1), (0, .002, .003))])
    drop_hair(ch); sb = lambda P, F, up, front: sstep(.060, .066, np.abs(P[..., 0])) * (P[..., 1] < F['LEye'][1] + .02) * (P[..., 1] > F['MNose'][1] - .012) * (P[..., 2] < F['LMasseter'][2] + .022) * .95
    paint_head(ch, '#e0ad8c', scalp='color', hair='#2c1f18', brow='#2a1d16', age=1.15, eye='#7fb0d8', beard='Male_Adult_05', beard_color='#2f221a', beard_mask=sb, stubble=.18); split(ch, '#e0ad8c', over=dark_shoes(.4))
    r = np.random.default_rng(8); ph = r.uniform(0, 6, 4)
    hair(ch, auto_line(ch, -16, -40, up=1), lambda az, el: .026 + .028 * np.clip(np.sin(el), 0, 1) + .012 * np.sin(az * 5 + ph[0]) * np.cos(el * 6), lambda p, d, c: norm(np.array([c[0] * 3, .1, c[2] * 2 - .1])) + np.array([.3 * np.sin(c[1] * 60), .15, -.45]), '#2b1d16', cards=900, length=.085, lift=.22, width=.021, wild=.24, droop=.22, curl=.16, seed=17, tipcolor='#453024', rim=160)
    ch.extra[-1].extras['color'] = '#3d2a1f'; return ch, dict(bulk=1.0)

@fighter
def lula():
    ch = Char('Male_Adult_14', 'Business_Male_07'); ch.reshape(**prop(ShoulderW=1.17, Pelvis=(.98, 1.14, 1.2), Spine=(.98, 1.18, 1.26), Spine1=(1, 1.18, 1.24), Spine2=(1, 1.18, 1.2), Neck=(.66, 1.44, 1.36), Head=(1.17, 1.2, 1.17), Thigh=(.93, 1.2, 1.2), Calf=(.93, 1.16, 1.16), UpperArm=(1, 1.3, 1.3), Forearm=(1, 1.28, 1.28))); ch.bulge(ch.torso(1.05) + [0, 0, .12], (.22, .22, .2), .035)
    ch.sculpt([('cheek', .045, (1.08, 1, 1.03), (.004, .002, .004)), ('nose', .032, (1.2, 1.05, 1.08), (0, -.002, .003)), ('eye', .028, (.96, .8, 1), (0, 0, -.002)), ('brow', .04, (1.05, 1, 1), (0, .001, .004))])
    drop_hair(ch); paint_head(ch, '#c98f6c', scalp='color', hair='#d8d5cf', brow='#cfcac2', age=1.35, eye='#4a3423', beard='Male_Adult_05', beard_color='#d9d6d0', blush=.12); split(ch, '#c98f6c', over=dark_shoes(.6))
    reg = lambda q, L: float(np.exp(-(((abs(q[0]) - 0) / .055) ** 2)) * (q[1] < L['mouth'][1] - .012) * (q[1] > L['chin'][1] - .03)) + .8 * float(abs(q[1] - (L['upperLip'][1] + .010)) < .008 and abs(q[0]) < .032) + .5 * float(abs(q[0]) > .045 and q[1] < L['mouth'][1] + .012 and q[1] > L['chin'][1] - .01 and q[2] > L['ear'][2] + .02)
    beard_cards(ch, reg, '#dedbd5', 900, .022, .009, out=.22)
    hair(ch, az_line(30, 4, -28, 24), lambda az, el: .008 + .012 * np.clip(np.sin(el), 0, 1), 'back', '#cfccc6', cards=620, length=.045, lift=.12, width=.017, seed=23, rim=90, tipcolor='#e2dfd9'); return ch, dict(bulk=1.15)

@fighter
def tayyip():
    ch = man('Business_Male_02', 'Medical_Male_03', ShoulderW=1.19, Spine2=(1.02, 1.16, 1.16), Head=(1.19, 1.14, 1.16), Thigh=(1.07, 1.1, 1.1), Calf=(1.07, 1.1, 1.1))
    ch.sculpt([('nose', .03, (1.02, 1.12, 1.14), (0, -.003, .005)), ('eye', .028, (.94, .82, 1), (0, 0, -.003)), ('brow', .04, (1.06, 1, 1), (0, -.003, .004)), ('jaw', .055, (1.03, 1.04, 1), (.002, -.002, 0)), ('mouth', .03, (.95, .85, 1), (0, -.001, 0))])
    drop_hair(ch); paint_head(ch, '#cf9873', scalp='color', hair='#77726c', brow='#4e4842', age=1.35, eye='#4e3a28', stache=('#8c867e', .030, .0095, .92))
    def pane(out, N, S, Z, c):
        g = np.maximum(sstep(.0016, .0006, np.abs((c['P'][..., 0] + .5) % .052 - .026)), sstep(.0016, .0006, np.abs(c['P'][..., 1] % .062 - .031))) * (Z[..., 0] > .5) * ~c['low'] * ~c['arms']; return out + (g * .30)[..., None], N, S, Z
    suited(ch, '#cf9873', 'silk|#5a1a20|.36|0|C', .60, over=pane); pin(ch, .115, ch.bpos[ch.bi['Spine2']][1] + .045, 'metal|#d8d8dc|.25|1')
    hair(ch, auto_line(ch, 6, -16, up=1), lambda az, el: .006 + .008 * np.clip(np.sin(el), 0, 1), 'back', '#6f6a64', cards=560, length=.04, lift=.04, width=.016, seed=25, tipcolor='#8a857e'); return ch, dict(bulk=1.08)

@fighter
def bibi():
    ch = man('Business_Male_03', 'Male_Adult_03', ShoulderW=1.19, Pelvis=(1, 1.12, 1.16), Spine=(1, 1.16, 1.22), Spine1=(1, 1.16, 1.2), Spine2=(1, 1.18, 1.18), Neck=(.80, 1.42, 1.34), Head=(1.18, 1.18, 1.17))
    ch.sculpt([('jaw', .06, (1.08, 1, 1), (.006, -.002, 0)), ('cheek', .045, (1.05, 1, 1), (.003, -.004, .002)), ('nose', .03, (1.08, 1.05, 1.08), (0, -.001, .003)), ('eye', .028, (.92, .8, 1), (0, 0, -.003)), ('mouth', .03, (1.02, .86, 1), (0, 0, 0)), ('chin', .04, (1.06, 1, 1), (0, 0, .003))])
    drop_hair(ch); paint_head(ch, '#d4a07e', scalp='color', hair='#c4c1bb', brow='#8f8a82', age=1.3, eye='#5a6a78'); suited(ch, '#d4a07e', 'silk|#24407c|.34|0|C', .60); pin(ch, .112, ch.bpos[ch.bi['Spine2']][1] + .045, 'metal|#cfd4da|.22|1')
    hair(ch, auto_line(ch, 4, -22, up=1), lambda az, el: .009 + .012 * np.clip(np.sin(el), 0, 1) + .007 * np.exp(-((az + .4) / .6) ** 2), lambda p, d, c: np.array([.9, .15, -.35]), '#c9c6c0', cards=620, length=.06, lift=.04, width=.018, seed=27, tipcolor='#dedbd6'); return ch, dict(bulk=1.12)

@fighter
def angie():
    ch = Char('Business_Female_02'); ch.cut('body', lambda c: c[:, 1] > ch.bpos[ch.bi['Head']][1]); ch.reshape(ShoulderW=1.16, UpperArm=(1.02, 1.3, 1.3), Forearm=(1.02, 1.26, 1.26), Hand=(1.12, 1.2, 1.2), Finger=(1.05, 1.16, 1.16), Clavicle=(1, 1.1, 1.1), Pelvis=(1, 1.16, 1.18), Spine=(1, 1.26, 1.3), Spine1=(1, 1.22, 1.24), Spine2=(1, 1.18, 1.18), Neck=(.80, 1.34, 1.3), Head=(1.19, 1.22, 1.2), Thigh=(1.0, 1.2, 1.2), Calf=(1.0, 1.18, 1.18), Foot=(1.08, 1.16, 1.16), Toe0=(1.08, 1.16, 1.16))
    ch.sculpt([('cheek', .05, (1.12, 1, 1.04), (.006, -.007, .003)), ('jaw', .055, (1.12, 1, 1), (.009, -.003, .002)), ('chin', .04, (1.08, .95, 1), (0, .002, .002)), ('corner', .02, (1, 1, 1), (0, -.004, 0)), ('eye', .028, (.94, .82, 1), (0, 0, -.002)), ('nose', .026, (1.12, 1, 1), (0, 0, 0))])
    drop_hair(ch, kill=lambda u, v: ((u > .47) & (u < .72) & (v < .07)) | ((u > .84) & (u < .91) & (v > .46) & (v < .72))); paint_head(ch, '#e2b294', scalp='color', hair='#b89a68', brow='#8f7448', age=1.2, eye='#6a93b8', lips='#b06a60', blush=.18)
    suit_hem(ch, .55); split(ch, '#e2b294', over=dark_shoes(.5))
    hair(ch, az_line(30, -30, -46, 8), lambda az, el: .020 + .014 * np.clip(np.sin(el), 0, 1) + .010 * np.exp(-((abs(az) - 1.7) / .6) ** 2), lambda p, d, c: norm(np.array([c[0] * 2, -.9 if d[1] < .5 else -.1, c[2]])) + (np.array([.7, 0, .1]) if d[2] > .3 and d[1] > .3 else np.zeros(3)), '#b8925a', cards=820, length=.075, lift=.03, width=.022, seed=29, rim=130, tipcolor='#d0ae74')
    return ch, dict(bulk=1.12)

@fighter
def naro():
    ch = Char('Male_Adult_15', 'Male_Adult_05'); ch.reshape(**prop(ShoulderW=1.18, Pelvis=(1, 1.08, 1.14), Spine=(1, 1.14, 1.22), Spine1=(1, 1.16, 1.2), Neck=(.74, 1.36, 1.3), Head=(1.18, 1.18, 1.17)))
    ch.sculpt([('nose', .03, (1.12, 1.02, 1.08), (0, 0, .003)), ('eye', .028, (.98, .86, 1), (0, 0, -.002)), ('cheek', .045, (1.06, 1, 1), (.004, 0, .003)), ('brow', .04, (1, 1, 1), (0, .001, .003))])
    drop_hair(ch); paint_head(ch, '#a8744f', scalp='color', hair='#e2e0dc', brow='#c9c6c0', age=1.3, eye='#3a2618', beard='Male_Adult_05', beard_color='#eae8e4'); suit_hem(ch, .4); split(ch, '#a8744f', over=dark_shoes(.55), extra={'A': lambda c: ~c['hand'] & ~c['foot']})
    reg = lambda q, L: 1.0 * float(q[1] < L['mouth'][1] - .010 and q[1] > L['chin'][1] - .035 and q[2] > L['ear'][2] + .012) + .9 * float(abs(q[1] - (L['upperLip'][1] + .010)) < .008 and abs(q[0]) < .032) + .7 * float(abs(q[0]) > .052 and q[1] < L['eye'][1] - .02 and q[1] > L['chin'][1] and q[2] > L['ear'][2] + .012)
    beard_cards(ch, reg, '#f0eeea', 1100, .030, .010, out=.22, seed=8)
    hair(ch, auto_line(ch, 4, -20, up=1), lambda az, el: .008 + .010 * np.clip(np.sin(el), 0, 1), 'back', '#dddad5', cards=560, length=.05, lift=.05, width=.017, seed=31, tipcolor='#efedea')
    y0 = ch.bpos[ch.bi['Pelvis']][1] - .02; ux = ch.bpos[ch.bi['L_UpperArm']][0]; ch.shell(vest_field(ch, y0, ch.bpos[ch.bi['Neck']][1] + .012), .013, 'wool|#c4631f|.8|0|B', smooth=2)
    for i in range(6): y = ch.bpos[ch.bi['Neck']][1] - .07 - i * .075; pin(ch, 0, y, 'metal|#c79a2c|.3|1|C', .009) if False else button(ch, y, 'metal|#c79a2c|.3|1')
    pocket_square(ch, 'silk|#5b2412|.4|0|C'); return ch, dict(bulk=1.1)

@fighter
def mo():
    ch = Char('Male_Adult_19'); ch.reshape(**prop(ShoulderW=1.18, Spine=(1, 1.1, 1.14), Neck=(.84, 1.3, 1.25), Head=(1.17, 1.15, 1.15)))
    ch.sculpt([('nose', .03, (1.08, 1.04, 1.08), (0, 0, .003)), ('eye', .028, (.98, .86, 1), (0, 0, -.001)), ('cheek', .045, (1.06, 1, 1), (.004, 0, .003)), ('jaw', .055, (1.06, 1, 1), (.004, 0, 0))])
    paint_head(ch, '#b98058', age=1.15, eye='#2a1a10'); paint_body(ch, {'A': lambda c: ~c['hand'] & ~c['foot']}, '#b98058'); paint_body(ch, {}, half=1)
    cape(ch, 'wool|#17130f|.75|0|B', y1=.16, half=118, chains=6, bones=4, w=1.42, stiff=.22, clasp=None, trim='metal|#c79a2c|.34|1'); return ch, dict(bulk=1.08)

# ============================================================================ legends
@fighter
def churchill():
    ch = Char('Business_Male_04', 'Business_Male_07'); ch.reshape(**prop(ShoulderW=1.16, Pelvis=(.98, 1.24, 1.32), Spine=(.98, 1.32, 1.46), Spine1=(1, 1.28, 1.42), Spine2=(1, 1.24, 1.28), Neck=(.58, 1.5, 1.44), Head=(1.18, 1.24, 1.2), Thigh=(.88, 1.26, 1.26), Calf=(.88, 1.2, 1.2))); ch.bulge(ch.torso(1.0) + [0, 0, .12], (.26, .25, .22), .06)
    ch.sculpt([('cheek', .055, (1.16, 1.06, 1.05), (.010, -.010, .004)), ('jaw', .07, (1.16, 1, 1), (.014, -.006, .003)), ('chin', .05, (1.12, .95, 1), (0, .002, .004)), ([0, 0, 0] + ch.L['chin'] + [0, -.035, -.03], .06, (1.25, 1, 1), (0, -.012, .012)), ('eye', .03, (.9, .8, 1), (0, 0, -.003)), ('brow', .045, (1.04, 1, 1), (0, -.005, .006)), ('lowerLip', .02, (1.05, 1.1, 1.1), (0, .001, .003))])
    drop_hair(ch); paint_head(ch, '#dfa98c', scalp='color', hair='#cfcac2', brow='#b9b2a8', blush=.28, age=1.3, eye='#6f8fae'); vneck = lambda c: c['tor'] & (np.abs(c['x'] - .5) < .07) & (c['y'] > .5) & (c['y'] < .68) & (c['L'] > .30)
    split(ch, '#dfa98c', over=dark_shoes(.35), extra={'A': lambda c: (c['lgi'] | c['tor'] & (np.abs(c['x'] - .5) < .215)) & ~vneck(c), 'B': lambda c: c['tor'] & (np.abs(c['x'] - .5) >= .215) | vneck(c)})
    bow(ch, 'silk|#23262f|.45|0|C', w=.060, dy=.072); hair(ch, az_line(48, 2, -24, 30), lambda az, el: .004, 'back', '#d2cdc5', cards=300, length=.03, lift=.03, width=.014, seed=33, cardskip=lambda az, el: el > .4)
    brimmed(ch, 'wool|#17171a|.78|0', 'silk|#0c0c0e|.5|0', [(1.03, .012), (1.0, .06), (.93, .105), (.80, .128), (.55, .124), (.30, .112), (1e-3, .108)], 1.42, .024, .010, 22, -6)
    m = ch.L['corner'] * [-.55, 1, 1] + [0, -.002, .006]; d = norm(np.array([-.32, -.06, 1.])); v, f = tube([m - d * .015, m + d * .02, m + d * .085, m + d * .10], [.0085, .0105, .011, .0095], 12); ch.add(v, f, 'leather|#4a2a18|.7|0', 'Head'); v, f = sphere(m + d * .101, [.0098, .0098, .006], 12, 6); ch.add(v, f, 'metal|#ff7a2a|.8|0||2.2', 'Head')
    y = ch.bpos[ch.bi['Spine']][1] + .05; P = [np.array([x, y - .035 * (1 - (x / .10) ** 2), 0]) for x in np.linspace(-.10, .10, 17)]; P = [np.array([p[0], p[1], front_z(ch, p[0], p[1]) + .006]) for p in P]; v, f = tube(P, .0032, 6); ch.add(v, f, 'metal|#d9b45a|.24|1', 'Spine')
    cape(ch, 'wool|#17181c|.85|0|A', y1=.42, half=96, chains=5, bones=3, w=1.30, stiff=.34, clasp=None); return ch, dict(bulk=1.3)

def bare(ch, skin, z='A', **k): paint_body(ch, {'skin': lambda c: c['cov'] & (c['warm'] | (c['L'] > .3) | (c['P'][..., 1] > 1.12)), z: lambda c: c['P'][..., 1] < 1.12}, skin, nstr=1.7, fill=.16, **k)

@fighter
def caesar():
    ch = Char('Sports_Male_01'); ch.reshape(**prop(ShoulderW=1.18, UpperArm=(1, 1.32, 1.32), Forearm=(1, 1.28, 1.28), Spine2=(1, 1.16, 1.16), Neck=(.88, 1.36, 1.28), Thigh=(1.03, 1.16, 1.16)))
    ch.sculpt([('nose', .03, (1.0, 1.1, 1.18), (0, -.002, .007)), ('noseBridge', .02, (1.05, 1, 1), (0, 0, .005)), ('cheek', .045, (.96, 1, 1), (-.002, .002, 0)), ('jaw', .05, (1.05, 1.04, 1), (.003, -.002, 0)), ('chin', .035, (1.05, 1.05, 1), (0, -.002, .004)), ('eye', .028, (.98, .84, 1), (0, 0, -.003)), ('mouth', .028, (1, .82, 1), (0, 0, 0))])
    drop_hair(ch); paint_head(ch, '#c8916a', tex='Male_Adult_13', scalp='color', hair='#6a5d50', brow='#4a3c30', age=1.4, eye='#4a3a28'); bare(ch, '#c8916a')
    hair(ch, az_line(34, 8, -12, 26), lambda az, el: .006 + .006 * np.clip(np.sin(el), 0, 1), 'fwd', '#6e6052', cards=680, length=.028, lift=.16, width=.015, curl=.1, seed=35, tipcolor='#857566'); laurel(ch, 'metal|#d9a93a|.24|1|B')
    ch.shell(vest_field(ch, ch.bpos[ch.bi['Spine']][1] - .10, ch.bpos[ch.bi['Neck']][1] - .06, .95), .007, 'wool|#8f1216|.85|0|A', smooth=2); cuirass(ch, 'metal|#b8862e|.32|1', .018, trim='leather|#5a1c14|.55|0'); pteruges(ch, 'leather|#7a1d16|.6|0', 'metal|#d9a93a|.3|1')
    limb_plate(ch, 'Forearm', 'Hand', .25, .92, 'leather|#4a2718|.5|0', .008, 'metal|#d9a93a|.3|1'); limb_plate(ch, 'Calf', 'Foot', .18, .93, 'metal|#b8862e|.32|1', .010, 'metal|#e0bb5a|.25|1'); ch.shell(limb_field(ch, 'Calf', 'Foot', .92, 2.), .006, 'leather|#4a2718|.55|0', smooth=1)
    shoulder_pads(ch, 'leather|#7a1d16|.55|0', (.088, .068, .092), .03, 2, 'metal|#d9a93a|.3|1'); cape(ch, 'wool|#8f1216|.8|0|A', y1=.22, half=92, w=1.2, clasp='metal|#d9a93a|.24|1|B'); return ch, dict(bulk=1.08)

@fighter
def cleo():
    ch = Char('Sports_Female_02'); ch.reshape(ShoulderW=1.10, UpperArm=(1.02, 1.16, 1.16), Forearm=(1.02, 1.14, 1.14), Hand=(1.05, 1.08, 1.08), Finger=(1.05, 1.06, 1.06), Spine2=(1, 1.06, 1.06), Neck=(1.0, 1.08, 1.06), Head=(1.14, 1.12, 1.12), Thigh=(1.07, 1.12, 1.12), Calf=(1.07, 1.08, 1.08))
    ch.sculpt([('nose', .026, (.94, 1.08, 1.12), (0, -.001, .004)), ('eye', .03, (1.12, 1.02, 1), (.001, .001, .001)), ('mouth', .026, (1.0, 1.12, 1.06), (0, 0, .002)), ('cheek', .04, (1.04, 1, 1), (.003, .003, .002)), ('chin', .03, (.92, 1, 1), (0, 0, .001))])
    def kohl(out, N, P, F, U, sk):
        for s in (1, -1):
            e = F['LEye'] * [s, 1, 1]; x = (P[..., 0] - e[0]) * s; y = P[..., 1] - e[1]; fr = (P[..., 2] > F['LMasseter'][2]) * sk; k = np.clip(sstep(1.25, .95, np.hypot(x / .021, y / .0105)), 0, 1) * fr; k = np.maximum(k, sstep(.0045, .002, np.abs(y - .10 * (x - .014) - .002)) * (x > .010) * sstep(.046, .040, x) * fr); lid = sstep(.0135, .008, np.abs(y - .013)) * sstep(.026, .016, np.abs(x)) * fr * .75; out = out * (1 - lid[..., None]) + hexc('#1f7f9a') * lid[..., None]; out = out * (1 - k[..., None]) + hexc('#0c0a0a') * k[..., None]
        return out, N
    drop_hair(ch); paint_head(ch, '#c08a60', scalp='color', hair='#14100f', brow='#120e0d', age=.8, eye='#3a5a3a', lips='#a83a34', blush=.12, extra=kohl); paint_body(ch, {'skin': lambda c: c['hand'] | c['warm'], 'A': lambda c: (c['tor'] | c['lgi']) & ~c['warm'] & ~c['hand']}, '#c08a60', over=dark_shoes(1.0))
    hair(ch, az_line(21, -38, -52, 2), lambda az, el: .018 + .006 * np.clip(np.sin(el), 0, 1) + .014 * np.clip((abs(az) - 1) / .8, 0, 1), lambda p, d, c: np.array([c[0] * .5, -1., c[2] * .3]) if d[1] < .75 else norm(np.array([c[0], -.3, c[2]])), '#141014', cards=1200, length=lambda az, el: .045 if abs(az) < .85 else .105, lift=.005, width=.018, droop=.05, seed=37, rim=200, tipcolor='#1c1820')
    c, rx, rz = head_fit(ch, 24, .026); a = np.radians(np.linspace(-180, 180, 64)); v, f = tube(c + np.stack([np.sin(a) * rx, 0 * a, np.cos(a) * rz], 1), [.0085] * 64, 8, False); G = 'metal|#e0ae3a|.2|1'; ch.add(v, f, G, 'Head'); q = c + [0, 0, rz]; v, f = tube([q + [0, -.01, 0], q + [0, .016, .012], q + [0, .040, .006], q + [0, .056, .020], q + [0, .052, .036]], [.006, .011, .013, .009, .004], 9); ch.add(v, f, G, 'Head'); v, f = sphere(c + [0, .004, rz + .007], [.012, .012, .008], 14, 8); ch.add(v, f, 'metal|#1f7fb0|.15|.2', 'Head')
    for i in np.linspace(-170, 170, 26): t = np.radians(i); o = c + [np.sin(t) * rx, 0, np.cos(t) * rz]; (abs(i) > 35) and ch.add(*tube([o, o + [np.sin(t) * .006, -.05, np.cos(t) * .006]], [.0035, .005], 6), G, 'Head')
    for e0, e1, m, o in ((62, 48, G, .012), (48, 38, 'metal|#a83a2a|.25|.3', .012), (38, 33, G, .014), (33, 21, 'metal|#1f6f8a|.25|.3|C', .012), (21, 16, G, .014), (16, 7, 'metal|#a83a2a|.25|.3', .012), (7, 1, G, .014)): collar_disc(ch, e0, e1, m, o)
    limb_plate(ch, 'UpperArm', 'Forearm', .48, .66, G, .006); limb_plate(ch, 'Forearm', 'Hand', .62, .95, G, .006, 'metal|#1f6f8a|.25|.3'); limb_plate(ch, 'Calf', 'Foot', .30, .98, G, .008, 'metal|#1f6f8a|.25|.3'); ch.shell(limb_field(ch, 'Calf', 'Foot', .97, 2.), .004, G, smooth=1)
    y = ch.bpos[ch.bi['Spine']][1] + .02; belt_at(ch, y, .024, G, 'metal|#1f6f8a|.2|.3', off=.012, bone='Spine', bw=.03); skirt(ch, 'dress', 'silk|#efe8d6|.55|0|A', y - .01, .16, .10, 57, 8, 3, off=.012, stiff=.26, a0=28, a1=332); skirt(ch, 'apron', 'silk|#c79a2c|.4|0|B', y - .015, .34, .05, 11, 2, 3, off=.018, stiff=.35, a0=-22, a1=22, wave=.004); return ch, dict(bulk=.85)

@fighter
def napoleon():
    ch = Char('Pilot_Male_01', 'Business_Male_06'); ch.reshape(**prop(ShoulderW=1.16, Pelvis=(1, 1.10, 1.14), Spine=(1, 1.14, 1.2), Spine1=(1, 1.14, 1.18), Spine2=(1, 1.16, 1.16), Neck=(.74, 1.36, 1.3), Head=(1.18, 1.17, 1.16), Thigh=(.84, 1.14, 1.14), Calf=(.84, 1.12, 1.12), UpperArm=(.92, 1.24, 1.24), Forearm=(.92, 1.2, 1.2)))
    ch.sculpt([('nose', .026, (.94, 1.06, 1.1), (0, -.001, .005)), ('jaw', .055, (1.05, .98, 1), (.004, 0, 0)), ('chin', .035, (1.05, 1.02, 1), (0, 0, .004)), ('mouth', .026, (.86, .95, 1), (0, 0, .001)), ('eye', .028, (.98, .84, 1), (0, 0, -.002)), ('brow', .04, (1.02, 1, 1), (0, -.004, .004))])
    drop_hair(ch); paint_head(ch, '#dfb08e', scalp='color', hair='#2c1f18', brow='#2a1d16', age=1.0, eye='#7f93a3', blush=.08); suit_hem(ch, .5)
    split(ch, '#dfb08e', over=dark_shoes(.3), extra={'A': lambda c: c['tor'] & ~((np.abs(c['x'] - .5) < .055) & (c['y'] > .40) & (c['y'] < .60))})
    hair(ch, az_line(28, -6, -26, 20), lambda az, el: .007 + .007 * np.clip(np.sin(el), 0, 1), 'fwd', '#2e2019', cards=560, length=.036, lift=.03, width=.016, seed=39, cardskip=lambda az, el: el > .5); bicorne(ch, 'wool|#131318|.8|0', 'metal|#d9a93a|.3|1|C', None)
    epaulette(ch, 'metal|#d9a93a|.3|1|C'); sash(ch, 'silk|#a80f16|.38|0', .042, trim='metal|#d9a93a|.3|1'); G = 'metal|#d9a93a|.3|1|C'; ys = ch.bpos[ch.bi['Spine2']][1]
    for i in range(5):
        for s in (1, -1): button(ch, ys + .09 - i * .062, G, .0085, s * (.062 - i * .006))
    v, f = lathe([(1e-3, .006), (.018, .005), (.021, 0)], 8, axis='z'); z = front_z(ch, .10, ys - .01); ch.add(v + [.105, ys - .01, z + .012], f, 'metal|#eef0f4|.2|1', 'Spine2')
    long_tie(ch, 'silk|#f0ede4|.55|0', .16, .034, .040); limb_plate(ch, 'Calf', 'Foot', -.06, .98, 'leather|#14110f|.32|0', .013, None); ch.shell(limb_field(ch, 'Calf', 'Foot', .96, 2.), .006, 'leather|#14110f|.32|0', smooth=1); limb_plate(ch, 'Forearm', 'Hand', .60, .97, 'wool|#a80f16|.8|0', .010, G); return ch, dict(bulk=.98)

@fighter
def alexander():
    ch = Char('Sports_Male_01'); ch.reshape(**prop(ShoulderW=1.18, UpperArm=(1, 1.34, 1.34), Forearm=(1, 1.3, 1.3), Spine2=(1, 1.16, 1.18), Neck=(.92, 1.34, 1.26), Thigh=(1.05, 1.2, 1.2), Calf=(1.05, 1.16, 1.16), Head=(1.17, 1.13, 1.15)))
    ch.sculpt([('nose', .026, (.92, 1.04, 1.1), (0, 0, .004)), ('noseBridge', .02, (1, 1, 1), (0, 0, .005)), ('jaw', .055, (1.06, 1.05, 1), (.004, -.002, 0)), ('chin', .035, (1.05, 1.06, 1), (0, -.003, .004)), ('eye', .028, (1.05, .94, 1), (0, 0, -.001)), ('mouth', .026, (.96, 1.08, 1.04), (0, 0, .002)), ('brow', .04, (1.03, 1, 1), (0, -.002, .004))])
    drop_hair(ch); paint_head(ch, '#d79f76', tex='Male_Adult_16', scalp='color', hair='#a87b42', brow='#7a5630', age=.95, eye='#5f86a8'); bare(ch, '#d79f76', 'C')
    hair(ch, az_line(30, -26, -50, 12), lambda az, el: .018 + .018 * np.clip(np.sin(el), 0, 1) + .016 * np.clip((abs(az) - 1) / 1.2, 0, 1), lambda p, d, c: norm(np.array([c[0] * 2, .25 if d[1] > .6 else -.8, c[2] - .1])) + np.array([.35 * np.sin(c[1] * 55), 0, .35 * np.cos(c[1] * 48)]), '#a67840', cards=1000, length=lambda az, el: .06 if abs(az) < .7 else .09, lift=.05, width=.021, wild=.08, curl=.20, droop=.22, seed=41, rim=180, tipcolor='#d0a35e')
    B = 'metal|#c08a34|.28|1'; ch.shell(vest_field(ch, ch.bpos[ch.bi['Spine']][1] - .10, ch.bpos[ch.bi['Neck']][1] - .06, .95), .007, 'wool|#e8dcc4|.85|0|C', smooth=2); cuirass(ch, B + '|B', .018, trim='metal|#e6c46a|.22|1'); pteruges(ch, 'wool|#e8dcc4|.8|0|C', B)
    s2 = ch.bpos[ch.bi['Spine2']]; z = max(p.v[(np.abs(p.v[:, 0]) < .03) & (np.abs(p.v[:, 1] - s2[1]) < .04)][:, 2].max(initial=-9) for p in ch.extra if not p.mat.startswith('hair'))
    for i in range(16): a = i / 16 * 2 * np.pi; L = .050 if i % 2 else .036; p = np.array([0, s2[1] + .015, z + .004]); d = np.array([np.sin(a), np.cos(a), 0]); w = np.array([d[1], -d[0], 0]) * .005; ch.add(np.array([p + d * .014 + w, p + d * L, p + d * .014 - w, p + d * .02 + [0, 0, .005]]), [[0, 3, 1], [1, 3, 2], [0, 1, 2]], 'metal|#f0d27a|.2|1', 'Spine2')
    v, f = sphere([0, s2[1] + .015, z + .003], [.016, .016, .007], 18, 8); ch.add(v, f, 'metal|#f0d27a|.2|1', 'Spine2')
    limb_plate(ch, 'Forearm', 'Hand', .22, .92, B, .009, 'metal|#e6c46a|.22|1'); limb_plate(ch, 'Calf', 'Foot', .05, .93, B, .010, 'metal|#e6c46a|.22|1'); ch.shell(limb_field(ch, 'Calf', 'Foot', .92, 2.), .006, 'leather|#5a3420|.55|0', smooth=1); shoulder_pads(ch, B, (.09, .07, .095), .03, 2, 'metal|#e6c46a|.22|1')
    cape(ch, 'wool|#24407c|.8|0|A', y1=.16, half=88, w=1.25, clasp='metal|#f0d27a|.22|1'); return ch, dict(bulk=1.1)

@fighter
def genghis():
    ch = Char('Male_Adult_15', 'Male_Adult_09'); ch.reshape(**prop(ShoulderW=1.24, Pelvis=(1, 1.18, 1.22), Spine=(1, 1.22, 1.3), Spine1=(1, 1.24, 1.3), Spine2=(1, 1.24, 1.26), Neck=(.66, 1.56, 1.46), Head=(1.18, 1.26, 1.2), Thigh=(.98, 1.22, 1.22), Calf=(.98, 1.2, 1.2), UpperArm=(1, 1.4, 1.4), Forearm=(1, 1.36, 1.36), Hand=(1.18, 1.28, 1.28)))
    ch.sculpt([('cheek', .05, (1.12, 1, 1.02), (.008, .002, .003)), ('jaw', .06, (1.12, 1, 1), (.010, 0, 0)), ('chin', .04, (1.1, 1, 1), (0, 0, .004)), ('eye', .028, (.94, .70, 1), (0, 0, -.003)), ('brow', .042, (1.06, 1, 1), (0, -.005, .007)), ('nose', .028, (1.16, 1, 1.02), (0, 0, .001))])
    drop_hair(ch); paint_head(ch, '#b57f58', scalp='color', hair='#1a1412', brow='#17110f', age=1.5, eye='#2a1a10', stubble=.25, stubble_color='#1a1412'); suit_hem(ch, .45); split(ch, '#b57f58', over=dark_shoes(.4), extra={'A': lambda c: ~c['hand'] & ~c['foot'] & ~c['lgi']})
    reg = lambda q, L: 1.0 * float(abs(q[0]) < .022 and q[1] < L['lowerLip'][1] - .014 and q[1] > L['chin'][1] - .03) + 1. * float(abs(abs(q[0]) - .036) < .007 and q[1] < L['upperLip'][1] + .008 and q[1] > L['chin'][1])
    beard_cards(ch, reg, '#1c1513', 260, .055, .011, out=.16, seed=11); beard_cards(ch, lambda q, L: float(abs(q[1] - (L['upperLip'][1] + .009)) < .006 and abs(q[0]) < .038), '#1c1513', 220, .016, .009, out=.2, down=.6, seed=12); hair(ch, az_line(30, -30, -52, 10), lambda az, el: .008 + .010 * np.clip((abs(az) - 1.2) / 1.2, 0, 1), lambda p, d, c: np.array([c[0], -1, c[2] - .1]), '#191311', cards=560, length=.10, lift=.02, width=.02, seed=43, rim=160, cardskip=lambda az, el: abs(az) < 1.15)
    G = 'metal|#c79a2c|.32|1|C'; y0 = ch.bpos[ch.bi['Spine']][1] - .06; ny = ch.bpos[ch.bi['Neck']][1]; q = ch.shell(vest_field(ch, y0, ny - .015, .96), .018, 'metal|#6a4a30|.5|.35|B', smooth=2); q.v = q.v + q.normals() * (.005 * np.abs(np.sin(q.v[:, 1] * np.pi / .042)))[:, None]
    belt_at(ch, y0 + .015, .03, 'leather|#2a1810|.5|0', G, off=.034, bw=.045); shoulder_pads(ch, 'metal|#6a4a30|.45|.5|B', (.112, .08, .115), .035, 3, G); limb_plate(ch, 'Forearm', 'Hand', .25, .95, 'leather|#3a2216|.5|0', .011, G)
    for s in 'LR': pass
    a = np.radians(np.linspace(-150, 150, 44)); n = ch.bpos[ch.bi['Neck']]; ray = surf(ch); P, N = [], []
    for t in a:
        for k, rr in enumerate((.10, .13, .16)): o = np.array([np.sin(t) * rr * 1.25, 2.3, n[2] - .015 + np.cos(t) * rr * .92]); h = ray(o, [0, -1, 0], 3); (h is not None and h[1] > n[1] - .16) and (P.append(h + [0, .022, .010 * np.cos(t)]), N.append(norm(np.array([np.sin(t), .9, np.cos(t)]))))
    fur(ch, np.array(P), np.array(N), 'Spine2', '#5a4634', .062, .034, 8, 3)
    c, rx, rz = head_fit(ch, 24, .012); v, f = lathe([(1.0, 0), (1.04, .03), (.92, .085), (.62, .125), (.24, .150), (.08, .175), (1e-3, .18)], 36); ch.add(v * [rx, 1, rz] + c, f, 'leather|#5a2f1a|.6|0|A', 'Head'); v, f = sphere(c + [0, .185, 0], [.016, .02, .016], 14, 8); ch.add(v, f, G, 'Head'); v, f = tube([c + [0, .195, 0], c + [0, .24, -.01], c + [0, .23, -.06]], [.006, .010, .002], 8); ch.add(v, f, 'silk|#8f1216|.5|0', 'Head')
    P, N = [], []
    for t in np.radians(np.linspace(-180, 180, 54)):
        for k in range(3): d = np.array([np.sin(t), .25 * (k - 1), np.cos(t)]); P.append(c + [np.sin(t) * rx * 1.05, .006 + k * .016, np.cos(t) * rz * 1.05]); N.append(norm(d))
    fur(ch, np.array(P), np.array(N), 'Head', '#6a5440', .040, .030, 7, 5, .1); return ch, dict(bulk=1.3)

@fighter
def joan():
    ch = Char('Sports_Female_02', 'Female_Adult_13'); ch.reshape(ShoulderW=1.14, UpperArm=(1.02, 1.22, 1.22), Forearm=(1.02, 1.2, 1.2), Hand=(1.1, 1.14, 1.14), Finger=(1.06, 1.12, 1.12), Spine2=(1, 1.1, 1.1), Neck=(.96, 1.16, 1.12), Head=(1.14, 1.11, 1.12), Thigh=(1.07, 1.14, 1.14), Calf=(1.07, 1.12, 1.12), Foot=(1.05, 1.12, 1.12), Toe0=(1.05, 1.12, 1.12))
    ch.sculpt([('jaw', .05, (1.02, 1.02, 1), (.002, 0, 0)), ('eye', .03, (1.08, 1.0, 1), (0, 0, 0)), ('brow', .04, (1, 1, 1), (0, -.002, .002)), ('mouth', .026, (.94, .95, 1), (0, 0, 0))])
    drop_hair(ch); paint_head(ch, '#e6b896', scalp='color', hair='#5a3a24', brow='#4a3020', age=.85, eye='#6f94b0', blush=.12, lips='#b8685c'); paint_body(ch, {'skin': lambda c: c['hand']}, '#e6b896', over=lambda out, N, S, Z, c: (out * np.where(c['skin'], 1, .28)[..., None], N, S, Z))
    hair(ch, az_line(27, -28, -40, 8), lambda az, el: .014 + .010 * np.clip(np.sin(el), 0, 1) + .012 * np.clip((abs(az) - 1) / .9, 0, 1), lambda p, d, c: np.array([c[0] * .8 + (.5 if d[2] > .4 and d[1] > .3 else 0), -1. if d[1] < .7 else -.2, c[2] * .4]), '#5c3b25', cards=900, length=lambda az, el: .055 if abs(az) < .8 else .08, lift=.02, width=.019, seed=45, rim=170, tipcolor='#7c5434')
    S = 'metal|#c6ccd4|.24|1'; G = 'metal|#d9a93a|.28|1'; cuirass(ch, S, .018, abs_=False, straps=False, trim=G); ch.shell(limb_field(ch, 'UpperArm', 'Forearm', .10, .86), .010, S, smooth=2); limb_plate(ch, 'Forearm', 'Hand', .12, .96, S, .012, G); gloves(ch, S, .007); shoulder_pads(ch, S, (.095, .075, .10), .03, 3, G)
    limb_plate(ch, 'Thigh', 'Calf', .30, .90, S, .012, G); limb_plate(ch, 'Calf', 'Foot', .06, .97, S, .012, G); ch.shell(limb_field(ch, 'Calf', 'Foot', .95, 2.), .008, S, smooth=1)
    for s in 'LR': k = ch.bpos[ch.bi[f'{s}_Calf']]; z = max(p.v[(np.abs(p.v[:, 0] - k[0]) < .02) & (np.abs(p.v[:, 1] - k[1]) < .03)][:, 2].max(initial=-9) for p in [ch.parts['body']]); v, f = sphere([k[0], k[1] + .01, z - .004], [.052, .056, .030], 18, 10); ch.add(v, f, S, f'{s}_Calf')
    collar_disc(ch, 66, 34, S, .020); collar_disc(ch, 34, 30, G, .024, rows=4)
    y = ch.bpos[ch.bi['Spine']][1] - .005; belt_at(ch, y, .02, 'leather|#4a2a18|.5|0', G, off=.030); skirt(ch, 'tabF', 'wool|#24407c|.8|0|B', y - .01, .36, .07, 17, 3, 3, off=.030, stiff=.3, a0=-52, a1=52, wave=.006); skirt(ch, 'tabB', 'wool|#24407c|.8|0|B', y - .01, .30, .09, 21, 3, 3, off=.030, stiff=.3, a0=118, a1=242, wave=.008)
    cape(ch, 'wool|#e8ecf4|.8|0|A', y1=.26, half=84, w=1.05, clasp=G, chains=4); return ch, dict(bulk=.95)

@fighter
def lincoln():
    ch = Char('Business_Male_01', 'Male_Adult_13'); ch.reshape(**prop(ShoulderW=1.10, UpperArm=(1.08, 1.12, 1.12), Forearm=(1.08, 1.12, 1.12), Hand=(1.24, 1.2, 1.2), Finger=(1.16, 1.12, 1.12), Spine=(1.03, 1, 1), Spine1=(1.03, 1.02, 1.02), Spine2=(1.02, 1.06, 1.06), Neck=(1.06, 1.16, 1.12), Head=(1.26, 1.08, 1.14), Thigh=(1.12, 1.06, 1.06), Calf=(1.12, 1.06, 1.06)))
    ch.sculpt([('cheek', .045, (.86, 1, .96), (-.006, .004, -.002)), ('jaw', .055, (.96, 1.06, 1), (-.001, -.004, 0)), ('chin', .04, (.98, 1.1, 1.04), (0, -.007, .006)), ('nose', .032, (1.1, 1.12, 1.14), (0, -.003, .006)), ('eye', .028, (.96, .86, 1), (0, 0, -.004)), ('brow', .042, (1.08, 1, 1), (0, -.003, .008)), ('ear', .045, (1.2, 1.14, 1.05), (.006, 0, 0))])
    curt = lambda P, F, up, front: default_beard(P, F, up, front) * np.clip(sstep(.020, .032, np.linalg.norm((P - F['MBottomLip'])[..., :2] * [1, 1.15], axis=-1)), 0, 1)
    drop_hair(ch); paint_head(ch, '#c4926e', scalp='color', hair='#231a16', brow='#1e1613', age=1.6, eye='#6a7078', beard='Male_Adult_05', beard_color='#2a201b', beard_mask=curt); suited(ch, '#c4926e', None, hemk=.5); bow(ch, 'silk|#1c1a18|.4|0|C', w=.060, h=.028)
    reg = lambda q, L: float(q[1] < L['lowerLip'][1] - .014 and q[1] > L['chin'][1] - .035 and np.hypot(q[0], (q[1] - L['lowerLip'][1])) > .024) + 0.25 * float(abs(q[0]) > .058 and q[1] < L['mouth'][1] + .01 and q[1] > L['chin'][1] and q[2] > L['ear'][2] + .014); beard_cards(ch, reg, '#2a201b', 900, .030, .011, out=.22, seed=13)
    hair(ch, az_line(28, -6, -34, 18), lambda az, el: .009 + .008 * np.clip(np.sin(el), 0, 1), lambda p, d, c: np.array([c[0], -.3, -.5]), '#221915', cards=640, length=.05, lift=.10, width=.018, wild=.10, seed=47, rim=130, cardskip=lambda az, el: el > .45)
    brimmed(ch, 'silk|#111114|.42|0', 'silk|#050506|.6|0', [(1.03, .012), (1.0, .06), (.98, .13), (1.02, .20), (1.06, .232), (1.04, .238), (1e-3, .236)], 1.40, .016, .012, 24, -5)
    y = ch.bpos[ch.bi['Pelvis']][1] + .05; skirt(ch, 'coat', 'wool|#17171a|.85|0|A', y, .56, .07, 41, 6, 3, off=.018, stiff=.34, a0=32, a1=328, wave=.006); return ch, dict(bulk=.95)

@fighter
def adolf():
    ch = Char('Business_Male_06', 'Male_Adult_02'); ch.reshape(**prop(ShoulderW=.98, UpperArm=(1, .98, .98), Forearm=(1.02, .98, .98), Hand=(1.05, 1.02, 1.02), Spine=(1, 1.04, 1.14), Spine1=(1, 1.0, 1.04), Spine2=(1, .98, .98), Pelvis=(1, 1.06, 1.1), Neck=(1.02, .98, .98), Head=(1.24, 1.26, 1.22), Thigh=(.92, 1.06, 1.06), Calf=(.90, 1.02, 1.02), Foot=(1.22, 1.24, 1.24), Toe0=(1.2, 1.24, 1.24)))
    ch.sculpt([('nose', .034, (1.28, 1.12, 1.2), (0, -.004, .008)), ('ear', .05, (1.32, 1.2, 1.1), (.014, 0, .004)), ('chin', .04, (.86, .9, .95), (0, .006, -.006)), ('jaw', .055, (.95, .96, 1), (-.003, .002, 0)), ('eye', .030, (1.1, 1.08, 1), (0, 0, .001)), ('browIn', .025, (1, 1, 1), (0, .006, .001)), ('cheek', .04, (.95, 1, 1), (-.002, -.004, 0))])
    drop_hair(ch); paint_head(ch, '#dcb59a', scalp='color', hair='#2a211c', brow='#2a211c', age=1.2, eye='#7f8f9c', blush=.85, stache=('#1c1613', .0125, .0105, 1.)); split(ch, '#dcb59a', over=dark_shoes(.6))
    hair(ch, auto_line(ch, 6, -14, up=1), lambda az, el: .006 + .006 * np.clip(np.sin(el), 0, 1), lambda p, d, c: np.array([-.9, -.35, .35 if d[2] > .2 else -.4]), '#241b17', cards=560, length=.075, lift=.02, width=.018, seed=49, droop=.08); B = 'leather|#3a2a1c|.6|0|C'
    belt_at(ch, ch.bpos[ch.bi['Pelvis']][1] + .055, .03, B, 'metal|#8a7a58|.5|1', off=.016, bw=.05); long_tie(ch, 'wool|#3a2a1c|.8|0|C', .30, .02, .03); return ch, dict(bulk=.85)

@fighter
def establishment():
    ch = man('Business_Male_01', 'Business_Male_04', ShoulderW=1.26, Spine2=(1.02, 1.2, 1.18), Spine1=(1.02, 1.1, 1.1), Head=(1.2, 1.12, 1.16), Neck=(1.0, 1.3, 1.22), Thigh=(1.1, 1.14, 1.14), Calf=(1.1, 1.12, 1.12), Hand=(1.26, 1.24, 1.24), Finger=(1.24, 1.12, 1.12))
    ch.sculpt([('cheek', .045, (.92, 1, 1), (-.004, .006, .002)), ('jaw', .055, (1.04, 1.06, 1), (.003, -.003, 0)), ('chin', .04, (1, 1.1, 1), (0, -.006, .006)), ('eye', .03, (1.06, .82, 1), (0, 0, -.004)), ('brow', .045, (1.08, 1, 1), (0, -.006, .009)), ('nose', .028, (.9, 1.08, 1.12), (0, -.002, .005))])
    drop_hair(ch); paint_head(ch, '#c79a2c', scalp='bald', age=1.6)
    r = 1024; crack = np.abs(fbm(r, 5, 5, 11)) < .010; crack = blur(crack.astype(float), 1.1); sk = blur(ch.headskin.astype(float), 1); c = ch.tex['head_color']; L = np.clip(lum(c) / .62, .45, 1.25)[..., None]; g = hexc('#d9a93a') * L; k = np.clip(crack * 1.6, 0, 1)[..., None]; g = g * (1 - k) + hexc('#1a0f06') * k; ch.tex['head_color'] = np.clip(c * (1 - sk[..., None]) + g * sk[..., None], 0, 1); o = ch.tex['head_orm']; o[..., 1] = o[..., 1] * (1 - sk) + (.26 + k[..., 0] * .5) * sk; o[..., 2] = np.maximum(o[..., 2], sk * (1 - k[..., 0]))
    suited(ch, '#0d0d10', 'silk|#c79a2c|.3|.2|C', .62)
    for s in (1, -1): e = ch.L['eye'] * [s, 1, 1]; v, f = sphere(e + [0, .0005, .0135], [.0155, .0075, .0052], 14, 8); ch.add(v, f, 'metal|#ffc24a|.4|0||6', 'Head')
    gloves(ch, 'metal|#c79a2c|.28|1|C', .006); pin(ch, .118, ch.bpos[ch.bi['Spine2']][1] + .05, 'metal|#ffd27a|.2|1', .015)
    n = ch.bpos[ch.bi['Neck']]; a = np.radians(np.linspace(62, 298, 40)); t = np.stack([np.sin(a) * .125, np.full(40, n[1] + .13) + .05 * -np.cos(a), n[2] - .02 + np.cos(a) * .115], 1); b = np.stack([np.sin(a) * .15, np.full(40, n[1] - .03), n[2] - .02 + np.cos(a) * .12], 1); V = np.vstack([b, t]); FF = []
    for i in range(39): FF += [[i, i + 1, i + 40], [i + 1, i + 41, i + 40]]
    V2 = np.vstack([V, V * [.95, 1, 1] + [0, 0, .006]]); FF = np.array(FF); FF = np.vstack([FF, FF[:, ::-1] + 80]); ch.add(V2, FF, 'wool|#0a0a0d|.6|0|B', 'Spine2'); v, f = tube(t, .0045, 7); ch.add(v, f, 'metal|#d9a93a|.25|1|C', 'Spine2')
    cape(ch, 'silk|#0a0a0d|.5|0|B', y1=.10, half=100, chains=6, bones=4, w=1.4, clasp='metal|#d9a93a|.22|1|C', trim='metal|#d9a93a|.3|1|C'); return ch, dict(bulk=1.15)
