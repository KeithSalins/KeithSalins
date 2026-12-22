"""H1: split towers.jpg into sky + far pair + left + right, and find the windows."""
from layers_common import *
im = load('towers.jpg'); H, W = im.shape
P = {
 'left':  [(-5,-5),(468,-5),(1004,125),(1000,470),(890,640),(700,905),(283,1505),(-5,1505)],
 'farL':  [(1000,437),(1163,452),(1057,1505),(200,1505),(640,905),(850,640),(960,470)],
 'farR':  [(1247,454),(1464,472),(2384,1505),(1286,1505),(1230,632)],
 'right': [(1418,8),(1424,-5),(2405,-5),(2405,1335),(1374,346)],
}
rng = np.random.default_rng(3)
towers = np.clip(sum(poly(im.shape, P[k]) for k in P), 0, 1)
inside = cv2.erode(towers, np.ones((9, 9)))
# windows already lit in the still, darkened so they can be switched on
bright = ((im > .55) & (inside > .99)).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(bright)
lit = np.zeros_like(bright)
for i in range(1, n):
    x, y, w, h, a = st[i]
    if a > 90 and a / (w * h) > .5 and w < 40 and h < 40: lit[lab == i] = 1; print('lit', x, y, w, h)
mask = cv2.dilate(lit, np.ones((5, 5)))
dark = im.copy()
low = cv2.erode(cv2.GaussianBlur(im, (0, 0), 1.2), np.ones((31, 31)))
dark[mask > 0] = (low + rng.normal(0, .006, im.shape))[mask > 0]
dark = np.clip(dark, 0, 1).astype(np.float32)

wins = {}
loc = cv2.blur(dark, (61, 61))
for k in P:
    m = cv2.erode(poly(im.shape, P[k]), np.ones((7, 7))) > .99
    cells = ((dark < loc * .62) & m).astype(np.uint8)
    cells = cv2.morphologyEx(cells, cv2.MORPH_OPEN, np.ones((5, 5)))
    cs, _ = cv2.findContours(cells, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    out = []
    for c in cs:
        a = cv2.contourArea(c)
        if not 110 < a < 2600: continue
        hull = cv2.convexHull(c)
        if a / cv2.contourArea(hull) < .88: continue
        q = cv2.approxPolyDP(hull, .06 * cv2.arcLength(hull, True), True)[:, 0]
        if len(q) != 4: continue
        e = [np.hypot(*(q[i] - q[i - 1])) for i in range(4)]
        if min(e) < 7 or max(e) / min(e) > 3.2: continue
        if q[:, 1].max() > 1180 or q[:, 1].min() < 12 or q[:, 0].min() < 8 or q[:, 0].max() > W - 8: continue
        out.append([int(v) for v in q.reshape(-1)])
    # the ones that were lit in the original always stay in the pool
    wins[k] = out; print(k, len(out))
orig = []
cs, _ = cv2.findContours(lit, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
for c in cs:
    q = cv2.approxPolyDP(cv2.convexHull(c), .06 * cv2.arcLength(c, True), True)[:, 0]
    if len(q) == 4: orig.append([int(v) for v in q.reshape(-1)])
print('orig', len(orig))
import random; random.seed(5)
pick = {'left': 34, 'farL': 60, 'farR': 46, 'right': 40}
res = {k: random.sample(wins[k], min(pick[k], len(wins[k]))) for k in P}
for q in orig:
    k = 'farL' if q[0] < 1200 else 'right'
    res[k].insert(0, q)
json.dump({'far': res['farL'] + res['farR'], 'left': res['left'], 'right': res['right']}, open(os.path.join(OUT, 'windows.json'), 'w'), separators=(',', ':'))
far = np.clip(poly(im.shape, P['farL']) + poly(im.shape, P['farR']), 0, 1)
save('towers-far.webp', dark, far, 2000, 74)
save('towers-left.webp', dark, poly(im.shape, P['left']), 2000, 74)
save('towers-right.webp', dark, poly(im.shape, P['right']), 2000, 74)
sky = im[:, 1200]; print('sky', [round(float(sky[y]), 3) for y in (5, 200, 400, 700, 1000, 1400)])
v = cv2.merge([(np.clip(dark * 1.8, 0, 1) * 255).astype(np.uint8)] * 3)
for k in res:
    for q in res[k]: cv2.fillPoly(v, [np.array(q).reshape(-1, 2)], (90, 220, 255))
for k in P: cv2.polylines(v, [np.array(P[k], np.int32)], True, (0, 0, 255), 1)
cv2.imwrite(os.environ.get('V', '/tmp') + '/tw.png', cv2.resize(v, None, fx=.7, fy=.7, interpolation=cv2.INTER_AREA))
