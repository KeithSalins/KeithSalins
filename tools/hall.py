"""H3c: the hall without its people, and the nearest walker on their own."""
from layers_common import *
im = load('hall.jpg'); H, W = im.shape; vx, vy = 1171., 801.
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
DL, DB = .000281, .00168
def seen(D, q): f = 1 / np.maximum(1 + D * np.maximum(q, 1), .05); return cv2.remap(im, (vx + (xx - vx) * f).astype(np.float32), (vy + (yy - vy) * f).astype(np.float32), cv2.INTER_LINEAR)
wall = yy < vy + (vx - xx) * 45 / 271
back = np.where(wall, seen(-5 * DL, vx - xx), seen(-3 * DB, yy - vy))
clean = im.copy(); out = {}
for n, (x0, y0, x1, y1) in dict(a=(978, 790, 1030, 912)).items():
    sl = np.s_[y0:y1, x0:x1]; m = np.zeros((y1 - y0, x1 - x0), np.float32)
    dark = cv2.GaussianBlur(im[sl], (0, 0), .8) < .165
    nn, lb, st, _ = cv2.connectedComponentsWithStats(dark.astype(np.uint8)); mid = (x1 - x0) / 2
    k = max(range(1, nn), key=lambda i: st[i][4] * (abs(st[i][0] + st[i][2] / 2 - mid) < mid * .7)); al = cv2.GaussianBlur((lb == k).astype(np.float32), (0, 0), .7)
    w = cv2.GaussianBlur(cv2.dilate((lb == k).astype(np.float32), np.ones((9, 9))), (0, 0), 1.2)
    clean[sl] = clean[sl] * (1 - w) + back[sl] * w; out[n] = al
    if n == 'a': save('hall-person.webp', im[sl], al, None, 84); print('person', x0, y0, x1 - x0, y1 - y0)
save('hall-empty.webp', clean, None, 1800, 76)
cv2.imwrite(os.environ.get('V', '/tmp') + '/hall_c.png', (np.clip(np.hstack([im[640:960, 880:1280], clean[640:960, 880:1280]]), 0, 1) * 255).astype(np.uint8))
