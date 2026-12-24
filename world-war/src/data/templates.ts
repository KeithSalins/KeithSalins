import type { Beat, Ev, HitDef, Move, ProjDef, ThrowId, Ultimate } from '../combat/types';
import { clipLimb } from './normals';

/** Special-move templates. Each returns plain data; the simulation has no per-character code. */
type X = Partial<Move> & { dmg?: number; hit?: Partial<HitDef> };
const enhance = (m: Move): Move => {
  if (m.ex) return m;
  m.ex = {
    s: Math.max(5, Math.round(m.s * 0.8)), inv: m.inv ?? [0, 5], aura: 1,
    hits: m.hits.map((h, i) => ({ ...h, dmg: Math.round(h.dmg * 1.32), r: (h.r ?? 0.1) * 1.2, ...(i === m.hits.length - 1 && !h.grab && (h.react === 'heavy' || !h.react) ? { react: 'knock' as const, vx: 4.6, vy: 3.8 } : {}) })),
    ev: m.ev?.map((e) => (e.k === 'proj' ? { ...e, f: Math.max(1, Math.round(e.f * 0.8)), p: { ...e.p, hits: (e.p.hits ?? 1) + 1, vx: (e.p.vx ?? 0) * 1.25, scale: (e.p.scale ?? 1) * 1.2, count: e.p.count ? e.p.count + 1 : undefined } } : e.k === 'vel' ? { ...e, vx: e.vx && e.vx * 1.15 } : e)),
    armor: m.armor ? [m.armor[0], m.armor[1], m.armor[2] + 1] : undefined,
  };
  for (const k in m.ex) if ((m.ex as any)[k] === undefined) delete (m.ex as any)[k];
  return m;
};
const id = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const base = (name: string, desc: string, clip: string, s: number, a: number, r: number, hits: HitDef[], ev: Ev[], x: X = {}): Move => {
  const { dmg, hit, ...rest } = x; void dmg; void hit; return enhance({ id: id(name), name, desc, clip, kind: 'special', s, a, r, hits, ev, ...rest });
};
const vel = (f: number, vx: number, vy?: number): Ev => ({ f, k: 'vel', vx, vy });
const fx = (f: number, i: string, x = 0.8, y = 1.2, s = 1): Ev => ({ f, k: 'fx', id: i, x, y, s });

/** Thrown or launched object. */
export const shot = (name: string, desc: string, clip: string, p: ProjDef, x: X = {}): Move => { const s = x.s ?? 15; return base(name, desc, clip, s, 4, 24, [], [{ f: s, k: 'proj', p }], x); };
/** Single committed strike that carries the body forward. */
export const strike = (name: string, desc: string, clip: string, x: X = {}): Move => { const s = x.s ?? 14; return base(name, desc, clip, s, 5, 23, [{ limb: clipLimb[clip] ?? 'haR', dmg: x.dmg ?? 98, hs: 24, bs: 17, push: 4.2, react: 'knock', vx: 4.2, vy: 3.4, w: 'special', r: 0.15, ...x.hit }], x.ev ?? [vel(Math.round(s * 0.55), 3.6)], x); };
/** Rapid multi-hit string with a launching or knocking ender. */
export const rush = (name: string, desc: string, x: X = {}): Move => {
  const s = x.s ?? 10, d = x.dmg ?? 24, L: HitDef['limb'][] = ['haR', 'haL', 'haR', 'haL', 'haR'];
  return base(name, desc, 'barrage', s, 25, 24, L.map((l, i) => ({ limb: l, at: i * 5, dur: 3, dmg: i === 4 ? d * 1.9 : d, hs: 20, bs: 13, push: i === 4 ? 3 : 0.7, react: i === 4 ? ('launch' as const) : ('light' as const), vx: 2.4, vy: 5.6, w: i === 4 ? ('special' as const) : ('light' as const), r: 0.13, jug: 0.5, ...(i === 4 ? x.hit : {}) })), x.ev ?? [vel(4, 3.4), vel(s + 5, 1.5), vel(s + 10, 1.5), vel(s + 15, 1.5), vel(s + 20, 2.2)], x);
};
/** Invulnerable rising attack. Beats jumps, loses badly to a block. */
export const riser = (name: string, desc: string, clip: 'uppercut' | 'flipkick', x: X = {}): Move => { const s = x.s ?? 6; return base(name, desc, clip, s, clip === 'flipkick' ? 14 : 9, 32, [{ limb: clipLimb[clip] ?? 'haR', dur: 9, dmg: x.dmg ?? 104, hs: 24, bs: 18, push: 2, react: 'launch', vx: 2.0, vy: 7.0, w: 'special', r: 0.17, ...x.hit }], x.ev ?? [vel(3, 2.4), vel(s, 1.4)], { inv: [0, s + 4], ...x }); };
/** Reads an attack and answers it. */
export const counter = (name: string, desc: string, follow: Move, x: X = {}): Move => base(name, desc, 'counterpose', 3, 22, 24, [], x.ev ?? [], { parry: [3, 25], projInv: [3, 25], follow: { ...follow, kind: 'special', s: Math.min(follow.s, 7), inv: [0, 14] }, ...x });
/** Takes a hit and swings through it. */
export const armored = (name: string, desc: string, clip: string, x: X = {}): Move => { const s = x.s ?? 20; return strike(name, desc, clip, { s, dmg: 122, armor: [4, s + 5, 1], ...x }); };
/** Unblockable, short range, throw-techable only by not being there. */
export const grab = (name: string, desc: string, th: ThrowId, x: X = {}): Move => { const s = x.s ?? 9; return base(name, desc, 'grab', s, 5, 34, [{ limb: 'hands', dmg: x.dmg ?? 175, grab: th, r: 0.2 }], x.ev ?? [vel(2, 3.4)], x); };
/** Plants something on the floor. */
export const trap = (name: string, desc: string, clip: string, p: ProjDef, x: X = {}): Move => { const s = x.s ?? 14; return base(name, desc, clip, s, 4, 20, [], [{ f: s, k: 'proj', p: { trap: true, arm: 22, life: 420, x: 1.5, y: 0.3, r: 0.32, ground: true, ...p } }], x); };
/** Ground shockwave that must be blocked low or jumped. */
export const wave = (name: string, desc: string, clip: string, p: Partial<ProjDef> & { kind: string }, x: X = {}): Move => { const s = x.s ?? 17; return base(name, desc, clip, s, 5, 25, clip === 'slam' ? [{ limb: 'haR', dmg: 60, react: 'trip', vx: 1.5, vy: 3, w: 'special', r: 0.18 }] : [], [{ f: s, k: 'proj', p: { ground: true, y: 0.32, r: 0.24, vx: 5.4, dmg: 78, react: 'trip', lvx: 1.6, lvy: 4.2, level: 'low', life: 60, ...p } }, ...(x.ev ?? [])], x); };
/** Called-in strike that lands where the opponent is standing. */
export const strikeZone = (name: string, desc: string, clip: string, p: Partial<ProjDef> & { kind: string }, x: X = {}): Move => { const s = x.s ?? 18; return base(name, desc, clip, s, 4, 22, [], [{ f: s, k: 'proj', p: { target: true, delay: 26, y: 5.4, vy: -13, r: 0.3, dmg: 88, react: 'knock', lvx: 1.6, lvy: 5, life: 90, ...p } }], x); };
/** Burst around the caster. */
export const burst = (name: string, desc: string, clip: string, fxId: string, x: X = {}): Move => { const s = x.s ?? 11; return base(name, desc, clip, s, 6, 26, [{ limb: 'body', r: 0.72, dmg: x.dmg ?? 82, hs: 24, bs: 18, push: 6, react: 'knock', vx: 5.4, vy: 2.8, w: 'special', ...x.hit }], [fx(s, fxId, 0.3, 1.2, 1.3), ...(x.ev ?? [])], { projInv: [3, s + 6], ...x }); };
/** Self buff with a small shove so it is not free. */
export const rally = (name: string, desc: string, buff: 'power' | 'speed' | 'armor' | 'regen' | 'meter', fxId: string, x: X = {}): Move => base(name, desc, 'roar', 16, 5, 18, [{ limb: 'body', r: 0.55, dmg: 30, push: 5, react: 'heavy', hs: 18, bs: 12, w: 'special' }], [{ f: 16, k: 'buff', id: buff, t: 480 }, fx(16, fxId, 0, 1.2, 1.4), ...(x.ev ?? [])], x);
/** Diving attack from a leap. */
export const diver = (name: string, desc: string, x: X = {}): Move => base(name, desc, 'dive', 9, 30, 14, [{ limb: 'hands', dur: 60, dmg: x.dmg ?? 96, hs: 24, bs: 17, push: 3.4, react: 'knock', vx: 3.4, vy: 3.2, level: 'over', w: 'special', r: 0.2, ...x.hit }], x.ev ?? [vel(1, 1.8, 5.2), vel(12, 6.8, -5.4)], { untilLand: true, land: 14, air: false, ...x });
/** Spectral riders sweep the lane. */
export const cavalry = (name: string, desc: string, clip: string, p: Partial<ProjDef> = {}, x: X = {}): Move => { const s = x.s ?? 22; return base(name, desc, clip, s, 5, 26, [], [{ f: s - 6, k: 'proj', p: { kind: 'cavalry', x: -2.6, y: 1.0, h: 1.3, vx: 8.6, r: 0.5, ground: true, life: 66, dmg: 104, react: 'knock', lvx: 4.6, lvy: 5, hits: 1, ...p } }], x); };
/** Vanish and reappear. */
export const blink = (name: string, desc: string, x: X = {}): Move => base(name, desc, 'spin', 8, 9, 18, [{ limb: 'hands', dmg: x.dmg ?? 72, r: 0.16, hs: 24, bs: 15, push: 3, react: 'spin', vx: 2.8, vy: 3.8, w: 'special', ...x.hit }], x.ev ?? [{ f: 5, k: 'tele', dx: 2, behind: true }], { inv: [2, 8], ...x });

/**
 * Cinematic ultimate from a short script. Tokens: clip, clip! (heavy), clip!! (finisher), ~clip (pose, no damage),
 * with optional @effect and #prop. Total damage is normalised so every ultimate is worth the same three segments.
 */
export function ult(name: string, desc: string, line: string, col: number, script: string, o: { start?: string; prop?: string; dmg?: number; lines?: Record<number, string>; hit?: Partial<HitDef> } = {}): Ultimate {
  const cams = ['low', 'close', 'side', 'orbit', 'face', 'high']; let ci = col % 5, up = 0; const beats: Beat[] = [];
  const toks = script.trim().split(/\s+/), wt = (t: string) => (t.startsWith('~') ? 0 : t.includes('!!') ? 5 : t.includes('!') ? 2 : 1), sum = toks.reduce((s, t) => s + wt(t), 0), total = o.dmg ?? 330;
  toks.forEach((t, i) => {
    const m = /^(~?)(\w+)(!{0,2})(?:@(\w+))?(?:#(\w+))?$/.exec(t)!; const [, pose, clip, bang, f, prop] = m, w = wt(t), dmg = Math.round((w / sum) * total), line = o.lines?.[i];
    if (pose) { beats.push({ d: 52, a: clip, ap: [0, 2], v: up ? 'floor' : 'dizzy', vp: up ? [2, 3] : [0, 2], cam: 'face', fx: f, prop: prop ?? o.prop, line, dx: 1.25, adx: -0.6 }); up = 0; return; }
    if (bang === '!!') { beats.push({ d: 26, a: clip, ap: [0, 0.72], v: up ? 'airhit' : 'dizzy', vp: up ? [1.2, 2] : [0, 1], cam: 'hero', prop: prop ?? o.prop, line, dx: 1.0, vy: up ? 0.75 : 0, adx: -0.55 }); beats.push({ d: 58, a: clip, ap: [0.72, 2.35], v: 'airhit', vp: [0.4, 2.8], cam: 'impact', fx: f ?? 'quake', dmg, hit: 'huge', at: 9, dx: 1.35, vy: 0.55, adx: -0.35, prop: prop ?? o.prop, turn: true }); return; }
    const launch = clip === 'uppercut' || clip === 'flipkick'; const heavy = bang === '!';
    beats.push({ d: heavy ? 26 : 13, a: clip, ap: [heavy ? 0.35 : 0.6, heavy ? 2.3 : 1.9], v: up || launch ? 'airhit' : heavy ? 'hitHeavy' : i % 2 ? 'hitHigh' : 'hitBody', vp: up || launch ? [0.2, 1.6] : [0, 1.7], cam: heavy || i === 0 ? cams[(ci = (ci + 1) % cams.length)] : cams[ci], fx: f, dmg, hit: heavy ? 'heavy' : 'light', at: heavy ? 9 : 5, dx: clip.includes('kick') || clip === 'roundhouse' ? 1.05 : 0.92, vy: launch ? 0.95 : up ? 0.8 : 0, prop: prop ?? o.prop, line });
    up = launch ? 1 : up;
  });
  const sc = o.start ?? 'lunge';
  return { name, desc, line, col, beats, start: { id: 'ult-' + id(name), name, desc, clip: sc, kind: 'ultimate', s: 10, a: 7, r: 34, inv: [0, 13], armor: [0, 17, 2], aura: 1, prop: o.prop, hits: [{ limb: clipLimb[sc] ?? 'haL', dmg: 40, r: 0.24, w: 'ultimate', ...o.hit }], ev: [{ f: 5, k: 'vel', vx: 7.5 }, { f: 9, k: 'vel', vx: 6 }] } };
}
