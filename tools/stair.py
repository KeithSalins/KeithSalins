"""H3b, K1: the stair in shade, the bars of sun as their own light, and the three people."""
from layers_common import *
im = load('stair.jpg'); s = 2200 / 1500; H, W = im.shape
yy, xx = np.mgrid[0:H, 0:W]
# people out
boxes = {'pair': (578, 355, 640, 433), 'one': (762, 410, 802, 505)}
clean = im.copy(); spr = {}
bars = (im > .22)
for k, (a, b, c, d) in boxes.items():
    X0, Y0, X1, Y1 = [int(v * s) for v in (a, b, c, d)]
    reg = im[Y0:Y1, X0:X1]
    # rebuild each row by interpolating between the left and right edge of the box
    l = im[Y0:Y1, X0 - 14:X0].mean(1); rr = im[Y0:Y1, X1:X1 + 14].mean(1)
    # the bars slope a little, so shift the right-hand sample back up
    t = np.linspace(0, 1, X1 - X0)[None]
    slope = 0.03 * (X1 - X0)
    ys = np.arange(Y1 - Y0)
    fill = np.zeros_like(reg)
    for i in range(X1 - X0):
        sh = slope * i / (X1 - X0)
        L_ = np.interp(ys - sh, ys, l); R_ = np.interp(ys + slope - sh, ys, rr)
        fill[:, i] = L_ * (1 - t[0, i]) + R_ * t[0, i]
    clean[Y0:Y1, X0:X1] = fill
    al = np.clip((fill - reg) / np.maximum(fill, .03) * 1.6 - .35, 0, 1)
    al[reg < .045] = np.maximum(al, .9)[reg < .045]
    al = cv2.GaussianBlur(cv2.morphologyEx(al, cv2.MORPH_OPEN, np.ones((3, 3))), (0, 0), .7)
    spr[k] = al; save(f'stair-{k}.webp', np.full(reg.shape, .012), al, None, 80); print(k, X0, Y0, X1 - X0, Y1 - Y0)
# bars out: only floor and right wall, not the roof openings
light = poly(im.shape, [(590 * s, 395 * s), (776 * s, 405 * s), (776 * s, 290 * s), (800 * s, 262 * s), (850 * s, 180 * s), (925 * s, 30 * s), (945 * s, -5), (2205, -5), (2205, 1245), (820 * s, 1245)]) > .5
hot = light & (clean > .13)
m = cv2.dilate(hot.astype(np.uint8), np.ones((13, 13)))
small = cv2.resize(clean, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA); ms = cv2.resize(m, (small.shape[1], small.shape[0]), interpolation=cv2.INTER_NEAREST)
shade = cv2.resize(inpaint(small, ms, 5), (W, H), interpolation=cv2.INTER_CUBIC)
rng = np.random.default_rng(2); shade += rng.normal(0, .004, shade.shape).astype(np.float32)
soft = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3)
dark = clean * (1 - soft) + shade * soft
dark = np.minimum(dark, clean + .01)
beam = np.clip((clean - dark), 0, 1) * soft
floor = poly(im.shape, [(386 * s, 398 * s), (922 * s, 416 * s), (1306 * s, 641 * s), (1520 * s, 768 * s), (1520 * s, 860 * s), (0, 860 * s)])
save('stair-shade.webp', dark, None, 1600, 80)
save('stair-sun-floor.webp', beam * floor, None, 1600, 80)
save('stair-sun-wall.webp', beam * (1 - floor), None, 1600, 80)
cv2.imwrite(os.environ.get('V', '/tmp') + '/stair_c.png', cv2.resize(np.clip(np.vstack([np.hstack([dark, clean]), np.hstack([beam * floor, beam * (1 - floor)])]) * 330, 0, 255).astype(np.uint8), None, fx=.42, fy=.42, interpolation=cv2.INTER_AREA))
