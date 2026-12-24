/**
 * Rig-space posing.
 *
 * Every animation in the game is authored as targets for a full-body IK rig (pelvis, chest, head, hands,
 * feet) instead of per-bone angles. The same solver runs inside the 60 Hz simulation, where the solved
 * joints become hitboxes and hurtboxes, and inside the renderer, where they drive the skinned skeleton.
 * That is what guarantees a strike connects exactly when the visible limb reaches the opponent.
 *
 * Space: +x is toward the opponent, +y up, +z toward the camera. "Lead" is the limb nearer the opponent.
 * When a fighter faces left the renderer mirrors lead/rear, so the chest always opens to the camera.
 */
import { DEG, M3, V3, add, clamp, cross, dot, len, lerp, mad, mulMM, mulMV, norm, rotAxis, rotX, rotY, rotZ, sub } from '../core/math';

/** Authoring format. Every field is optional; missing channels inherit from the previous key or the stance. */
export interface PoseSpec {
  /** pelvis offset [forward, up, side] in metres from a relaxed standing hip */
  p?: V3;
  /** pelvis [yaw to camera, pitch forward, roll to camera] degrees */
  pr?: V3;
  /** chest twist relative to pelvis [yaw, pitch, roll] */
  c?: V3;
  /** head offset from looking at the opponent [yaw, pitch, roll] */
  h?: V3;
  /** 1 keeps the head level and locked on the opponent, 0 lets it follow the chest */
  hl?: number;
  L?: V3; Le?: number; Lr?: number; Lw?: number; Lf?: number;
  R?: V3; Re?: number; Rr?: number; Rw?: number; Rf?: number;
  /** ankle positions relative to root; y is height above the planted position */
  lf?: V3; lp?: number; ly?: number; lk?: number;
  rf?: V3; rp?: number; ry?: number; rk?: number;
  /** 1 = hands / feet targets are relative to the pelvis frame (tumbles, falls, lying down) */
  hs?: number; fs?: number;
  /** shoulder raise */
  Ls?: number; Rs?: number;
}

export const CH = {
  p: 0, pr: 3, c: 6, h: 9, hl: 12,
  L: 13, Le: 16, Lr: 17, Lw: 18, Lf: 19,
  R: 20, Re: 23, Rr: 24, Rw: 25, Rf: 26,
  lf: 27, lp: 30, ly: 31, lk: 32,
  rf: 33, rp: 36, ry: 37, rk: 38,
  hs: 39, fs: 40, Ls: 41, Rs: 42,
} as const;
export const N_CH = 43;
export type Pose = Float32Array;

export function writeSpec(out: Pose, s: PoseSpec): Pose {
  for (const k in s) {
    const i = (CH as Record<string, number>)[k];
    const v = (s as Record<string, number | V3 | undefined>)[k];
    if (i === undefined || v === undefined) continue;
    if (typeof v === 'number') out[i] = v;
    else { out[i] = v[0]; out[i + 1] = v[1]; out[i + 2] = v[2]; }
  }
  return out;
}

/** Fighter proportions, measured from the exported skeleton at build time. Metres. */
export interface Metrics {
  hipY: number; hipW: number; spine: number; shoulderW: number; neck: number; head: number;
  upperArm: number; foreArm: number; thigh: number; shin: number; ankle: number; bulk: number;
}
export const REF_METRICS: Metrics = {
  hipY: 0.95, hipW: 0.1, spine: 0.46, shoulderW: 0.2, neck: 0.1, head: 0.2,
  upperArm: 0.28, foreArm: 0.27, thigh: 0.43, shin: 0.43, ankle: 0.09, bulk: 1,
};

export interface Joints {
  pelvis: V3; pelvisR: M3; chest: V3; chestR: M3; neck: V3; head: V3; headR: M3;
  shL: V3; elL: V3; haL: V3; shR: V3; elR: V3; haR: V3;
  hiL: V3; knL: V3; anL: V3; hiR: V3; knR: V3; anR: V3;
}

/** Frame whose x axis is forward: yaw turns toward the camera, pitch leans forward, roll tips toward the camera. */
export const frame = (yaw: number, pitch: number, roll: number): M3 =>
  mulMM(rotY(-yaw * DEG), mulMM(rotZ(-pitch * DEG), rotX(roll * DEG)));

export function limb(a: V3, target: V3, l1: number, l2: number, pole: V3): [V3, V3] {
  let d = sub(target, a);
  let dist = len(d);
  const max = (l1 + l2) * 0.999, min = Math.abs(l1 - l2) + 0.06;
  const dir = dist > 1e-5 ? ([d[0] / dist, d[1] / dist, d[2] / dist] as V3) : ([1, 0, 0] as V3);
  dist = clamp(dist, min, max);
  const end = mad(a, dir, dist);
  const ca = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const px = mad(pole, dir, -dot(pole, dir));
  const pn = len(px) > 1e-4 ? norm(px) : norm(cross(dir, [0, 0, 1]));
  const mid = add(a, add(mulS(dir, l1 * ca), mulS(pn, l1 * Math.sqrt(1 - ca * ca))));
  return [mid, end];
}
const mulS = (v: V3, s: number): V3 => [v[0] * s, v[1] * s, v[2] * s];

/** Solve a pose into joint positions in root space (+x forward). */
export function solve(q: Pose, m: Metrics): Joints {
  const k = m.hipY / 0.95; // scale authored metres to this body
  const ak = (m.upperArm + m.foreArm) / 0.55;
  const pr = frame(q[3], q[4], q[5]);
  const pelvis: V3 = [q[0] * k, m.hipY + q[1] * k, q[2] * k];
  const cr = mulMM(pr, frame(q[6], q[7], q[8]));
  // The spine bends half with the pelvis, half with the chest.
  const mid = mad(pelvis, pr[1], m.spine * 0.45);
  const chest = mad(mid, cr[1], m.spine * 0.55);
  const neck = mad(chest, cr[1], m.neck * 0.35);
  const hl = q[12];
  const free = frame(q[9] + 14, q[10], q[11]);
  const follow = mulMM(cr, frame(q[9] - q[3] * 0.4, q[10], q[11]));
  const headR: M3 = hl >= 1 ? free : hl <= 0 ? follow : blendFrame(follow, free, hl);
  const head = add(neck, add(mulS(cr[1], m.neck * 0.65), mulS(headR[1], m.head * 0.5)));

  const shOff = m.shoulderW;
  const shL = add(chest, mulMV(cr, [0.01 + q[41] * 0.04, -0.02 + q[41] * 0.05, -shOff]));
  const shR = add(chest, mulMV(cr, [0.01 + q[42] * 0.04, -0.02 + q[42] * 0.05, shOff]));
  const chest0 = 1.42 * k;
  const tgt = (i: number): V3 => {
    const world: V3 = [q[i] * ak, chest0 + (q[i + 1] - 1.42) * ak, q[i + 2] * ak];
    const local = add(chest, mulMV(cr, [q[i] * ak, q[i + 1] * ak, q[i + 2] * ak]));
    const w = q[39];
    return [lerp(world[0], local[0], w), lerp(world[1], local[1], w), lerp(world[2], local[2], w)];
  };
  // Elbow swivel: 0 points down and slightly back, 90 points out to the side, 180 up.
  const elbow = (sh: V3, t: V3, sw: number, side: number): V3 => {
    const down = mulMV(cr, [-0.45, -1, 0.25 * side]);
    const dir = norm(sub(t, sh));
    return rotAxis(norm(mad(down, dir, -dot(down, dir))), dir, -sw * DEG * side);
  };
  const tL = tgt(CH.L), tR = tgt(CH.R);
  const [elL, haL] = limb(shL, tL, m.upperArm, m.foreArm, elbow(shL, tL, q[16], -1));
  const [elR, haR] = limb(shR, tR, m.upperArm, m.foreArm, elbow(shR, tR, q[23], 1));

  const hiL = add(pelvis, mulMV(pr, [0, -0.02, -m.hipW]));
  const hiR = add(pelvis, mulMV(pr, [0, -0.02, m.hipW]));
  const ft = (i: number): V3 => {
    const world: V3 = [q[i] * k, m.ankle + q[i + 1] * k, q[i + 2] * k];
    const local = add(pelvis, mulMV(pr, [q[i] * k, q[i + 1] * k, q[i + 2] * k]));
    const w = q[40];
    return [lerp(world[0], local[0], w), Math.max(m.ankle * 0.8, lerp(world[1], local[1], w)), lerp(world[2], local[2], w)];
  };
  const knee = (hip: V3, t: V3, yaw: number, sw: number): V3 => {
    const y = (yaw + sw) * DEG;
    const w = q[40];
    const f: V3 = [Math.cos(y), 0.25, Math.sin(y)];
    const l = mulMV(pr, [Math.cos(sw * DEG), 0, Math.sin(sw * DEG)]);
    return norm([lerp(f[0], l[0], w), lerp(f[1], l[1], w), lerp(f[2], l[2], w)]);
  };
  const fL = ft(CH.lf), fR = ft(CH.rf);
  const [knL, anL] = limb(hiL, fL, m.thigh, m.shin, knee(hiL, fL, q[31], q[32]));
  const [knR, anR] = limb(hiR, fR, m.thigh, m.shin, knee(hiR, fR, q[37], q[38]));
  return { pelvis, pelvisR: pr, chest, chestR: cr, neck, head, headR, shL, elL, haL, shR, elR, haR, hiL, knL, anL, hiR, knR, anR };
}

function blendFrame(a: M3, b: M3, t: number): M3 {
  const x = norm([lerp(a[0][0], b[0][0], t), lerp(a[0][1], b[0][1], t), lerp(a[0][2], b[0][2], t)]);
  let y: V3 = [lerp(a[1][0], b[1][0], t), lerp(a[1][1], b[1][1], t), lerp(a[1][2], b[1][2], t)];
  y = norm(mad(y, x, -dot(x, y)));
  return [x, y, cross(x, y)];
}
