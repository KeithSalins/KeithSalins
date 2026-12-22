"""H3a: the room without people, and the two people as one sprite."""
from layers_common import *
im = load('door.jpg'); s = 2200 / 1500; H, W = im.shape
yy, xx = np.mgrid[0:H, 0:W]; X, Y = xx / s, yy / s
rng = np.random.default_rng(1); noise = cv2.GaussianBlur(rng.normal(0, 1, im.shape).astype(np.float32), (0, 0), .8) * .012
edge = 594 - 5.4 * (Y - 280) / 353                  # where the jamb meets the opening
base = 705 - (X - 540) * .165                       # where the jamb meets the floor
box = (X > 430) & (X < 660) & (Y > 585) & (Y < 756)
jamb = box & (X > 542 - (Y - 585) * .02) & (X < edge) & (Y < base)
sky = box & (X >= edge) & (Y < 632.6)
wedge = poly(im.shape, [(540 * s, 706 * s), (380 * s, 733 * s), (306 * s, 803 * s), (700 * s, 711 * s), (737 * s, 702 * s), (737 * s, 632 * s), (586 * s, 632 * s), (586 * s, 690 * s)]) > .5
floor = box & wedge & ~jamb & (Y >= 632.6)
fval = np.percentile(im[floor], 80); sval = im[int(560 * s):int(580 * s), int(600 * s):int(730 * s)].mean()
sm = cv2.GaussianBlur(im, (0, 0), 1.2)
person = np.zeros_like(im)
person[floor] = np.clip((1 - im / fval) * 1.25 - .2, 0, 1)[floor]
mirror = cv2.remap(im, (xx - (yy - 588 * s) * .03).astype(np.float32), (2 * 588 * s - yy).astype(np.float32), cv2.INTER_LINEAR)
person[jamb] = np.clip((1 - im / np.maximum(mirror, .2)) * 1.6 - .5, 0, 1)[jamb]
person[sky & (sm < .043)] = 1
for cx, cy, rx, ry in ((582.3, 600, 7.2, 10), (628.2, 605.5, 7.4, 10)):
    person = np.maximum(person, np.clip((1 - np.hypot((X - cx) / rx, (Y - cy) / ry)) * 9, 0, 1))
opened = cv2.morphologyEx(person.astype(np.float32), cv2.MORPH_OPEN, np.ones((4, 4)))
person = np.where(floor & (Y > 712), person, opened).astype(np.float32)
n_, lab, st, _ = cv2.connectedComponentsWithStats((person > .3).astype(np.uint8))
keep = np.isin(lab, [i for i in range(1, n_) if st[i][4] > 380 or (st[i][4] > 24 and st[i][1] > 712 * s)])
person = cv2.GaussianBlur(person * cv2.dilate(keep.astype(np.uint8), np.ones((3, 3))), (0, 0), .7)
hole = cv2.dilate((person > .05).astype(np.uint8), np.ones((11, 11))) > 0
clean = im.copy()
clean[hole & jamb] = mirror[hole & jamb]; clean[hole & sky] = (sval + noise * .4)[hole & sky]; clean[hole & floor] = (fval + noise)[hole & floor]
save('door-open.webp', clean, None, 1600, 80)
x0, y0, x1, y1 = int(432 * s), int(585 * s), int(655 * s), int(755 * s)
save('door-people.webp', np.full(im.shape, .02)[y0:y1, x0:x1], person[y0:y1, x0:x1], None, 80)
print('people box', x0, y0, x1 - x0, y1 - y0)
v = np.hstack([im[800:1140, 600:1120], clean[800:1140, 600:1120], (.6 - person * .6)[800:1140, 600:1120]])
cv2.imwrite(os.environ.get('V', '/tmp') + '/door_c.png', np.clip(v * 255 * 1.3, 0, 255).astype(np.uint8))
