import { expect, it } from 'vitest';
import { REF_METRICS } from '../src/anim/rigpose';
import { FIGHTERS } from '../src/data/fighters';
import { World } from '../src/combat/world';
import { Cpu } from '../src/ai/cpu';

/** No joint may teleport between two ticks: catches pops, bad blends and foot sliding. */
it('motion is continuous and planted feet do not slide', () => {
  const top: Record<string, number> = {}; let slide = 0, planted = 0;
  for (let i = 0; i < 26; i += 2) {
    const w = new World([FIGHTERS[i], FIGHTERS[(i + 9) % 26]], [REF_METRICS, REF_METRICS], { skipIntro: true, seed: i }), A = new Cpu(w, 0, 'hard', i), B = new Cpu(w, 1, 'hard', i + 99);
    for (let n = 0; n < 60 * 60 && w.phase !== 'over'; n++) {
      const b = w.f.map((f) => ({ x: f.x, y: f.y, st: f.state, m: f.move?.id, fc: f.facing, ph: w.phase, p: f.w(f.joints.pelvis), h: f.w(f.joints.head), a: [f.w(f.joints.anL), f.w(f.joints.anR)], ah: [f.joints.anL[1], f.joints.anR[1]] }));
      w.step(A.tick(), B.tick()); const ev = w.drain(); if (ev.some((e) => e.k === 'fx' && e.id === 'vanish')) continue;
      w.f.forEach((f, k) => { const q = b[k]; if (q.ph !== w.phase) return; const p = f.w(f.joints.pelvis), h = f.w(f.joints.head); const d = Math.max(Math.hypot(p[0] - q.p[0], p[1] - q.p[1]), Math.hypot(h[0] - q.h[0], h[1] - q.h[1]) * 0.6), key = `${q.st}:${q.m ?? ''}>${f.state}:${f.move?.id ?? f.cineClip}`; if (d > 0.2 && d > (top[key] ?? 0)) { top[key] = +d.toFixed(2); info[key] = `${f.def.id} n${n} dx${(f.x - q.x).toFixed(2)} y${f.y.toFixed(2)}<${q.y.toFixed(2)} t${f.t} head${Math.hypot(h[0] - q.h[0], h[1] - q.h[1]).toFixed(2)} fc${q.fc === f.facing} foe:${w.f[1 - k].state}/${w.f[1 - k].move?.id}`; }
        if (q.fc === f.facing) [f.joints.anL, f.joints.anR].forEach((v, s) => { if (v[1] < f.metrics.ankle + 0.004 && q.ah[s] < f.metrics.ankle + 0.004 && f.y === 0 && f.state !== 'down') { planted++; if (Math.abs(f.w(v)[0] - q.a[s][0]) > 0.012) { slide++; const kk = 'slide ' + f.state + ':' + (f.move?.id ?? ''); slides[kk] = (slides[kk] ?? 0) + 1; } } }); });
    }
  }
  console.log(Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 25).map((x) => x.join(' ') + '  ' + info[x[0]]).join('\n')); console.log('slide ratio', (slide / planted).toFixed(4), Object.entries(slides).sort((a, b) => b[1] - a[1]).slice(0, 14).map((x) => x.join(' ')).join(' | '));
  expect(slide / planted).toBeLessThan(0.02); expect(Math.max(0, ...Object.values(top))).toBeLessThan(0.45);
});
const info: Record<string, string> = {};
const slides: Record<string, number> = {};
