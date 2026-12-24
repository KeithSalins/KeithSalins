"""Extract Microsoft Rocketbox avatars (MIT) into cached npz files used by build_fighters.py.

Usage: python3 extract_avatars.py <rocketbox_root> <cache_dir> <avatar> [avatar...]
Output space: metres, +Y up, facing +Z, model-left = +X. Bones get identity rest rotations.
"""
import bpy, sys, os, glob
import numpy as np

KEEP = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']
for s in 'LR':
    KEEP += [f'{s} Clavicle', f'{s} UpperArm', f'{s} Forearm', f'{s} Hand']
    KEEP += [f'{s} Finger{i}{j}' for i in range(5) for j in ('', '1', '2')]
    KEEP += [f'{s} Thigh', f'{s} Calf', f'{s} Foot', f'{s} Toe0']
# Facial performance is baked down to a handful of expressions mixed from the ARKit/FACS shapes.
EXPR = {
    'blink': {'AU_45_Blink': 1},
    'angry': {'AU_04_BrowLowerer': 1, 'AK_50_NoseSneerLeft': .7, 'AK_51_NoseSneerRight': .7, 'AU_07_LidTightener': .5, 'AU_24_LipPressor': .5},
    'shout': {'AK_25_JawOpen': .75, 'AU_16_LowerLipDepressor': .5, 'AU_10_UpperLipRaiser': .6, 'AU_04_BrowLowerer': .8, 'AU_20_LipStretcher': .3},
    'pain': {'AU_44_Squint': .9, 'AU_20_LipStretcher': .9, 'AU_25_LipsPart': 1, 'AK_25_JawOpen': .3, 'AU_04_BrowLowerer': 1, 'AU_09_NoseWrinkler': .8, 'AK_46_MouthStretchLeft': .6},
    'smile': {'AU_12_LipCornerPuller': 1, 'AU_06_CheekRaiser': .7, 'AU_25_LipsPart': .5, 'AK_04_BrowOuterUpLeft': .5},
    'smirk': {'AU_12_L_LipCornerPuller': .9, 'AK_04_BrowOuterUpLeft': .9, 'AK_19_EyeSquintLeft': .4, 'AK_20_EyeSquintRight': .5, 'AU_14_Dimpler': .3},
}

def conv(a):
    a = np.asarray(a, dtype=np.float64)
    return np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1)

def extract(root, name):
    g = glob.glob(f'{root}/Assets/*/*/{name}/Export/*_facial.fbx') or glob.glob(f'{root}/Assets/*/{name}/Export/*.fbx')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=g[0])
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    ob = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    me = ob.data
    M = np.array(ob.matrix_world)
    n = len(me.vertices)
    co = np.empty(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    tow = lambda c: conv(c @ M[:3, :3].T + M[:3, 3])
    me.calc_loop_triangles()
    T = len(me.loop_triangles)
    tv = np.empty(T * 3, int); me.loop_triangles.foreach_get('vertices', tv)
    tl = np.empty(T * 3, int); me.loop_triangles.foreach_get('loops', tl)
    tm = np.empty(T, int); me.loop_triangles.foreach_get('material_index', tm)
    uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    allb = {b.name.replace('Bip01 ', ''): b for b in arm.data.bones}
    AM = np.array(arm.matrix_world)
    head = {k: conv(AM[:3, :3] @ np.array(b.head_local) + AM[:3, 3]) for k, b in allb.items()}
    idx = {k: i for i, k in enumerate(KEEP)}
    face = [k for k in allb if k not in idx]
    def target(k):
        if k in idx: return idx[k]
        p = allb[k].parent
        while p is not None:
            q = p.name.replace('Bip01 ', '')
            if q in idx: return idx[q]
            p = p.parent
        return 0
    W = np.zeros((n, len(KEEP))); E = np.zeros(n)
    gname = [g.name.replace('Bip01 ', '') for g in ob.vertex_groups]
    for v in me.vertices:
        for g in v.groups:
            k = gname[g.group]
            if k not in allb: continue
            W[v.index, target(k)] += g.weight
            if k == 'LEye': E[v.index] = max(E[v.index], g.weight)
            if k == 'REye': E[v.index] = min(E[v.index], -g.weight)
    W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
    mats = [m.name for m in me.materials]
    kind = np.array([1 if 'head' in m else 2 if 'opacity' in m else 3 if 'keffiyeh' in m else 0 for m in mats])[tm]
    morphs = {}
    if me.shape_keys:
        kb = me.shape_keys.key_blocks
        def delta(k):
            a = np.empty(n * 3); kb[k].data.foreach_get('co', a)
            return conv((a.reshape(-1, 3) - co) @ M[:3, :3].T)
        for e, mix in EXPR.items():
            morphs[e] = sum(delta(k) * w for k, w in mix.items() if k in kb)
    return dict(v=tow(co), f=tv.reshape(-1, 3), uv=uv[tl].reshape(-1, 3, 2), kind=kind, W=W, eye=E,
                bones=np.array(KEEP), bpos=np.array([head.get(k, np.zeros(3)) for k in KEEP]),
                fbones=np.array(face), fpos=np.array([head[k] for k in face]).reshape(-1, 3),
                **{f'm_{k}': d for k, d in morphs.items()})

if __name__ == '__main__':
    root, cache = sys.argv[1:3]
    os.makedirs(cache, exist_ok=True)
    for name in sys.argv[3:]:
        d = extract(root, name)
        np.savez_compressed(f'{cache}/{name}.npz', **d)
        print('OK', name, d['v'].shape, d['f'].shape, d['v'].min(0).round(2), d['v'].max(0).round(2), 'kinds', np.bincount(d['kind']))
