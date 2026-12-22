"""G1, D1: the room in shade, the bars of sun as their own light, and the near chair as a sprite."""
from layers_common import *
V = os.environ.get("V", "/tmp")
im = load('table.jpg'); s = 2200 / 1500; H, W = im.shape
yy, xx = np.mgrid[0:H, 0:W]
floor = poly(im.shape, [(0, 580 * s), (80 * s, 562 * s), (262 * s, 540 * s), (390 * s, 526 * s), (560 * s, 520 * s), (1100 * s, 524 * s), (1500 * s, 560 * s), (1500 * s, 830 * s), (0, 830 * s)]) > .5
table = poly(im.shape, [(608 * s, 533 * s), (655 * s, 519 * s), (948 * s, 527 * s), (944 * s, 541 * s), (936 * s, 548 * s), (912 * s, 548 * s), (912 * s, 612 * s), (884 * s, 627 * s), (884 * s, 547 * s), (674 * s, 542 * s), (674 * s, 608 * s), (648 * s, 614 * s), (648 * s, 541 * s), (612 * s, 540 * s)]) > .5
chair = poly(im.shape, [(673 * s, 523 * s), (736 * s, 523 * s), (745 * s, 570 * s), (743 * s, 630 * s), (728 * s, 636 * s), (676 * s, 636 * s)]) > .5
hot = floor & ~table & (im > .47)
m = cv2.dilate(hot.astype(np.uint8), np.ones((11, 11))); m[table] = 0
small = cv2.resize(im, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
ms = cv2.resize(m, (small.shape[1], small.shape[0]), interpolation=cv2.INTER_NEAREST)
mt = cv2.dilate(np.maximum(m, (table | chair).astype(np.uint8)), np.ones((7, 7)))
ms = cv2.resize(mt, (small.shape[1], small.shape[0]), interpolation=cv2.INTER_NEAREST)
shade = cv2.resize(inpaint(small, ms, 6), (W, H), interpolation=cv2.INTER_CUBIC)
soft = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 2.5)
dark = np.minimum(im * (1 - soft) + shade * soft, im + .01)
fr = np.zeros(im.shape, bool)
for a_, b_ in ((640, 648.5), (877, 884.5), (911.5, 920)): fr[int(545 * s):int(612 * s), int(a_ * s):int(b_ * s)] = True
fr &= im > .47; dark[cv2.dilate(fr.astype(np.uint8), np.ones((3, 3))) > 0] = .2
beam = np.clip(im - dark, 0, 1) * soft
# chair out of the shaded room: floor is rebuilt from either side of it
X0, X1, Y0, Y1 = int(668 * s), int(750 * s), int(518 * s), int(640 * s)
dk = ((im < .13) & (xx > X0) & (xx < X1) & (yy > Y0) & (yy < Y1) & chair)
sil = cv2.morphologyEx(dk.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3)))
n_, lab, st, _ = cv2.connectedComponentsWithStats(sil); sil = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
al = cv2.GaussianBlur(cv2.dilate(sil, np.ones((3, 3))).astype(np.float32), (0, 0), .8)
save('table-chair.webp', im[Y0:Y1, X0:X1], al[Y0:Y1, X0:X1], None, 84); print('chair', X0, Y0, X1 - X0, Y1 - Y0)
hole = cv2.dilate((chair).astype(np.uint8), np.ones((7, 7))) > 0
X, Y = xx / s, yy / s
rng = np.random.default_rng(4); noise = rng.normal(0, .006, im.shape).astype(np.float32)
room = dark.copy()
row = cv2.GaussianBlur(dark[:, int(752 * s):int(768 * s)].mean(1).reshape(-1, 1), (0, 0), 3)[:, 0]
under = np.repeat(row[:, None], W, 1)
back, top_y, lip = 522.3 + (X - 674) * .017, 533.5 + (X - 612) * .006, 541.6 + (X - 612) * .012
surface = im[int(524 * s):int(531 * s), int(740 * s):int(746 * s)].mean(); front = im[int(536 * s):int(541 * s), int(650 * s):int(670 * s)].mean()
behind = np.where(Y < back, dark[int(514 * s), int(700 * s)], np.where(Y < top_y, surface, np.where(Y < lip, front, under))) + noise
room[hole] = behind[hole]
room = np.where(cv2.dilate(hole.astype(np.uint8), np.ones((3, 3))) > 0, cv2.GaussianBlur(room.astype(np.float32), (0, 0), .8), room)
save('table-shade.webp', room, None, 1600, 80)
dx = int(112 * s); src = np.roll(np.roll(beam, dx, 1), int(round(dx * .109)), 0)
beam2 = np.where(hole & (Y > 575), src, np.where(hole, 0, beam)) * (~table)
beam2[(yy < 700) | (Y < 524)] = 0
save('table-sun.webp', beam2, None, 1600, 80)
cv2.imwrite(V + '/table_c.png', cv2.resize(np.clip(np.vstack([np.hstack([room, im]), np.hstack([beam2, np.where(al > .5, im, .8)])]) * 300, 0, 255).astype(np.uint8), None, fx=.42, fy=.42, interpolation=cv2.INTER_AREA))
