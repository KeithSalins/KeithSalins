import { N_CH, Pose, PoseSpec, writeSpec } from './rigpose';

/** Orthodox base stance: hips at three-quarters, knees bent, weight between the feet, hands guarding the jaw. */
export const BASE: PoseSpec = {
  p: [0, -0.085, 0], pr: [46, 6, 0], c: [2, 8, 0], h: [0, 0, 0], hl: 1,
  L: [0.47, 1.37, 0.06], Le: 26, Lr: 0, Lw: 0, Lf: 1, R: [0.27, 1.34, 0.25], Re: 42, Rr: 0, Rw: 0, Rf: 1,
  lf: [0.27, 0, -0.07], lp: 0, ly: 14, lk: 0, rf: [-0.30, 0, 0.10], rp: -12, ry: 62, rk: 0, hs: 0, fs: 0, Ls: 0, Rs: 0,
};
export const basePose = (): Pose => writeSpec(new Float32Array(N_CH), BASE);
export const poseOf = (...s: PoseSpec[]): Pose => s.reduce((p, x) => writeSpec(p, x), basePose());
