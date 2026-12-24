"""Render crowd impostors from MIT-licensed Rocketbox avatars in mocap poses into one atlas (columns = people, rows = pose frames)."""
import numpy as np, sys, glob
from PIL import Image
CACHE, ROOT, OUT = '/tmp/avatar_cache', '/home/user/microsoft/microsoft-rocketbox/Assets/Avatars', sys.argv[1]
CW, CH, SS = 192, 384, 3
def tex(name, kind):
    g = glob.glob(f'{ROOT}/*/{name}/Textures/*{kind}_color*.tga'); return np.asarray(Image.open(g[0]).convert('RGBA').resize((1024, 1024)), np.float32) / 255 if g else None
def qmat(q):
    x, y, z, w = q.T; return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(-1, 3, 3)
PAR = {}
def parents(names):
    P = {'Pelvis': None, 'Spine': 'Pelvis', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
    for s in 'LR':
        P[f'{s} Clavicle'] = 'Neck'; P[f'{s} UpperArm'] = f'{s} Clavicle'; P[f'{s} Forearm'] = f'{s} UpperArm'; P[f'{s} Hand'] = f'{s} Forearm'; P[f'{s} Thigh'] = 'Pelvis'; P[f'{s} Calf'] = f'{s} Thigh'; P[f'{s} Foot'] = f'{s} Calf'; P[f'{s} Toe0'] = f'{s} Foot'
        for i in range(5):
            for j, pj in (('', None), ('1', ''), ('2', '1')): P[f'{s} Finger{i}{j}'] = f'{s} Hand' if pj is None else f'{s} Finger{i}{pj}'
    return P
def sprite(name, clip, t, yaw):
    d = np.load(f'{CACHE}/{name}.npz'); a = np.load(f'{CACHE}/anim_{clip}.npz'); n = [str(b) for b in d['bones']]; ix = {k: i for i, k in enumerate(n)}; P = parents(n); R = qmat(a['q'][int(t * (len(a['q']) - 1))]); bp = d['bpos']; wp = np.zeros_like(bp)
    for k in n: p = P[k]; i = ix[k]; wp[i] = bp[i] if p is None else wp[ix[p]] + R[ix[p]] @ (bp[i] - bp[ix[p]])
    W = d['W']; v = np.einsum('nb,bij,nj->ni', W, R, d['v']) + W @ (wp - np.einsum('bij,bj->bi', R, bp))
    c, s = np.cos(yaw), np.sin(yaw); v = v @ np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); v[:, 1] -= v[:, 1].min()
    f = d['f']; fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); vn = np.zeros_like(v)
    for k in range(3): np.add.at(vn, f[:, k], fn)
    vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-9
    H, Wd = CH * SS, CW * SS; sc = H / 2.32; px = np.stack([v[:, 0] * sc + Wd / 2, H - 2 - v[:, 1] * sc], -1); tri = px[f]; area = np.abs((tri[:, 1, 0] - tri[:, 0, 0]) * (tri[:, 2, 1] - tri[:, 0, 1]) - (tri[:, 1, 1] - tri[:, 0, 1]) * (tri[:, 2, 0] - tri[:, 0, 0])) / 2; cnt = np.maximum(1, (area * 3).astype(int)); idx = np.repeat(np.arange(len(f)), cnt)
    g = np.random.default_rng(1); r = np.sqrt(g.random(len(idx))); u = g.random(len(idx)); b = np.stack([1 - r, r * (1 - u), r * u], -1); q = np.einsum('ij,ijk->ik', b, tri[idx]).astype(int); z = (b * v[f[idx]][:, :, 2]).sum(1); uv = np.einsum('ij,ijk->ik', b, d['uv'][idx]); nn = np.einsum('ij,ijk->ik', b, vn[f[idx]])
    kind = d['kind'][idx]; col = np.zeros((len(idx), 4), np.float32); ui = np.stack([(uv[:, 0] % 1) * 1023, ((1 - uv[:, 1]) % 1) * 1023], -1).astype(int)
    for k, nm in ((0, 'body'), (1, 'head'), (2, 'opacity')):
        T = tex(name, nm); m = kind == k
        if T is not None and m.any(): col[m] = T[ui[m, 1], ui[m, 0]]
        elif m.any(): col[m] = (.1, .08, .06, 1)
    keep = (col[:, 3] > .4) & (nn[:, 2] > -.35) & (q[:, 0] >= 0) & (q[:, 0] < Wd) & (q[:, 1] >= 0) & (q[:, 1] < H); q, z, col, nn = q[keep], z[keep], col[keep], nn[keep]
    lin = col[:, :3] ** 2.2; l = np.clip(nn @ np.array([.45, .62, .64]), 0, 1) * .75 + .28 + .12 * nn[:, 1]; rim = np.clip(1 - np.abs(nn[:, 2]), 0, 1) ** 3 * np.clip(nn[:, 1] * .5 + .5, 0, 1); shade = lin * l[:, None] + rim[:, None] * .22; o = np.argsort(z, kind='stable'); img = np.zeros((H, Wd, 4), np.float32); img[q[o, 1], q[o, 0], :3] = shade[o]; img[q[o, 1], q[o, 0], 3] = 1
    img[..., :3] *= img[..., 3:]; out = img.reshape(CH, SS, CW, SS, 4).mean((1, 3)); rgb = out[..., :3] / np.maximum(out[..., 3:], 1e-3); A = np.clip(out[..., 3:] * 1.25, 0, 1)
    # bleed colour outward so mipmaps do not fringe
    M = out[..., 3] > .05; from scipy.ndimage import distance_transform_edt as E; i = E(~M, return_distances=False, return_indices=True); rgb = rgb[i[0], i[1]]
    return np.concatenate([np.clip(rgb, 0, 1) ** (1 / 2.2), A], -1)
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    P = ['Business_Male_01', 'Female_Adult_01', 'Male_Adult_04', 'Business_Female_03', 'Male_Adult_08', 'Female_Adult_09', 'Male_Adult_12', 'Female_Adult_14', 'Male_Adult_17', 'Female_Party_01', 'Male_Adult_06', 'Female_Adult_07', 'Male_Adult_14', 'Business_Male_06', 'Female_Adult_11', 'Male_Adult_21']
    ch = {'m': ['m_cheer_01', 'm_cheer_03', 'm_cheer_04', 'm_cheer_05'], 'f': ['f_cheer_01', 'f_cheer_03', 'f_cheer_04', 'f_claphands_01']}; J = []
    for i, p in enumerate(P):
        s = 'f' if 'Female' in p else 'm'; c = ch[s][i // 2 % 4]; y = [-.25, .3, -.1, .15][i % 4]
        for t in (.35, .37): J.append((p, c, t, y))
        J.append((p, 'f_take_picture' if s == 'f' else 'm_take_picture', .5, y)); J.append((p, ('f_idle_neutral_03' if s == 'f' else 'm_idle_neutral_03'), .3, y))
    with ProcessPoolExecutor(4) as ex: S = list(ex.map(sprite, *zip(*J)))
    A = np.zeros((CH * 4, CW * 16, 4), np.float32)
    for k, im in enumerate(S): c, r = divmod(k, 4); A[r * CH:(r + 1) * CH, c * CW:(c + 1) * CW] = im
    Image.fromarray((A * 255).astype(np.uint8)).save(OUT, quality=82, method=5, alpha_quality=90); print(A.shape)
