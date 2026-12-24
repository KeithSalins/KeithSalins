import { REF_METRICS } from '../src/anim/rigpose';
import { FIGHTERS } from '../src/data/fighters';
import { World } from '../src/combat/world';
import { Cpu, Difficulty } from '../src/ai/cpu';

export const play = (a: number, b: number, da: Difficulty, db: Difficulty, seed: number) => {
  const w = new World([FIGHTERS[a], FIGHTERS[b]], [REF_METRICS, REF_METRICS], { skipIntro: true, seed }); const A = new Cpu(w, 0, da, seed * 3 + 1), B = new Cpu(w, 1, db, seed * 7 + 5); let n = 0, maxJump = 0; const st: Record<string, number> = {};
  while (w.phase !== 'over' && n < 60 * 60 * 12) { const j0 = w.f.map((f) => f.w(f.joints.pelvis)), f0 = w.f.map((f) => f.facing); w.step(A.tick(), B.tick()); for (const e of w.drain()) if (e.k === 'move' || e.k === 'swing' || e.k === 'cine' || e.k === 'tech' || e.k === 'dizzy' || e.k === 'parry') { const k = e.k === 'swing' ? e.clip : e.k; st[k] = (st[k] ?? 0) + 1; } w.f.forEach((f, i) => { const p = f.w(f.joints.pelvis), d = Math.hypot(p[0] - j0[i][0], p[1] - j0[i][1]); if (!f.pose.every(Number.isFinite)) throw new Error('NaN pose ' + f.state); if (w.phase !== 'ready' && f0[i] === f.facing && !['vanish'].includes(f.state) && f.move?.id !== 'shadow-cabinet' && f.move?.id !== 'mirage') maxJump = Math.max(maxJump, d); }); n++; }
  return { w, n, maxJump, st };
};
