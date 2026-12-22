"""H4: the stone building without its tower, and the six floors as separate pieces."""
from layers_common import *
im = cv2.imread(os.path.join(ROOT, 'ext.webp'), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
g, a = im[..., 0], im[..., 3]; H, W = g.shape
ox, oy = 200, 50
L, C, R = 313 + ox, 852 + ox, 1004 + ox          # left edge, near corner, right edge
# floor lines measured on the still: y at left edge, near corner, right edge (crop coordinates)
lines = [(136, 70, 152), (240, 187, 243), (355, 311, 350), (469, 437, 460), (583, 564, 566), (698, 688, 690), (830, 830, 830)]
rail = 783 + oy                                     # top of the balustrade
tower = (g < .42) & (a > .5)
tower[rail:] = False
box = np.zeros_like(tower); box[:, L - 6:R + 6] = True
tower &= box
tw = cv2.morphologyEx(tower.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9)))
soft = np.zeros_like(a); soft[(cv2.dilate(tw, np.ones((5, 5))) > 0)] = 1; soft[rail + 3:] = 0
keepL = g > .62                                     # balustrade posts rising above the rail stay with the base
base_a = a * (1 - np.where(keepL & (np.arange(H)[:, None] > 765 + oy), 0, soft))
base_g = g.copy()
# between the balusters the tower showed through: open those gaps to the page
gap = np.zeros_like(a); gap[rail + 8:rail + 42, 300:R + 4] = 1
see = np.clip((.62 - g) / .3, 0, 1) * gap
base_a = base_a * (1 - see); base_g = np.where((gap > 0) & (see > 0), .9, base_g)
save('ext-base.webp', base_g, base_a, 1400, 84)
meta = []
for i in range(6):                                  # i = 0 is the top floor
    t, b = lines[i], lines[i + 1]
    last = i == 5
    pts = [(L - 8, t[0] + oy - (8 if i == 0 else 0)), (C, t[1] + oy - (8 if i == 0 else 0)), (R + 8, t[2] + oy - (8 if i == 0 else 0)),
           (R + 8, b[2] + oy), (C, b[1] + oy), (L - 8, b[0] + oy)]
    m = poly(g.shape, pts)
    if last: src_a = np.where(np.arange(H)[:, None] < rail, soft * a, 0) * m
    else: src_a = soft * a * m
    y0, y1 = int(min(p[1] for p in pts)) - 4, int(max(p[1] for p in pts)) + 4
    y1 = min(y1, rail + 1) if last else y1
    save(f'ext-floor{6 - i}.webp', g[y0:y1, L - 10:R + 10], src_a[y0:y1, L - 10:R + 10], None, 84)
    meta.append([6 - i, L - 10, y0, R - L + 20, y1 - y0])
print(meta)
v = np.full((H, W), .75); v = v * (1 - base_a) + base_g * base_a
cv2.imwrite(os.environ.get('V', '/tmp') + '/ext_base.png', (v[700:1500, 200:1500] * 255).astype(np.uint8))
