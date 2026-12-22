"""O1: the pillar without its ring. The ring itself is drawn live, in the same perspective."""
from layers_common import *
im = load('monument.jpg'); H, W = im.shape; ox = 1000
clean = im.copy()
rng = np.random.default_rng(1)
yy, xx = np.mgrid[0:H, 0:W]
edgeL = lambda y: ox + 426 + (y - 270) * (396 - 426) / (1100 - 270)
edgeR = lambda y: ox + 568 + (y - 270) * (586 - 568) / (1100 - 270)
shaft = (xx > edgeL(yy)) & (xx < edgeR(yy)) & (yy > 262) & (yy < 1104)
sky = (yy < 905) & ~shaft & (yy > 440) & (xx > ox + 100) & (xx < ox + 880)
v = im[300:430, ox + 100:ox + 300].mean()
clean[sky] = (v + rng.normal(0, .007, im.shape))[sky]
# shaft: ring front crosses 720..845, its shadow 925..1060. Rebuild flutes by following each flute down.
good = np.r_[300:700, 852:915, 1066:1100]
U = np.linspace(0, 1, 260)
def sample(y): return cv2.remap(im, (edgeL(y) + U * (edgeR(y) - edgeL(y))).astype(np.float32)[None], np.full((1, 260), y, np.float32), cv2.INTER_LINEAR)[0]
prof = {int(y): sample(y) for y in good}
a_ = np.mean([prof[y] for y in range(660, 700)], 0); b_ = np.mean([prof[y] for y in range(856, 912)], 0); c_ = np.mean([prof[y] for y in range(1070, 1098)], 0)
for y in list(range(698, 856)) + list(range(912, 1072)):
    if y < 856: t = (y - 698) / 158; p = a_ * (1 - t) + b_ * t
    else: t = (y - 912) / 160; p = b_ * (1 - t) + c_ * t
    xs = np.where(shaft[y])[0]; u = (xs - edgeL(y)) / (edgeR(y) - edgeL(y))
    clean[y, xs] = np.interp(u, U, p) + rng.normal(0, .008, len(xs))
save('monument-pillar.webp', clean, None, 2000, 80)
# shaft + capital cut out, so the back half of the ring can pass behind it
cap = [(366, 116), (650, 134), (650, 162), (606, 293), (590, 300), (570, 298), (570, 262), (425, 262), (425, 290), (386, 290), (366, 280)]
m = poly(im.shape, [(x + ox, y) for x, y in cap])
m = np.maximum(m, poly(im.shape, [(edgeL(255), 255), (edgeR(255), 255), (edgeR(1106), 1106), (edgeL(1106), 1106)]))
x0, y0, x1, y1 = ox + 360, 110, ox + 656, 1106
save('monument-shaft.webp', clean[y0:y1, x0:x1], m[y0:y1, x0:x1], None, 84); print('shaft', x0, y0, x1 - x0, y1 - y0)


cv2.imwrite(os.environ.get('V', '/tmp') + '/mon_c.png', cv2.resize((np.clip(clean, 0, 1) * 255).astype(np.uint8)[:, ox:], None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA))
