"""A1, X1: take the people out of the arcade and the person off the last step, and keep them as sprites."""
from layers_common import *
im = load('arcade.jpg'); s = 2200 / 1500; clean = im.copy(); out = []
rng = np.random.default_rng(1)
for i, (a, b, c, d) in enumerate(((650, 672, 700, 758), (708, 672, 764, 756), (893, 674, 944, 727), (1062, 670, 1094, 717))):
    X0, Y0, X1, Y1 = [int(v * s) for v in (a, b, c, d)]
    reg = im[Y0:Y1, X0:X1]; t = np.linspace(0, 1, X1 - X0)[None]
    back = im[Y0:Y1, X0 - 8:X0 - 1].mean(1)[:, None] * (1 - t) + im[Y0:Y1, X1 + 1:X1 + 8].mean(1)[:, None] * t
    al = np.clip((1 - reg / back) * 1.35 - .3, 0, 1).astype(np.float32)
    n, lab, st, _ = cv2.connectedComponentsWithStats((al > .25).astype(np.uint8)); keep = np.isin(lab, [j for j in range(1, n) if st[j][4] > 12])
    al = cv2.GaussianBlur(al * cv2.dilate(keep.astype(np.uint8), np.ones((3, 3))), (0, 0), .6)
    h = cv2.GaussianBlur(cv2.dilate((al > .05).astype(np.float32), np.ones((7, 7))), (0, 0), 1)
    clean[Y0:Y1, X0:X1] = reg * (1 - h) + (back + rng.normal(0, .01, reg.shape)) * h
    save(f'arcade-p{i + 1}.webp', np.full(reg.shape, .04), al, None, 82); out.append([X0, Y0, X1 - X0, Y1 - Y0])
save('arcade-empty.webp', clean, None, 1900, 80); print(out)
im = load('lost.jpg'); X0, Y0, X1, Y1 = 550 + 215, 200 + 160, 550 + 275, 200 + 326
reg = im[Y0:Y1, X0:X1]; bg = im[Y0 - 40:Y0 - 5, X0:X1].mean(); print('lost sky', bg)
c2 = im.copy()
step = np.array([[Y > (322 + 200) - (268 - (X - 550)) * .115 for X in range(X0, X1)] for Y in range(Y0, Y1)])
c2[Y0:Y1, X0:X1] = np.where(step, np.maximum(reg, .8), bg + rng.normal(0, .006, reg.shape))
save('lost-empty.webp', c2, None, 1900, 80); print('lost', X0, Y0, X1 - X0, Y1 - Y0)
cv2.imwrite(os.environ.get('V', '/tmp') + '/fig_c.png', np.clip(np.hstack([clean[900:1200, 850:1700], cv2.resize(c2[300:600, 600:1000] * 2, (400, 300))]) * 255, 0, 255).astype(np.uint8))
