"""H5: the twisted passage without its walker."""
from layers_common import *
im = load('twist.jpg'); H, W = im.shape
x0, y0, x1, y1 = 536, 744, 590, 908; sl = np.s_[y0:y1, x0:x1]; r = im[sl]
dark = cv2.GaussianBlur(r, (0, 0), .7) < .2
body = poly(r.shape, [(20, 2), (34, 2), (38, 16), (34, 28), (46, 34), (51, 60), (50, 84), (42, 86), (43, 120), (47, 152), (46, 160), (30, 160), (28, 130), (24, 130), (24, 160), (10, 160), (10, 110), (11, 86), (3, 84), (2, 60), (6, 36), (20, 28), (16, 16)])
al = cv2.GaussianBlur((dark & (body > .5)).astype(np.float32), (0, 0), .7)
save('twist-person.webp', r, al, None, 84); print('person', x0, y0, x1 - x0, y1 - y0)
clean = im.copy(); w = cv2.GaussianBlur(cv2.dilate((al > .1).astype(np.float32), np.ones((7, 7))), (0, 0), 1)
t = np.linspace(0, 1, x1 - x0)[None]
row = np.arange(y0, y1); bright = np.interp(row, [744, 790, 812, 830, 908], [.8, .84, .9, .95, .6])
# the lit steps carry on behind the legs, falling very slightly to the right
side = cv2.remap(im, np.full((y1 - y0, x1 - x0), 536, np.float32) - (np.arange(x1 - x0, dtype=np.float32)[None] % 9), (row[:, None] - .035 * np.arange(x1 - x0)[None]).astype(np.float32), cv2.INTER_LINEAR)
fill = np.where(row[:, None] < 812, bright[:, None], side)
clean[sl] = clean[sl] * (1 - w) + cv2.GaussianBlur(fill.astype(np.float32), (0, 0), 1) * w
save('twist-empty.webp', clean, None, 1000, 80)
cv2.imwrite(os.environ.get('V', '/tmp') + '/tw_c.png', (np.clip(np.hstack([im[640:960, 400:760], clean[640:960, 400:760]]), 0, 1) * 255).astype(np.uint8))
