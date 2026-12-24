import { describe, expect, it } from 'vitest';
import { REF_METRICS } from '../src/anim/rigpose';
import { FIGHTERS, BY_ID } from '../src/data/fighters';
import { World } from '../src/combat/world';
import { BTN } from '../src/combat/types';
import { CLIPS as MOVES, compile, sample } from '../src/anim/clips';
import { SIGNATURE } from '../src/anim/signature';
import { N_CH, solve } from '../src/anim/rigpose';
const CLIPS = { ...MOVES, ...SIGNATURE };
import { NORMALS } from '../src/data/normals';

const mk = (a = 'don', b = 'volo', o = {}) => { const w = new World([BY_ID[a], BY_ID[b]], [REF_METRICS, REF_METRICS], { skipIntro: true, ...o }); for (let i = 0; i < 90; i++) w.step(0, 0); return w; };
const place = (w: World, d: number) => { w.f[0].x = -d / 2; w.f[1].x = d / 2; w.f.forEach((f) => { f.snapFeet(); f.animate(); }); };
const run = (w: World, n: number, a = 0, b = 0) => { for (let i = 0; i < n; i++) w.step(a, b); };

describe('data', () => {
  it('every referenced clip exists', () => { for (const f of FIGHTERS) { for (const m of [...f.specials, f.ult.start, ...f.specials.flatMap((s) => (s.follow ? [s.follow] : []))]) expect(CLIPS[m.clip], `${f.id} ${m.name} ${m.clip}`).toBeTruthy(); for (const b of f.ult.beats) { expect(CLIPS[b.a!], b.a).toBeTruthy(); expect(CLIPS[b.v!], b.v).toBeTruthy(); } for (const k of ['lp', 'hp', 'lk', 'hk'] as const) expect(NORMALS[f.normals[k]], f.normals[k]).toBeTruthy(); expect(CLIPS[f.win] && CLIPS[f.intro] && CLIPS[f.lose]).toBeTruthy(); } });
  it('26 fighters with 3+ distinct specials and unique names', () => { expect(FIGHTERS.length).toBe(26); const n = FIGHTERS.flatMap((f) => { expect(f.specials.length).toBeGreaterThanOrEqual(3); return f.specials.map((s) => s.name); }); expect(new Set(n).size).toBe(n.length); });
});
describe('signatures', () => {
  it('every fighter has a victory of their own', () => { expect(new Set(FIGHTERS.map((f) => JSON.stringify(CLIPS[f.win]))).size).toBe(FIGHTERS.length); });
  it('the failed painter never raises a hand outside an attack', () => { const f = BY_ID.adolf, p = new Float32Array(N_CH); for (const c of [f.win, f.intro, f.lose]) for (let t = 0; t <= 3; t += 0.05) { sample(p, compile(c, f.id, f.stance), t, 26); const j = solve(p, REF_METRICS); expect(Math.max(j.haL[1] - j.shL[1], j.haR[1] - j.shR[1]), `${c} ${t}`).toBeLessThan(0.05); } });
});
describe('strikes connect by reach, not by distance rule', () => {
  for (const [btn, key] of [[BTN.LP, 'LP'], [BTN.HP, 'HP'], [BTN.LK, 'LK'], [BTN.HK, 'HK']] as const) for (const f of FIGHTERS) it(`${f.id} ${key} hits close and whiffs far`, () => {
    const w = mk(f.id, 'volo'); place(w, 0.85); w.step(btn, 0); run(w, 40); expect(w.f[1].hp, 'close').toBeLessThan(1000);
    const v = mk(f.id, 'volo'); place(v, 3.2); v.step(btn, 0); run(v, 40); expect(v.f[1].hp, 'far').toBe(1000);
  });
  it('low and launcher and air', () => {
    for (const f of FIGHTERS) for (const b of [BTN.LP, BTN.HP, BTN.LK, BTN.HK]) { const w = mk(f.id, 'volo'); place(w, 0.85); run(w, 12, BTN.D); w.step(BTN.D | b, 0); run(w, 40, BTN.D); expect(w.f[1].hp, f.id + b).toBeLessThan(1000); }
  });
});
describe('defence', () => {
  it('blocking stops normals', () => { const w = mk(); place(w, 0.85); run(w, 5, 0, BTN.BL); w.step(BTN.LP, BTN.BL); run(w, 30, 0, BTN.BL); expect(w.f[1].hp).toBe(1000); expect(w.f[1].stats.blocks).toBe(1); });
  it('low sweep beats standing block, crouch block stops it', () => {
    const w = mk(); place(w, 0.85); run(w, 12, BTN.D, BTN.BL); w.step(BTN.D | BTN.HK, BTN.BL); run(w, 40, BTN.D, BTN.BL); expect(w.f[1].hp).toBeLessThan(1000);
    const v = mk(); place(v, 0.85); run(v, 12, BTN.D, BTN.BL | BTN.D); v.step(BTN.D | BTN.HK, BTN.BL | BTN.D); run(v, 40, BTN.D, BTN.BL | BTN.D); expect(v.f[1].hp).toBe(1000);
  });
  it('throw beats block and can be escaped', () => {
    const w = mk(); place(w, 0.8); w.step(BTN.LP | BTN.LK, BTN.BL); run(w, 60, 0, BTN.BL); expect(w.f[1].hp).toBeLessThan(1000);
    const v = mk(); place(v, 0.8); v.step(BTN.LP | BTN.LK, 0); run(v, 9); v.step(0, BTN.LP | BTN.LK); run(v, 40); expect(v.f[1].hp).toBe(1000);
  });
  it('counter stance punishes', () => { const w = mk(); place(w, 0.85); w.step(BTN.LP, BTN.BL | BTN.HP); w.step(0, BTN.BL); run(w, 50); expect(w.f[0].hp).toBeLessThan(1000); expect(w.f[1].hp).toBe(1000); });
});
describe('specials and ultimates', () => {
  for (const f of FIGHTERS) for (let i = 0; i < 3; i++) it(`${f.id} ${f.specials[i].name} can land`, () => {
    let ok = false; const s = f.specials[i], dir = [0, BTN.R, BTN.D][i];
    for (const d of [0.8, 1.1, 1.5, 2.0, 2.6, 3.6]) { const w = mk(f.id, 'volo', { meter: [0, 0] }); place(w, d); run(w, 1, dir); w.step(dir | BTN.SP, 0); expect(w.f[0].move?.name, f.id).toBe(s.name); for (let k = 0; k < 150; k++) w.step(0, s.parry && k === 1 ? BTN.LP : s.name === 'Launch Window' ? 0 : k > 60 && s.ev?.some((e) => e.k === 'proj' && e.p.trap) ? BTN.L : 0); if (w.f[1].hp < 1000) ok = true; }
    expect(ok).toBe(true);
  });
  for (const f of FIGHTERS) it(`${f.id} ultimate`, () => { const w = mk(f.id, 'volo', { meter: [300, 0] }); place(w, 1.1); w.step(BTN.UL, 0); run(w, 700); const lost = 1000 - w.f[1].hp; expect(lost).toBeGreaterThan(220); expect(lost).toBeLessThan(480); expect(w.cine).toBeNull(); expect(w.f[0].meter).toBeLessThan(150); });
  it('enhanced special spends a segment', () => { const w = mk('don', 'volo', { meter: [150, 0] }); place(w, 2); w.step(BTN.SP | BTN.HP, 0); expect(w.f[0].ex).toBe(true); expect(w.f[0].meter).toBeLessThan(60); });
});
