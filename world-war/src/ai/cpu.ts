import { Rng, clamp } from '../core/math';
import { Archetype, BTN, Move } from '../combat/types';
import type { Fighter } from '../combat/fighter';
import type { World } from '../combat/world';

export type Difficulty = 'easy' | 'normal' | 'hard' | 'legendary';
export const DIFFS: Difficulty[] = ['easy', 'normal', 'hard', 'legendary'];
/** react = frames of delay before the CPU may perceive anything. It never reads raw input, only what is visible on screen. */
const D: Record<Difficulty, { react: number; block: number; think: number; combo: number; punish: number; tech: number; special: number; aggression: number; power: number; anti: number }> = {
  easy: { react: 30, block: 0.18, think: 30, combo: 0.12, punish: 0.15, tech: 0.03, special: 0.12, aggression: 0.35, power: 0.75, anti: 0.1 },
  normal: { react: 21, block: 0.42, think: 20, combo: 0.42, punish: 0.4, tech: 0.15, special: 0.26, aggression: 0.52, power: 0.9, anti: 0.35 },
  hard: { react: 15, block: 0.66, think: 13, combo: 0.75, punish: 0.72, tech: 0.4, special: 0.36, aggression: 0.66, power: 1, anti: 0.62 },
  legendary: { react: 12, block: 0.82, think: 9, combo: 0.94, punish: 0.92, tech: 0.62, special: 0.44, aggression: 0.76, power: 1.08, anti: 0.82 },
};
/** What each archetype wants from a fight. */
const STYLE: Record<Archetype, { range: number; zone: number; grab: number; jump: number; rush: number; counter: number; patience: number; low: number }> = {
  'Martial Artist': { range: 0.95, zone: 0.25, grab: 0.10, jump: 0.14, rush: 0.7, counter: 0.12, patience: 0.35, low: 0.3 },
  Heavyweight: { range: 1.0, zone: 0.2, grab: 0.18, jump: 0.05, rush: 0.5, counter: 0.05, patience: 0.5, low: 0.15 },
  Grappler: { range: 0.75, zone: 0.12, grab: 0.42, jump: 0.10, rush: 0.75, counter: 0.12, patience: 0.35, low: 0.2 },
  Strategist: { range: 1.9, zone: 0.6, grab: 0.10, jump: 0.05, rush: 0.25, counter: 0.3, patience: 0.8, low: 0.25 },
  Duelist: { range: 1.15, zone: 0.3, grab: 0.08, jump: 0.12, rush: 0.65, counter: 0.22, patience: 0.5, low: 0.35 },
  Conqueror: { range: 1.0, zone: 0.3, grab: 0.16, jump: 0.14, rush: 0.9, counter: 0.03, patience: 0.15, low: 0.2 },
  Commander: { range: 2.6, zone: 0.8, grab: 0.10, jump: 0.05, rush: 0.2, counter: 0.08, patience: 0.7, low: 0.15 },
  Trickster: { range: 1.3, zone: 0.4, grab: 0.18, jump: 0.24, rush: 0.6, counter: 0.12, patience: 0.2, low: 0.4 },
};
interface Seen { x: number; y: number; vy: number; state: string; move: Move | null; t: number; vx: number; crouch: boolean; blocking: boolean; proj: { x: number; vx: number; low: boolean; ground: boolean; y: number; t: number }[] }

/** Behaviour-driven opponent. Perceives through a delay line, picks a plan, and plays it out as button presses. */
export class Cpu {
  private mem: Seen[] = []; private plan: number[] = []; private think = 20; private guard = 0; private guardLow = false; private rng: Rng; private want = 0; private wantT = 0; private last: Seen | null = null; private judged = -1; private saving = true; private round = 0;
  private habits = { low: 0, over: 0, jump: 0, grab: 0, blocked: 0, n: 1 }; private lastState = ''; mode: 'fight' | 'stand' | 'crouch' | 'jump' | 'block' = 'fight';
  constructor(private w: World, private i: number, readonly diff: Difficulty, seed = 11) { this.rng = new Rng(seed); }
  get cfg() { return D[this.diff]; }
  private see(): Seen {
    const f = this.w.f[1 - this.i]; return { x: f.x, y: f.y, vy: f.vy, vx: f.vx, state: f.state, move: f.move, t: f.t, crouch: f.state === 'crouch', blocking: f.state === 'block',
      proj: this.w.proj.filter((p) => p.owner !== this.i && p.wait < 14).map((p) => ({ x: p.x, vx: p.vx, low: p.d.level === 'low', ground: !!p.d.ground, y: p.y, t: p.t })) };
  }
  private seq(...s: [number, number][]) { this.plan = []; for (const [b, n] of s) for (let k = 0; k < n; k++) this.plan.push(b); }

  tick(): number {
    const me = this.w.f[this.i], B = BTN, R = this.rng, c = this.cfg, st = STYLE[me.def.style];
    this.mem.push(this.see()); if (this.mem.length > c.react + 1) this.mem.shift(); const s = this.mem[0]; if (this.w.phase !== 'fight') { this.plan = []; return 0; }
    if (this.round !== this.w.round) { this.round = this.w.round; this.saving = R.chance(0.7); } // most rounds it banks energy for the ultimate, some rounds it spends freely
    if (this.mode !== 'fight') return this.mode === 'crouch' ? B.D : this.mode === 'jump' ? (this.w.tick % 60 < 2 ? B.U : 0) : this.mode === 'block' ? B.BL | (s.move?.hits[0]?.level === 'low' || s.crouch ? B.D : 0) : 0;
    const dir = s.x > me.x ? 1 : -1, F = dir > 0 ? B.R : B.L, K = dir > 0 ? B.L : B.R, d = Math.abs(s.x - me.x);
    // learn habits from what it has seen
    if (s.state !== this.lastState || (s.state === 'attack' && s.t === 1)) { this.lastState = s.state; if (s.state === 'attack' && s.move) { this.habits.n++; const l = s.move.hits[0]?.level; if (l === 'low') this.habits.low++; if (l === 'over') this.habits.over++; if (s.move.kind === 'throw') this.habits.grab++; } if (s.state === 'jumpsquat') this.habits.jump++; if (s.state === 'block') this.habits.blocked++; }
    // throw escape: one decision per grab
    if (me.state === 'thrown' && this.w.thr && this.w.thr.tech > 0) { if (this.judged !== this.w.tick - this.w.thr.t) { this.judged = this.w.tick - this.w.thr.t; if (R.chance(c.tech)) this.seq([0, 3], [B.LP | B.LK, 2]); } return this.plan.shift() ?? 0; }
    // incoming threat -> decide once whether this one gets blocked
    const threat = s.state === 'attack' && s.move && s.t < s.move.s + s.move.a && d < 1.7 + Math.abs(s.vx) * 0.15 || s.proj.some((p) => Math.abs(p.x - me.x) < 1.6 && (p.vx * (me.x - p.x) > 0 || Math.abs(p.vx) < 0.5));
    if (threat && this.guard <= 0 && me.actionable) {
      const key = s.move ? this.w.tick - s.t : (s.proj[0]?.t ?? 0) - this.w.tick; if (Math.abs(key - this.judged) > 4) {
        this.judged = key; const lv = s.move?.hits[0]?.level ?? (s.proj.some((p) => p.low) ? 'low' : 'mid'), grabby = s.move?.hits[0]?.grab;
        if (grabby) { if (R.chance(c.block)) this.seq([B.U | K, 4]); }
        else if (s.proj.length && !s.move && R.chance(0.35 * c.block + st.jump)) this.seq([B.U | F, 4]);
        else if (s.move && d < 1.3 && R.chance(st.counter * 0.5 * c.block)) this.seq([B.BL, 1], [B.BL | B.HP, 2], [B.BL, 4]);
        else if (R.chance(c.block)) { this.guard = 16 + Math.floor(R.next() * 12); const right = R.chance(0.55 + c.block * 0.45); this.guardLow = right ? lv === 'low' : lv !== 'low' && R.chance(0.5); this.plan = []; if (s.y > 0.2) this.guardLow = false; }
        else if (R.chance(st.counter * (0.5 + c.block)) && d < 1.3) this.seq([B.BL | B.HP, 2], [B.BL, 4]);
      }
    }
    if (this.guard > 0) { this.guard--; if (me.state === 'block' && this.guard < 4) this.guard = 4; if (this.guard === 0 && R.chance(c.punish) && d < 1.25) this.punish(d, F); return B.BL | (this.guardLow ? B.D : 0); }
    if (this.plan.length) return this.plan.shift()!;
    // confirm into follow-ups while an attack is connecting
    if (me.state === 'attack' && me.contact && me.contactT === 4 && R.chance(c.combo)) {
      const air = this.w.f[1 - this.i].airborne; if (me.meter >= 300 && R.chance(0.8) && !air) { this.seq([B.UL, 2]); return this.plan.shift()!; }
      if (me.move?.kind === 'light') this.seq([R.pick([B.HP, B.HK, me.move.id.startsWith('c') ? B.D | B.HP : B.LP]), 2]); else if (me.move?.kind === 'heavy') { const sp = this.closeSpecial(me); if (me.move.id !== 'uppercut' && sp >= 0) this.useSpecial(sp, me, F, K, R.chance(0.35)); } return this.plan.shift() ?? 0;
    }
    if (!me.actionable) return me.state === 'down' && R.chance(0.02) ? B.D : 0;
    // punish visible recovery and whiffs
    if (s.state === 'attack' && s.move && s.t >= s.move.s + s.move.a - 2 && d < 1.7 && R.chance(c.punish * 0.35)) { this.punish(d, F); return this.plan.shift() ?? 0; }
    // anti-air
    if (s.y > 0.45 && s.vy < 1.5 && d < 1.5 && R.chance(c.anti * 0.22)) { const r = me.def.specials.findIndex((m) => m.clip === 'uppercut' || m.clip === 'flipkick'); if (r >= 0 && R.chance(0.5)) this.useSpecial(r, me, F, K, false); else this.seq([B.D, 2], [B.D | B.HP, 2]); return this.plan.shift()!; }
    if (s.state === 'dizzy' && d > 1) return F; if (s.state === 'dizzy') { this.punish(d, F); return this.plan.shift() ?? 0; }
    // movement between decisions
    if (--this.think > 0) return this.move(me, d, F, K, st.range);
    this.think = Math.round(c.think * R.range(0.6, 1.5)); this.decide(me, s, d, F, K); return this.plan.shift() ?? this.move(me, d, F, K, st.range);
  }
  private move(me: Fighter, d: number, F: number, K: number, range: number) {
    const r = this.rng; if (--this.wantT <= 0) { this.wantT = 12 + Math.floor(r.next() * 26); const hurt = me.hp < 300 ? 0.25 : 0, corner = Math.abs(me.x) > 5.2 ? -0.5 : 0; const tgt = range + hurt + corner; this.want = d > tgt + 0.25 ? 1 : d < tgt - 0.35 && r.chance(0.55) ? -1 : r.chance(0.35) ? (r.chance(0.5 + this.cfg.aggression * 0.3) ? 1 : -1) : 0; if (d > 2.2 && this.want > 0 && r.chance(0.35)) this.seq([F, 2], [0, 2], [F, 6]); }
    return this.want > 0 ? F : this.want < 0 ? K : 0;
  }
  private closeSpecial(me: Fighter) { const ids = me.def.specials.map((m, i) => ({ m, i })).filter(({ m }) => !m.parry && !m.hits[0]?.grab && (m.hits.length > 0 || m.s < 18)); return ids.length ? this.rng.pick(ids).i : -1; }
  private useSpecial(i: number, me: Fighter, F: number, K: number, ex: boolean) { ex &&= !this.saving || me.hp < 220; const dir = [0, F, BTN.D, K][i]; this.seq([dir, 1], [dir | (ex && me.meter >= 100 ? BTN.EX : BTN.SP), 2], [0, 2]); }
  private punish(d: number, F: number) {
    const me = this.w.f[this.i], B = BTN, R = this.rng; if (me.meter >= 300 && d < 1.8 && R.chance(this.cfg.combo * 0.7)) { this.seq([B.UL, 2]); return; }
    if (d > 1.15) { const i = me.def.specials.findIndex((m) => m.hits.length && (m.ev ?? []).some((e) => e.k === 'vel' && (e.vx ?? 0) > 4) && !m.parry); if (i >= 0 && d < 2) this.useSpecial(i, me, F, F === B.R ? B.L : B.R, me.meter > 200); else this.seq([F, 2], [0, 2], [F, 4], [0, 2], [B.HK, 2]); }
    else this.seq(R.chance(0.4) ? [B.D | B.HP, 2] : [R.pick([B.LP, B.LK, B.HP]), 2]);
  }
  private decide(me: Fighter, s: Seen, d: number, F: number, K: number) {
    const R = this.rng, B = BTN, c = this.cfg, st = STYLE[me.def.style], sp = me.def.specials; if (R.chance(st.patience * (1 - c.aggression) * 0.9)) return;
    const blocky = this.habits.blocked / (this.habits.n + 4) > 0.3 || s.blocking;
    if (d < 1.12) {
      const x = R.next(); if (me.meter >= 300 && !blocky && R.chance(0.2 + 0.4 * c.combo)) { this.seq([B.UL, 2]); return; }
      if (x < st.grab * (blocky ? 1.8 : 1) && s.y === 0) { const g = sp.findIndex((m) => m.hits[0]?.grab); if (g >= 0 && R.chance(0.45)) this.useSpecial(g, me, F, K, me.meter > 220 && R.chance(0.4)); else this.seq([R.chance(0.3) ? K : 0, 1], [B.LP | B.LK, 2]); return; }
      if (R.chance(st.counter * 0.35)) { const k = sp.findIndex((m) => m.parry); if (k >= 0) { this.useSpecial(k, me, F, K, false); return; } }
      if (R.chance(c.special * 0.5)) { const k = this.closeSpecial(me); if (k >= 0) { this.useSpecial(k, me, F, K, me.meter >= 200 && R.chance(0.4)); return; } }
      if (R.chance(st.low * (s.crouch ? 0.3 : 1))) { this.seq([B.D, 3], [B.D | R.pick([B.LK, B.HK, B.LP]), 2], [B.D, 3]); return; }
      const over = (s.crouch || blocky) && R.chance(0.35); if (over && ['hammer', 'axekick'].includes(me.def.normals.hp)) { this.seq([B.HP, 2]); return; }
      const opener = R.pick([B.LP, B.LP, B.LK, B.HP, B.HK]); this.seq([opener, 2], [0, 5]); if (opener < B.HP && R.chance(c.combo * 0.6)) this.plan.push(...Array(3).fill(0), R.pick([B.LK, B.LP]), 0); return;
    }
    if (d > 1.3 && R.chance(c.special * (0.4 + st.zone))) { const far = sp.map((m, i) => ({ m, i })).filter(({ m }) => (m.ev ?? []).some((e) => e.k === 'proj') || (d < 2.2 && m.hits.length && !m.parry && (m.ev ?? []).some((e) => e.k === 'vel' && (e.vx ?? 0) > 5))); if (far.length) { this.useSpecial(R.pick(far).i, me, F, K, me.meter >= 200 && R.chance(0.3)); return; } }
    if (d < 2.4 && R.chance(st.jump * (0.5 + c.aggression))) { this.seq([B.U | F, 4], [F, 17 + Math.floor(R.next() * 5)], [R.pick([B.HP, B.HK]), 2]); return; }
    if (d > 1.5 && R.chance(st.rush * c.aggression * 0.6)) { this.seq([F, 2], [0, 2], [F, 9]); if (d < 2.2) this.plan.push(0, R.pick([B.LP, B.LK, B.HK]), 0); return; }
    if (d < 1.6 && R.chance(0.22)) { this.seq([K, 2], [0, 2], [K, 8]); return; } if (d < 1.5 && R.chance(0.5 * c.aggression)) this.seq([clamp(1, 0, 1) ? B.HK : 0, 2]);
  }
}
export const cpuPower = (d: Difficulty) => D[d].power;
