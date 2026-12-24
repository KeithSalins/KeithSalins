"""Convert Microsoft Rocketbox mocap clips (MIT) to world-space bone deltas relative to the avatar bind pose.

Usage: python3 mocap.py <rocketbox_root> <cache_dir> <clip> [clip...]
Writes <cache>/anim_<clip>.npz with q[frames, bones, 4] (xyzw) and p[frames, 3] at 30 fps.
"""
import bpy, sys, glob, os
import numpy as np
from extract_avatars import KEEP
C = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)
def rot(m): m = np.array(m)[:3, :3]; return m / np.linalg.norm(m, axis=0)
def quat(m):
    from mathutils import Matrix
    q = Matrix(m.tolist()).to_quaternion(); return [q.x, q.y, q.z, q.w]
def load(p):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=p); return next(o for o in bpy.data.objects if o.type == 'ARMATURE')
if __name__ == '__main__':
    root, cache = sys.argv[1:3]; rests = {}
    for s, n in (('m', 'Male_Adult_02'), ('f', 'Female_Adult_01')):
        a = load(glob.glob(f'{root}/Assets/*/*/{n}/Export/*_facial.fbx')[0]); M = rot(a.matrix_world); rests[s] = {b.name.replace('Bip01 ', ''): (M @ rot(b.matrix_local), np.array(a.matrix_world @ b.head_local)) for b in a.data.bones}
    for clip in sys.argv[3:]:
        a = load(f'{root}/Assets/Animations/all_animations_max_motextr_static/{clip}.max.fbx'); sc = bpy.context.scene
        act = a.animation_data.action; f0, f1 = map(int, act.frame_range); rest = rests[clip[0]]; Q, P = [], []; bs = {b.name.replace('Bip01 ', ''): b for b in a.pose.bones}; fps = sc.render.fps; step = fps / 30
        n = int((f1 - f0) / step)
        for i in range(n):
            t = f0 + i * step; sc.frame_set(int(t), subframe=t - int(t)); W = a.matrix_world; R = rot(W); q = []
            for k in KEEP: q.append(quat(C @ (R @ rot(bs[k].matrix)) @ rest[k][0].T @ C.T) if k in bs else [0, 0, 0, 1])
            Q.append(q); P.append(C @ (np.array(W @ bs['Pelvis'].head) - rest['Pelvis'][1]))
        np.savez_compressed(f'{cache}/anim_{clip}.npz', q=np.array(Q, np.float32), p=np.array(P, np.float32)); print(clip, fps, n, 'pelvis', np.round(P[0], 2), np.round(P[n // 2], 2))
