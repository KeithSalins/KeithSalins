"""H8, T2: the pavilion switched off, and the same pavilion lit without its people."""
from layers_common import *
im = load('pav.jpg'); H, W = im.shape
ox, oy = 280, 650
lit = im.copy()
for a, b in ((759, 780), (785, 806), (1134, 1152), (1396, 1408), (1553, 1575), (1581, 1603)):
    for y0, y1, r0, r1 in ((oy + 268, oy + 324, oy + 240, oy + 264), (oy + 351, oy + 408, oy + 410, oy + 434)):
        w = slice(1030, 1048) if a > 1000 else slice(664, 682)          # clean glass, for the fall-off
        g = im[y0:y1, w].mean(1) / im[r0:r1, w].mean()
        g[g < .3] = np.nan; prof = im[r0:r1, a:b].mean(0)
        new = prof[None] * g[:, None]; lit[y0:y1, a:b] = np.where(np.isnan(new), im[y0:y1, a:b], new + np.random.default_rng(a).normal(0, .006, new.shape))
save('pav-lit.webp', lit, None, 2000, 80)
box = poly(im.shape, [(462, 768), (2138, 768), (2150, 1240), (440, 1240)], 4)
off = im * (1 - box) + (np.minimum(im, .03) + im * .07) * box
save('pav-off.webp', cv2.GaussianBlur(off.astype(np.float32), (0, 0), .6), None, 1600, 80)
row = im[oy + 180, :]; dark = np.where(row < .12)[0]
runs = np.split(dark, np.where(np.diff(dark) > 1)[0] + 1); print('posts', [(int(r[0]), len(r)) for r in runs if 6 <= len(r) <= 40])
cv2.imwrite(os.environ.get('V', '/tmp') + '/pav_c.png', np.clip(np.vstack([lit[850:1300, 300:1700], off[850:1300, 300:1700] * 3]) * 255, 0, 255).astype(np.uint8))
