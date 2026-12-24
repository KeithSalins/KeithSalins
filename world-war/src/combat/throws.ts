import type { ThrowId } from './types';
/** Paired throw choreography. Victim keys: [phase 0..1, dx from attacker, dy, victim clip phase]. */
export interface ThrowDef { clip: string; dur: number; from: number; to: number; victim: string; keys: [number, number, number, number][]; release: number; dmg: number; vx: number; vy: number; side?: boolean; hits?: number[] }
export const THROWS: Record<ThrowId, ThrowDef> = {
  slam: { clip: 'hammer', dur: 46, from: 0.05, to: 2.3, victim: 'airhit', dmg: 120, vx: 1.6, vy: 2.6, release: 0.66,
    keys: [[0, 0.72, 0, 0], [0.12, 0.62, 0.04, 0], [0.42, 0.30, 0.86, 1.6], [0.52, 0.34, 0.92, 2], [0.66, 0.86, -0.55, 3]] },
  hip: { clip: 'toss', dur: 42, from: 0, to: 2.4, victim: 'airhit', dmg: 115, vx: 2.4, vy: 2.0, release: 0.62,
    keys: [[0, 0.70, 0, 0], [0.18, 0.42, 0.05, 0.4], [0.36, 0.08, 0.62, 1.6], [0.48, 0.30, 0.70, 2.4], [0.62, 0.92, -0.45, 3]] },
  shove: { clip: 'sidekick', dur: 36, from: 0, to: 2.6, victim: 'grabbed', dmg: 105, vx: 6.4, vy: 2.4, release: 0.38, keys: [[0, 0.74, 0, 0], [0.3, 0.86, 0, 2], [0.38, 0.98, 0.02, 3]] },
  suplex: { clip: 'flipkick', dur: 50, from: 0.1, to: 0.55, victim: 'airhit', dmg: 135, vx: 1.4, vy: 2.2, release: 0.62, side: true,
    keys: [[0, 0.62, 0, 0], [0.2, 0.44, 0.1, 0.4], [0.42, 0.05, 0.95, 1.4], [0.52, -0.45, 0.55, 2.6], [0.62, -0.82, -0.55, 3]] },
  swing: { clip: 'spin', dur: 58, from: 0.4, to: 2.5, victim: 'spinout', dmg: 130, vx: 5.6, vy: 3.4, release: 0.7,
    keys: [[0, 0.7, 0, 0], [0.2, 0.7, 0.35, 0.5], [0.32, -0.7, 0.45, 1], [0.44, 0.75, 0.5, 1.6], [0.56, -0.75, 0.5, 2.2], [0.7, 0.9, 0.45, 2.8]] },
};
