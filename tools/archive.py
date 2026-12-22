"""W1: the corridor with every drawer shut, by looking a few drawers further down the same wall."""
from layers_common import *
im = load('archive.jpg'); s = 2200 / 1800; H, W = im.shape
vx, vy = 883 * s, 572 * s
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
def shifted(sign, k):
    """the wall seen k columns deeper (k may be negative, towards us)"""
    q = (xx - vx) * sign
    f = 1 / (1 + k * D[sign] * np.maximum(q, 1))
    return cv2.remap(im, (vx + (xx - vx) * f).astype(np.float32), (vy + (yy - vy) * f).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
# column seams measured along each wall: 1/q is evenly spaced
left = np.array([883 - v for v in (212, 362, 459, 525, 575, 614)]) * s
right = np.array([v - 883 for v in (1603, 1466, 1377, 1304, 1253, 1211)]) * s
D = {}
for sg, a in ((-1, left), (1, right)):
    inv = 1 / a; d = np.polyfit(np.arange(len(a)), inv, 1); D[sg] = d[0]; print(sg, np.round(np.diff(inv) * 1e5, 2), d[0])

# open drawers, outlined by hand on the still (1800 px wide), with the shadow each one throws
DR = [(-1, [(392, 3), (460, 3), (530, 80), (530, 200), (500, 207), (478, 265), (388, 215)]),
      (-1, [(382, 262), (540, 260), (599, 310), (598, 411), (586, 440), (470, 412), (470, 515), (376, 505)]),
      (-1, [(594, 306), (632, 308), (653, 350), (651, 398), (614, 440), (588, 432)]),
      (-1, [(703, 183), (722, 168), (777, 168), (779, 230), (740, 247), (704, 245)]),
      (-1, [(700, 362), (727, 366), (734, 390), (733, 421), (700, 419)]),
      (-1, [(682, 551), (723, 551), (724, 600), (700, 640), (682, 637)]),
      (-1, [(698, 640), (737, 641), (739, 690), (713, 747), (698, 742)]),
      (-1, [(748, 487), (798, 487), (798, 556), (750, 556)]),
      (-1, [(792, 446), (824, 448), (824, 478), (792, 478)]),
      (1, [(1164, 203), (1198, 159), (1291, 161), (1291, 240), (1242, 270), (1164, 265)]),
      (1, [(1256, 262), (1322, 219), (1447, 219), (1454, 312), (1454, 426), (1368, 450), (1360, 352), (1256, 378)]),
      (1, [(1138, 545), (1255, 543), (1255, 674), (1210, 670), (1205, 613), (1139, 609)]),
      (1, [(1011, 275), (1066, 275), (1066, 324), (1011, 326)]),
      (1, [(984, 461), (1049, 461), (1049, 505), (984, 506)])]
mk = [poly(im.shape, np.array(p) * s) for _, p in DR]
U = np.clip(sum(mk), 0, 1); shut = im.copy(); boxes = []
def look(a, sign, k, up=0):
    """the same wall k columns deeper and `up` rows' height lower"""
    q = np.maximum((xx - vx) * sign, 1)
    f = 1 / np.maximum(1 + k * D[sign] * np.maximum((xx - vx) * sign, 1), .05)
    return cv2.remap(a, (vx + (xx - vx) * f).astype(np.float32), (vy + (yy - vy + up * q) * f).astype(np.float32), cv2.INTER_LINEAR, borderValue=-1)
def across(a, sign, k):
    """the same spot on the opposite wall"""
    q = np.maximum((xx - vx) * sign, 1); f = 1 / np.maximum(1 + k * D[sign] * q, .05)
    return cv2.remap(a, (vx - sign * q * f * D[sign] / D[-sign]).astype(np.float32), (vy + (yy - vy) * f).astype(np.float32), cv2.INTER_LINEAR, borderValue=-1)
for (sign, p), m in sorted(zip(DR, mk), key=lambda t: -t[0][0]):
    ring = (cv2.dilate(m, np.ones((27, 27))) > .5) & (cv2.dilate(U, np.ones((5, 5))) < .05)
    best = None
    for n in (-4, -3, -2, -1, 1, 2, 3, 4):
        if (look(U, sign, n)[m > .5] > .05).mean() > .02: continue        # would show another open drawer
        for d in (-.08, -.04, 0, .04, .08):
            a = look(im, sign, n + d)
            if (a[m > .5] < 0).any(): continue
            g = np.clip(im[ring].mean() / a[ring].mean(), .6, 1.6); e = np.abs(a[ring] * g - im[ring]).mean()
            if best is None or e < best[0]: best = (e, n + d, g, a * g)
    if best is None or best[0] > .08:
        # look up or down the wall instead. The search runs on the drawer's own patch of the picture
        ys, xs = np.where(cv2.dilate(m, np.ones((27, 27))) > .5); sl = np.s_[ys.min():ys.max() + 1:2, xs.min():xs.max() + 1:2]
        q = np.maximum((xx[sl] - vx) * sign, 1); inside, rim, ref = m[sl] > .5, ring[sl], im[sl]
        def patch(a, n, row):
            f = 1 / np.maximum(1 + n * D[sign] * q, .05)
            return cv2.remap(a, (vx + sign * q * f).astype(np.float32), (vy + (yy[sl] - vy + row * q) * f).astype(np.float32), cv2.INTER_LINEAR, borderValue=-1)
        vx, vy = np.float32(vx), np.float32(vy); pick = None
        for row in np.concatenate([np.arange(.2, .6, .004), np.arange(-.6, -.2, .004)]).astype(np.float32):
            for n in np.float32((0, 1, 2)):
                if (patch(U, n, row)[inside] > .05).mean() > .02: continue
                a = patch(im, n, row)
                if (a[inside] < 0).any(): continue
                r2 = rim & (a > 0); g = np.clip(ref[r2].mean() / a[r2].mean(), .6, 1.6); e = np.abs(a[r2] * g - ref[r2]).mean()
                if pick is None or e < pick[0]: pick = (e, n, row, g)
        if pick and (best is None or pick[0] < best[0]): best = (pick[0], pick[2], pick[3], look(im, sign, pick[1], pick[2]) * pick[3])
    if best is None:
        for k in np.arange(-3, 3, .05):
            a = across(shut.astype(np.float32), sign, k)
            if (a[m > .5] < 0).any(): continue
            r2 = ring & (a > 0); g = np.clip(im[r2].mean() / a[r2].mean(), .5, 1.8); e = np.abs(a[r2] * g - im[r2]).mean()
            if best is None or e < best[0]: best = (e, k, g, a * g)
    print('drawer', sign, None if best is None else [round(float(v), 3) for v in best[:3]])
    w = cv2.GaussianBlur(m, (0, 0), 1.2)
    if best: shut = shut * (1 - w) + best[3] * w
    y, x = np.where(m > .02); boxes.append((x.min() - 3, y.min() - 3, np.ptp(x) + 7, np.ptp(y) + 7, 0, m))
m = U
# the person, from the shape of the still
X0, X1, Y0, Y1 = int(898 * s), int(948 * s), int(552 * s), int(712 * s)
reg = im[Y0:Y1, X0:X1]; t = np.linspace(0, 1, X1 - X0)[None]
back = im[Y0:Y1, X0 - 8:X0].mean(1)[:, None] * (1 - t) + im[Y0:Y1, X1:X1 + 8].mean(1)[:, None] * t
al = np.clip((back - reg) / np.maximum(back, .05) * 2.2 - .9, 0, 1).astype(np.float32); al = cv2.morphologyEx(al, cv2.MORPH_CLOSE, np.ones((5, 5)))
nn, lb, ss, _ = cv2.connectedComponentsWithStats((al > .4).astype(np.uint8)); keep = np.isin(lb, [i for i in range(1, nn) if ss[i][4] > 250]); al = cv2.GaussianBlur(al * keep, (0, 0), .7)
save('archive-person.webp', reg, al, None, 84); print('person', X0, Y0, X1 - X0, Y1 - Y0)
hh = cv2.GaussianBlur(cv2.dilate((al > .05).astype(np.float32), np.ones((7, 7))), (0, 0), 1.5)
shut[Y0:Y1, X0:X1] = shut[Y0:Y1, X0:X1] * (1 - hh) + cv2.GaussianBlur(back.astype(np.float32), (0, 0), 1) * hh
save('archive-shut.webp', shut, None, 1800, 78)
out = []
for j, (x, y, w, h, a, blob) in enumerate(boxes):
    x, y = max(x, 0), max(y, 0); sl = np.s_[y:y + h, x:x + w]
    save(f'archive-d{j + 1}.webp', im[sl], cv2.GaussianBlur(blob.astype(np.float32), (0, 0), 1.2)[sl], None, 78); out.append([int(x), int(y), int(min(w, W - x)), int(min(h, H - y))])
print(json.dumps(out)); print('columns', D)
cv2.imwrite(os.environ.get('V', '/tmp') + '/arch_s.png', cv2.resize(np.clip(np.vstack([shut, np.maximum(im, m * .6)]) * 330, 0, 255).astype(np.uint8), None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA))
