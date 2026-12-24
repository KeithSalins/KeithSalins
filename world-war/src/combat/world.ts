import { Rng, V3, clamp, lerp, segSeg, smooth } from '../core/math';
import type { Metrics } from '../anim/rigpose';
import { BTN, Beat, FighterDef, HitDef, Move, ProjDef, SimEvent, Weight } from './types';
import { Capsule, DT, Fighter, HP_MAX, MAX_SEP, METER_MAX, STAGE } from './fighter';
import { THROWS, ThrowDef } from './throws';

export const HITSTOP: Record<Weight, number> = { light: 3, heavy: 6, special: 8, ultimate: 12 };
const SCALE = [1, 1, 0.88, 0.76, 0.65, 0.55, 0.46, 0.38, 0.32, 0.27, 0.24];
const JUGGLE_MAX = 6;
export type Phase = 'intro' | 'ready' | 'fight' | 'ko' | 'roundEnd' | 'over';
export interface Projectile { id: number; owner: number; d: ProjDef; x: number; y: number; vx: number; vy: number; dir: number; t: number; hits: number; cd: number; dead: boolean; armed: boolean; ex: boolean; col: number; fromX: number; wait: number }
export interface MatchOpts { rounds?: number; time?: number; training?: boolean; seed?: number; hp?: [number, number]; meter?: [number, number]; survival?: boolean; power?: [number, number]; skipIntro?: boolean }

/** Deterministic 60 Hz fight simulation. Rendering, audio and UI only ever read it and drain its event queue. */
export class World {
  f: [Fighter, Fighter]; proj: Projectile[] = []; events: SimEvent[] = []; tick = 0; rng: Rng;
  hitstop = 0; freeze = 0; freezeWho = -1; slow = 0; phase: Phase = 'intro'; pt = 0; round = 1; wins: [number, number] = [0, 0]; timer: number; sudden = false; winner = -1; lastHow = '';
  history: { winner: number; how: string; hp: number }[] = [];
  cine: { who: number; beats: Beat[]; i: number; t: number; cx: number; hit: boolean; scale: number; dir: number; dx: number; adx: number } | null = null;
  thr: { who: number; d: ThrowDef; t: number; dir: number; dmg: number; tech: number; move: string; dx0: number } | null = null;
  private pid = 1; readonly rounds: number; readonly time: number; flash = 0;

  constructor(readonly defs: [FighterDef, FighterDef], metrics: [Metrics, Metrics], readonly opts: MatchOpts = {}) {
    this.rng = new Rng(opts.seed ?? 7); this.rounds = opts.rounds ?? 2; this.time = opts.time ?? 90; this.timer = this.time * 60; const emit = (e: SimEvent) => { this.events.push(e); };
    this.f = [new Fighter(0, defs[0], metrics[0], emit), new Fighter(1, defs[1], metrics[1], emit)]; this.resetRound(true);
    if (opts.training || opts.skipIntro) { this.phase = opts.training ? 'fight' : 'ready'; for (const f of this.f) f.set('idle', 0, 0); }
  }
  emit(e: SimEvent) { this.events.push(e); }
  drain() { const e = this.events; this.events = []; return e; }

  resetRound(first = false) {
    this.proj = []; this.cine = null; this.thr = null; this.hitstop = this.freeze = this.slow = 0; this.timer = this.time * 60; this.sudden = false; this.pt = 0;
    this.f.forEach((f, i) => {
      f.x = i ? 1.25 : -1.25; f.y = 0; f.vx = f.vy = 0; f.facing = i ? -1 : 1; f.hp = this.opts.hp?.[i] ?? HP_MAX; f.recoverable = f.hp; f.stunMeter = 0; f.juggle = 0; f.comboN = f.comboDmg = 0; f.stale = []; f.buffs = {}; f.dizzyCount = 0; f.invul = 0; f.spin = 0; f.hard = false; f.projLock = 0;
      if (first) f.meter = this.opts.meter?.[i] ?? 0; f.pressT = {}; f.cineClip = ''; f.set(first && this.phase === 'intro' ? 'intro' : 'idle', 0, first ? 0 : 6); if (f.state === 'intro') f.cineClip = f.def.intro; f.snapFeet(); f.animate(); f.snapFeet();
    });
    this.phase = first ? 'intro' : 'ready';
  }
  get dist() { return Math.abs(this.f[0].x - this.f[1].x); }

  step(i0: number, i1: number) {
    this.tick++; const [a, b] = this.f; if (this.flash > 0) this.flash--;
    a.read(i0); b.read(i1);
    if (this.cine) { this.cineStep(); return; }
    if (this.freeze > 0) { this.freeze--; const w = this.f[this.freezeWho], m = w?.move; if (m && m.kind === 'ultimate') { w.t += w.t < m.s - 2 ? 1 : 0; w.animate(); return; } this.freeze = 0; }
    if (this.hitstop > 0) { this.hitstop--; return; }
    if (this.slow > 0) this.slow--;
    const can = this.phase === 'fight';
    a.update(b, can); b.update(a, can);
    if (this.thr) this.throwStep();
    a.physics(); b.physics(); this.separate();
    a.animate(); b.animate();
    this.evFrames(a); this.evFrames(b); this.stepProj();
    if (this.phase === 'fight' || this.phase === 'ko') { this.attacks(); }
    this.combo(a); this.combo(b);
    this.flow();
  }

  // ------------------------------------------------------------------ match flow
  private flow() {
    const [a, b] = this.f; this.pt++;
    const o = this.opts;
    switch (this.phase) {
      case 'intro': {
        const skip = this.pt > 20 && this.f.some((f) => f.pressed(BTN.LP, 0) || f.pressed(BTN.HP, 0) || f.pressed(BTN.LK, 0) || f.pressed(BTN.SP, 0));
        if (this.pt === 14) this.emit({ k: 'line', who: 0, text: a.def.quotes.intro }); if (this.pt === 110) this.emit({ k: 'line', who: 1, text: b.def.quotes.intro });
        if (this.pt > 205 || skip) { this.phase = 'ready'; this.pt = 0; a.set('idle', 0, 14); b.set('idle', 0, 14); } break;
      }
      case 'ready':
        if (this.pt === 1) { this.emit({ k: 'round', n: this.round }); const fin = this.wins[0] === this.rounds - 1 && this.wins[1] === this.rounds - 1; this.emit({ k: 'announce', text: fin && this.rounds > 1 ? 'FINAL ROUND' : `ROUND ${this.round}`, id: fin && this.rounds > 1 ? 'final' : `round${Math.min(3, this.round)}` }); }
        if (this.pt === 74) this.emit({ k: 'announce', text: 'FIGHT!', id: 'fight' });
        if (this.pt >= 84) { this.phase = 'fight'; this.pt = 0; } break;
      case 'fight': {
        if (o.training) { for (const f of this.f) { if (f.training.infMeter) f.meter = METER_MAX; if (f.training.infHp && !this.f[1 - f.idx].comboN && f.lastHitT > 50) f.hp = Math.min(HP_MAX, f.hp + 12); if (f.training.infHp && f.hp < 1) f.hp = 1; } return; }
        if (!this.sudden) { this.timer--; if (this.timer === 600) this.emit({ k: 'sfx', id: 'warn' }); }
        const ka = a.ko, kb = b.ko;
        if (ka || kb) {
          this.phase = 'ko'; this.pt = 0; this.slow = 70; this.winner = ka && kb ? -1 : ka ? 1 : 0; this.lastHow = ka && kb ? 'double' : this.f[1 - (this.winner === 0 ? 0 : 1)].hp <= 0 && this.f[Math.max(0, this.winner)].hp >= HP_MAX ? 'perfect' : 'ko';
          const l = this.f[this.winner === 0 ? 1 : 0]; this.emit({ k: 'ko', who: this.winner, x: l.x, y: 1.1 }); this.emit({ k: 'announce', text: ka && kb ? 'DOUBLE K.O.' : 'K.O.', id: 'ko' }); break;
        }
        if (this.timer <= 0 && !this.sudden && !this.thr) {
          if (Math.round(a.hp) === Math.round(b.hp)) { this.suddenDeath(); break; }
          this.winner = a.hp > b.hp ? 0 : 1; this.lastHow = 'time'; this.phase = 'ko'; this.pt = 0; this.emit({ k: 'announce', text: 'TIME UP', id: 'time' });
        } break;
      }
      case 'ko': {
        const settled = this.f.every((f) => f.grounded && (f.state === 'down' || f.state === 'idle' || f.state === 'crouch' || f.state === 'walk')); if (this.pt < 80 || (!settled && this.pt < 260)) break;
        if (this.winner < 0) { // double KO: both earn it, or sudden death if that would end the match level
          this.f.forEach((f) => { f.hp = 1; f.set('getup', 24, 3); }); this.phase = 'fight'; this.suddenDeath(); break;
        }
        this.phase = 'roundEnd'; this.pt = 0; const w = this.f[this.winner], l = this.f[1 - this.winner]; this.wins[this.winner]++; this.history.push({ winner: this.winner, how: this.lastHow, hp: w.hp });
        if (w.state !== 'win') { w.vx = 0; w.cineClip = w.def.win; w.set('win', 0, 14); } if (l.hp > 0) { l.vx = 0; l.set('lose', 0, 12); }
        this.emit({ k: 'roundEnd', winner: this.winner, how: this.lastHow }); this.emit({ k: 'announce', text: this.lastHow === 'perfect' ? 'PERFECT' : `${w.def.call ?? w.def.last} WINS`, sub: this.lastHow === 'time' ? 'By decision' : undefined, id: this.lastHow === 'perfect' ? 'perfect' : 'win' });
        break;
      }
      case 'roundEnd': if (this.pt > 170) {
        if (this.wins[this.winner] >= this.rounds) { this.phase = 'over'; this.pt = 0; this.emit({ k: 'matchEnd', winner: this.winner }); }
        else { this.round++; const m = [a.meter, b.meter]; this.resetRound(); a.meter = m[0]; b.meter = m[1]; }
      } break;
    }
  }
  private suddenDeath() { this.sudden = true; this.timer = 0; for (const f of this.f) { f.hp = 60; } this.emit({ k: 'announce', text: 'SUDDEN DEATH', sub: 'Next clean hit wins', id: 'sudden' }); }

  // ------------------------------------------------------------------ space
  private separate() {
    const [a, b] = this.f; const solid = (f: Fighter) => f.state !== 'thrown' && f.state !== 'down' && f.state !== 'getup' && f.y < 0.85;
    for (const f of this.f) f.x = clamp(f.x, -STAGE, STAGE);
    if (solid(a) && solid(b)) {
      const min = a.width + b.width, d = b.x - a.x, ov = min - Math.abs(d);
      if (ov > 0) { const s = d === 0 ? (a.facing > 0 ? 1 : -1) : Math.sign(d), ea = Math.abs(a.x) >= STAGE - 0.01 && Math.sign(a.x) === -s, eb = Math.abs(b.x) >= STAGE - 0.01 && Math.sign(b.x) === s; const p = Math.min(ov, 0.16); a.x -= s * p * (ea ? 0 : eb ? 1 : 0.5); b.x += s * p * (eb ? 0 : ea ? 1 : 0.5); }
    }
    const d = b.x - a.x; if (Math.abs(d) > MAX_SEP) { const ex = (Math.abs(d) - MAX_SEP) * Math.sign(d); const wa = Math.abs(a.vx), wb = Math.abs(b.vx), t = wa + wb > 0.01 ? wa / (wa + wb) : 0.5; a.x += ex * t; b.x -= ex * (1 - t); }
    for (const f of this.f) f.x = clamp(f.x, -STAGE, STAGE);
  }
  cornered(f: Fighter) { return Math.abs(f.x) > STAGE - 0.12; }

  // ------------------------------------------------------------------ timeline events inside a move
  private evFrames(f: Fighter) {
    const m = f.move; if (f.state !== 'attack' || !m) return; const foe = this.f[1 - f.idx];
    if (m.kind === 'ultimate' && f.t === 3) { this.freeze = 38; this.freezeWho = f.idx; this.flash = 38; this.emit({ k: 'super', who: f.idx, name: f.def.ult.name, line: f.def.ult.line, col: f.def.ult.col }); }
    if (!m.ev) return;
    for (let i = 0; i < m.ev.length; i++) {
      const e = m.ev[i]; if (e.f !== f.t) continue;
      switch (e.k) {
        case 'vel': if (e.vx !== undefined) f.vx = e.vx * f.facing; if (e.vy !== undefined) { f.vy = e.vy; if (e.vy > 0 && f.y <= 0) f.y = 0.01; } break;
        case 'fx': this.emit({ k: 'fx', id: e.id, x: f.x + (e.x ?? 0) * f.facing, y: f.y + (e.y ?? 0), dir: f.facing, s: e.s ?? 1, who: f.idx, col: f.def.col }); break;
        case 'sfx': this.emit({ k: 'sfx', id: e.id, x: f.x }); break;
        case 'line': this.emit({ k: 'line', who: f.idx, text: e.text }); break;
        case 'tele': { this.emit({ k: 'fx', id: 'vanish', x: f.x, y: 1, dir: f.facing, s: 1, who: f.idx, col: f.def.col }); f.x = clamp(e.behind ? foe.x + foe.facing * -0.85 * (foe.x > f.x === foe.facing < 0 ? 1 : 1) : f.x + e.dx * f.facing, -STAGE, STAGE); f.vx = 0; if ((foe.x > f.x ? 1 : -1) !== f.facing) f.turn(); f.snapFeet(); this.emit({ k: 'fx', id: 'appear', x: f.x, y: 1, dir: f.facing, s: 1, who: f.idx, col: f.def.col }); break; }
        case 'buff': f.buffs[e.id] = e.t * (f.ex ? 1.5 : 1); this.emit({ k: 'note', who: f.idx, text: { power: 'ATTACK UP', speed: 'SPEED UP', armor: 'ARMORED', regen: 'RECOVERING', meter: 'CHARGED' }[e.id] }); break;
        case 'heal': f.hp = Math.min(HP_MAX, f.hp + e.hp); break;
        case 'drain': foe.meter = Math.max(0, foe.meter - e.m); f.gain(e.m * 0.6); break;
        case 'proj': this.spawn(f, e.p, f.ex); break;
      }
    }
  }
  spawn(f: Fighter, d: ProjDef, ex = false) {
    const n = d.count ?? 1, foe = this.f[1 - f.idx];
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2; if (d.trap && this.proj.filter((p) => p.owner === f.idx && p.d.kind === d.kind).length >= 2) { const o = this.proj.find((p) => p.owner === f.idx && p.d.kind === d.kind)!; o.dead = true; }
      const x = d.target ? clamp(foe.x + k * (d.spread ?? 0.6) + foe.vx * 0.15, -STAGE - 0.4, STAGE + 0.4) : f.x + ((d.x ?? 0.7) + (d.every ? 0 : k * (d.spread ?? 0))) * f.facing;
      this.proj.push({ id: this.pid++, owner: f.idx, d, x, y: (d.y ?? 1.2) + (d.target ? 0 : f.y), vx: (d.vx ?? 0) * f.facing + (d.target ? 0 : k * (d.trap ? 0 : (d.spread ?? 0)) * f.facing), vy: d.vy ?? 0, dir: f.facing, t: 0, hits: d.hits ?? 1, cd: 0, dead: false, armed: !d.arm, ex, col: d.col ?? f.def.col, fromX: f.x, wait: (d.delay ?? 0) + i * (d.every ?? 0) });
    }
    if (!d.trap && !d.target) f.projLock = 50;
  }

  private stepProj() {
    for (const p of this.proj) {
      if (p.wait > 0) { p.wait--; if (p.wait === 0) { this.emit({ k: 'proj', id: p.id }); } continue; }
      const d = p.d, foe = this.f[1 - p.owner], own = this.f[p.owner]; p.t++; if (p.cd > 0) p.cd--;
      if (d.arm && p.t >= d.arm) p.armed = true;
      p.vy -= (d.g ?? 0) * DT; if (d.home && foe) { p.vy += clamp((foe.y + 1.1 - p.y) * d.home, -4, 4) * DT * 6; p.vx += clamp((foe.x - p.x) * d.home, -3, 3) * DT * 4; }
      if (d.boom) p.vx -= p.dir * d.boom * DT; p.x += p.vx * DT; p.y += p.vy * DT;
      const r = d.r ?? 0.16;
      if (p.y < r * 0.9 && (d.g || d.vy) && !d.ground) {
        if (d.trap) { p.y = r * 0.9; p.vx *= 0.7; p.vy = 0; }
        else if ((d.bounce ?? 0) > 0 && p.vy < 0) { p.y = r * 0.9; p.vy *= -0.62; if (++p.fromX && p.t > 90) p.dead = true; this.emit({ k: 'boom', x: p.x, y: p.y, kind: 'thud', r: 0.3, col: p.col }); }
        else { this.boom(p); continue; }
      }
      if (p.t > (d.life ?? 120) || Math.abs(p.x) > STAGE + 2.2) { if (d.trap || d.ground) p.dead = true; else p.dead = true; continue; }
      if (!p.armed || p.dead) continue;
      for (const q of this.proj) if (q !== p && q.owner !== p.owner && !q.dead && q.wait <= 0 && !d.trap && !q.d.trap && !d.target && !q.d.target && Math.hypot(q.x - p.x, q.y - p.y) < r + (q.d.r ?? 0.16) + 0.1) { this.emit({ k: 'clash', x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }); q.hits--; p.hits--; if (q.hits <= 0) q.dead = true; if (p.hits <= 0) { p.dead = true; } }
      if (p.dead || p.cd > 0 || (this.phase !== 'fight' && this.phase !== 'ko')) continue;
      const seg: Capsule = d.h ? { a: [p.x, p.y - d.h / 2, 0], b: [p.x, p.y + d.h / 2, 0], r, part: 'limb' } : { a: [p.x, p.y, 0], b: [p.x - p.vx * DT, p.y - p.vy * DT, 0], r, part: 'limb' };
      const at = overlap([seg], foe.hurt()); if (!at || foe.invul > 0 || !this.hittable(foe)) continue;
      const m = foe.move; if (foe.state === 'attack' && m?.inv && foe.t >= m.inv[0] && foe.t < m.inv[1]) continue; if (foe.state === 'attack' && m?.projInv && foe.t >= m.projInv[0] && foe.t < m.projInv[1]) { p.dead = true; this.emit({ k: 'armor', x: at[0], y: at[1], who: foe.idx }); foe.gain(12); continue; }
      const dir = d.trap || d.target ? (foe.x >= own.x ? 1 : -1) : p.dir;
      this.resolve(own, foe, { limb: 'body', dmg: d.dmg * (p.ex ? 1.25 : 1), hs: d.hs ?? 22, bs: d.bs ?? 16, push: d.push ?? 2.4, react: d.react ?? 'heavy', vx: d.lvx ?? 2, vy: d.lvy ?? 4, level: d.level, w: 'special', fx: d.kind }, at, dir, 'special', d.kind);
      p.hits--; p.cd = d.gap ?? 8; if (p.hits <= 0) { if (d.ground) p.dead = d.kind !== 'cavalry'; else this.boom(p); if (d.kind === 'cavalry') p.cd = 999; }
    }
    this.proj = this.proj.filter((p) => !p.dead);
  }
  private boom(p: Projectile) { p.dead = true; this.emit({ k: 'boom', x: p.x, y: Math.max(0.1, p.y), kind: p.d.kind, r: (p.d.r ?? 0.2) * 3 * (p.d.scale ?? 1), col: p.col }); }
  private hittable(f: Fighter) { return f.state !== 'thrown' && f.state !== 'down' && f.state !== 'getup' && f.state !== 'cine' && f.state !== 'win' && f.state !== 'lose' && !(f.state === 'airhit' && f.juggle >= JUGGLE_MAX) && !(f.ko && f.state === 'airhit'); }

  // ------------------------------------------------------------------ hit detection on the solved limbs
  private attacks() {
    const found: { a: Fighter; v: Fighter; h: HitDef; i: number; at: V3; m: Move }[] = [];
    for (let i = 0; i < 2; i++) {
      const a = this.f[i], v = this.f[1 - i], m = a.move; if (a.state !== 'attack' || !m || !m.hits.length) continue; const o = a.t - m.s; if (o < 0 || o >= (m.untilLand ? 60 : m.a)) continue;
      for (let k = 0; k < m.hits.length; k++) {
        const h = m.hits[k], at = h.at ?? 0; if (a.hitMask & (1 << k) || o < at || o >= at + (h.dur ?? (m.untilLand ? 60 : m.a - at))) continue;
        if (!this.hittable(v) || v.invul > 0) continue; const vm = v.move; if (v.state === 'attack' && vm?.inv && v.t >= vm.inv[0] && v.t < vm.inv[1]) continue;
        if (h.grab && (v.airborne || v.state === 'jumpsquat' || v.throwInv > 0 || v.state === 'hit' || v.state === 'block' || v.state === 'dizzy' && false)) continue;
        const hit = overlap(a.strike(h.limb, h.r), v.hurt()); if (hit) { found.push({ a, v, h, i: k, at: hit, m }); break; }
      }
    }
    if (found.length === 2 && found.every((x) => x.h.grab)) { this.tech(); return; }
    for (const x of found) {
      if (x.h.grab && found.length === 2) continue; x.a.hitMask |= 1 << x.i;
      if (x.h.grab) { this.beginThrow(x.a, x.v, x.h, x.m); return; }
      if (x.m.kind === 'ultimate') { this.ultHit(x.a, x.v, x.at, x.h); return; }
      const first = !x.a.contact; this.resolve(x.a, x.v, x.h, x.at, x.a.facing, x.m.kind, x.m.id); if (first) x.a.contactT = 0;
    }
  }

  private canBlock(v: Fighter, h: HitDef) {
    if (!v.held(BTN.BL) || v.y > 0.01) return false; const s = v.state; if (!(s === 'idle' || s === 'walk' || s === 'crouch' || s === 'block' || s === 'land')) return false; const c = v.held(BTN.D); return h.level === 'low' ? c : h.level === 'over' ? !c : true;
  }

  private resolve(a: Fighter, v: Fighter, h: HitDef, at: V3, dir: number, kind: string, id: string) {
    const w: Weight = h.w ?? (kind === 'light' ? 'light' : kind === 'heavy' ? 'heavy' : 'special'), own = a.move, melee = kind !== 'special' || h.limb !== 'body' || !h.fx;
    const m = v.move;
    if (v.state === 'attack' && m?.parry && v.t >= m.parry[0] && v.t < m.parry[1] && melee) {
      this.emit({ k: 'parry', who: v.idx, x: at[0], y: at[1] }); this.hitstop = 12; a.set('hit', 30, 2); a.react = 'heavy'; a.vx = -a.facing * 0.6; v.gain(25); if ((a.x > v.x ? 1 : -1) !== v.facing) v.turn(); if (m.follow) v.start(m.follow, v.ex, 2); v.invul = 12; return;
    }
    if (melee) a.contact = 1;
    if (this.canBlock(v, h)) {
      const perfect = v.blockT > 0 && v.blockT < 5 && v.state !== 'block', bs = (h.bs ?? 14) * (perfect ? 0.55 : 1); if ((a.x > v.x ? 1 : -1) !== v.facing && melee) v.turn();
      v.set('block', Math.round(bs), 2); v.stats.blocks++; const p = (h.push ?? 2) * (perfect ? 0.6 : 1.05); this.push(a, v, dir, p, melee); if (w === 'special' && !this.sudden) v.hp = Math.max(1, v.hp - h.dmg * 0.09 * v.def.guard);
      v.gain(perfect ? 14 : 5); a.gain(w === 'light' ? 3 : 6); this.hitstop = Math.max(2, HITSTOP[w] - 2); this.emit({ k: 'hit', x: at[0], y: at[1], dir, w, att: a.idx, dmg: 0, block: true, fx: h.fx, col: a.def.col }); if (perfect) this.emit({ k: 'note', who: v.idx, text: 'PERFECT BLOCK' }); return;
    }
    // damage, with combo scaling, staleness and counter-hit bonus
    const counter = v.state === 'attack' && !!m && v.t < m.s + m.a && !v.armorLeft; const n = v.stunned ? a.comboN : 0;
    const stale = a.stale.filter((x) => x === id).length; let k = SCALE[Math.min(n, SCALE.length - 1)] * (stale >= 3 ? 0.65 : stale === 2 ? 0.85 : 1);
    if (counter) k *= 1.2; k *= a.def.power * v.def.guard * (a.buffs.power ? 1.25 : 1) * (this.opts.power?.[a.idx] ?? 1); let dmg = Math.max(1, Math.round(h.dmg * k));
    if (v.armorLeft > 0 && v.state === 'attack' && m && (v.buffs.armor || (m.armor && v.t >= m.armor[0] && v.t < m.armor[1]))) {
      v.armorLeft--; dmg = Math.round(dmg * 0.6); if (v.hp - dmg > 0) { this.hurtHp(v, dmg); v.gain(8); this.hitstop = HITSTOP[w]; this.emit({ k: 'armor', x: at[0], y: at[1], who: v.idx }); return; }
    }
    a.stale.push(id); if (a.stale.length > 6) a.stale.shift();
    if (!v.stunned) { a.comboN = 0; a.comboDmg = 0; } a.comboN++; a.comboDmg += dmg; a.stats.hits++; a.stats.dmg += dmg; a.stats.maxCombo = Math.max(a.stats.maxCombo, a.comboN); this.emit({ k: 'combo', who: a.idx, n: a.comboN, dmg: a.comboDmg, done: false });
    a.gain((w === 'light' ? 6 : w === 'heavy' ? 11 : 9) * (stale >= 2 ? 0.4 : 1)); v.gain(dmg * 0.09); this.hurtHp(v, dmg);
    this.hitstop = HITSTOP[w] + (counter ? 3 : 0); v.lastHitT = 0; v.hitHeight = at[1] - v.y; const heavy = w !== 'light'; let react = h.react ?? 'light'; if (counter && react === 'light' && heavy) react = 'heavy';
    if (react === 'spin' && !counter && n < 1 && w === 'heavy') react = 'heavy'; // spinning knockdowns are a counter-hit or combo reward
    v.stunMeter += (w === 'light' ? 18 : 46) * (n ? 0.6 : 1); const dizzy = v.stunMeter > v.stunMax && !v.ko && v.y <= 0 && v.dizzyCount < 1; const air = v.y > 0.02 || v.state === 'airhit';
    const kb = 1 / v.def.weight, launch = air || v.ko || react === 'launch' || react === 'knock' || react === 'spin' || react === 'trip' || react === 'slam';
    if (v.state === 'attack' || !v.stunned) { if ((a.x > v.x ? 1 : -1) !== v.facing && melee) v.turn(); }
    if (dizzy && !launch) { v.dizzyCount++; v.stunMeter = 0; v.stunMax += 160; v.set('dizzy', 130, 5); v.vx = dir * 1.2; this.emit({ k: 'dizzy', who: v.idx }); }
    else if (launch) {
      const base = react === 'launch' || react === 'knock' || react === 'spin' || react === 'trip' || react === 'slam'; let vy = base ? h.vy ?? 3.4 : 3.1, vx = base ? h.vx ?? 1.6 : 1.5; if (air) { vy = Math.max(2.2, vy * (1 - v.juggle * 0.09)); v.juggle += h.jug ?? (w === 'light' ? 1 : 1.5); }
      if (v.ko) { vy = Math.max(vy, 4.4); vx = Math.max(vx, 2.6); } if (v.state !== 'airhit') v.y = Math.max(v.y, 0.02); v.vy = react === 'slam' ? -6 : vy; v.vx = dir * vx * kb; v.set('airhit', 0, 3); v.airPhase = react === 'trip' ? 1.1 : 0; v.spin = react === 'spin' ? 1 : 0; v.hard = react === 'slam' || react === 'spin' || react === 'trip' && false; if (dizzy) v.stunMeter = v.stunMax * 0.6;
    } else {
      v.react = react; const hs = Math.round((h.hs ?? 16) * (n > 5 ? 0.85 : 1)) + (counter ? 4 : 0); v.set('hit', react === 'crumple' ? hs + 6 : hs, 2); this.push(a, v, dir, (h.push ?? 2) * kb, melee);
    }
    this.emit({ k: 'hit', x: at[0], y: at[1], dir, w, att: a.idx, dmg, block: false, counter, fx: h.fx, react, col: a.def.col, launch }); if (counter) this.emit({ k: 'note', who: a.idx, text: 'COUNTER HIT' }); void own;
    if (w === 'special' && heavy && dmg > 60 && launch) this.slow = Math.max(this.slow, 0);
  }
  private hurtHp(v: Fighter, dmg: number) { v.hp = Math.max(0, v.hp - dmg); if (v.training.infHp && v.hp <= 0) v.hp = 1; }
  private push(a: Fighter, v: Fighter, dir: number, p: number, melee: boolean) { if (this.cornered(v) && melee && Math.sign(v.x) === dir) a.vx = -dir * p * 0.9; else v.vx = dir * p; }
  private combo(f: Fighter) { const foe = this.f[1 - f.idx]; if (f.comboN && !foe.stunned && !this.thr) { if (f.comboN > 1) this.emit({ k: 'combo', who: f.idx, n: f.comboN, dmg: f.comboDmg, done: true }); f.comboN = 0; f.comboDmg = 0; } }

  // ------------------------------------------------------------------ throws
  private beginThrow(a: Fighter, v: Fighter, h: HitDef, m: Move) {
    let dir = a.facing; if (m.tags?.includes('back')) { a.turn(); dir = a.facing; a.snapFeet(); } const d = THROWS[h.grab!]; if ((a.x > v.x ? 1 : -1) !== v.facing) v.turn();
    this.thr = { who: a.idx, d, t: 0, dir, dmg: m.kind === 'throw' ? d.dmg : h.dmg, tech: m.kind === 'throw' ? 9 : 0, move: m.id, dx0: (v.x - a.x) * dir }; a.set('throwing', 0, 4); a.cineClip = d.clip; a.cinePhase = d.from; a.vx = 0; v.set('thrown', 0, 4); v.cineClip = 'grabbed'; v.vx = v.vy = 0; this.emit({ k: 'sfx', id: 'grab', x: a.x }); this.hitstop = 4;
  }
  private tech() { this.thr = null; const [a, b] = this.f; for (const f of this.f) { f.set('tech', 22, 4); f.throwInv = 30; f.y = 0; } const s = Math.sign(b.x - a.x) || 1; a.vx = -s * 3; b.vx = s * 3; this.emit({ k: 'tech', x: (a.x + b.x) / 2, y: 1.3 }); this.emit({ k: 'note', who: 0, text: 'THROW ESCAPE' }); }
  private throwStep() {
    const T = this.thr!, a = this.f[T.who], v = this.f[1 - T.who], d = T.d; T.t++;
    if (T.tech > 0) { T.tech--; if (v.pressed(BTN.LP, 9) && v.pressed(BTN.LK, 9)) { this.tech(); return; } }
    const p = T.t / d.dur; a.cinePhase = lerp(d.from, d.to, Math.min(1, p));
    if (p <= d.release) {
      let i = 0; while (i < d.keys.length - 2 && p >= d.keys[i + 1][0]) i++; const A = d.keys[i], B = d.keys[i + 1] ?? A, k = smooth(clamp((p - A[0]) / (B[0] - A[0] || 1), 0, 1)), dx = lerp(T.dx0, lerp(A[1], B[1], k), smooth(Math.min(1, T.t / 8))), dy = lerp(A[2], B[2], k), ph = lerp(A[3], B[3], k);
      v.x = clamp(a.x + T.dir * dx, -STAGE, STAGE); if (Math.abs(v.x - (a.x + T.dir * dx)) > 0.01) a.x = v.x - T.dir * dx; v.y = dy; v.cineClip = p < 0.12 && d.victim === 'airhit' ? 'grabbed' : d.victim; v.cinePhase = ph; if (p >= 0.12 && p - 1 / d.dur < 0.12) v.set('thrown', 0, 5);
    }
    if (p >= d.release && p - 1 / d.dur < d.release) {
      const dir = T.dir * (d.side ? -1 : 1); const dmg = Math.round(T.dmg * a.def.power * v.def.guard * (a.buffs.power ? 1.25 : 1) * (this.opts.power?.[a.idx] ?? 1) * (a.comboN > 1 ? 0.6 : 1)); a.comboN++; a.comboDmg += dmg; a.stats.hits++; a.stats.dmg += dmg; this.hurtHp(v, dmg); a.gain(14); v.gain(8); v.lastHitT = 0;
      v.set('airhit', 0, 2); v.airPhase = 2.2; v.spin = 0; v.hard = true; v.juggle = JUGGLE_MAX; v.vx = dir * d.vx; v.vy = d.vy; if (v.y < -0.3) v.y = -0.3; if (d.side) { a.turn(); }
      this.hitstop = 8; this.emit({ k: 'hit', x: v.x, y: Math.max(0.3, v.y + 0.7), dir, w: 'special', att: a.idx, dmg, block: false, react: 'slam', col: a.def.col, launch: true, fx: 'throw' });
    }
    if (p >= 1) { this.thr = null; a.toNeutral(8); }
  }

  // ------------------------------------------------------------------ cinematic ultimates
  private ultHit(a: Fighter, v: Fighter, at: V3, h: HitDef) {
    if (this.canBlock(v, h)) { this.resolve(a, v, { ...h, dmg: 90, bs: 26, push: 4.5, w: 'ultimate' }, at, a.facing, 'special', 'ult'); return; }
    const u = a.def.ult; this.hitstop = 0; this.emit({ k: 'hit', x: at[0], y: at[1], dir: a.facing, w: 'ultimate', att: a.idx, dmg: 0, block: false, col: u.col }); if ((a.x > v.x ? 1 : -1) !== v.facing) v.turn();
    const cx = clamp((a.x + v.x) / 2, -STAGE + 1.6, STAGE - 1.6); this.proj = [];
    this.cine = { who: a.idx, beats: u.beats, i: 0, t: 0, cx, hit: false, scale: v.stunned && a.comboN > 0 ? Math.max(0.5, SCALE[Math.min(a.comboN, 10)]) : 1, dir: a.facing, dx: Math.abs(a.x - v.x), adx: (a.x - cx) * a.facing };
    a.set('cine', 0, 5); v.set('cine', 0, 4); a.vx = a.vy = v.vx = v.vy = 0; a.y = 0; this.emit({ k: 'cine', who: a.idx, on: true }); this.beatIn();
  }
  private beatIn() {
    const c = this.cine!, b = c.beats[c.i], a = this.f[c.who], v = this.f[1 - c.who]; c.t = 0; c.hit = false;
    if (b.a) { a.set('cine', 0, 5); a.cineClip = b.a; } if (b.v) { v.set('cine', 0, 4); v.cineClip = b.v; } this.emit({ k: 'beat', who: c.who, i: c.i, cam: b.cam, fx: b.fx, line: b.line });
  }
  private cineStep() {
    const c = this.cine!, a = this.f[c.who], v = this.f[1 - c.who]; if (this.hitstop > 0) { this.hitstop--; return; } let b = c.beats[c.i]; c.t++; const p = Math.min(1, c.t / b.d);
    c.dx = lerp(c.dx, b.dx ?? 0.95, 0.2); c.adx = lerp(c.adx, b.adx ?? -0.5, 0.2); a.t++; v.t++;
    a.x = clamp(c.cx + c.dir * c.adx, -STAGE, STAGE); v.x = clamp(a.x + c.dir * c.dx, -STAGE, STAGE); a.y = lerp(a.y, b.ay ?? 0, 0.22); v.y = lerp(v.y, b.vy ?? 0, 0.2); a.facing = c.dir;
    const [a0, a1] = b.ap ?? [0, 3], [v0, v1] = b.vp ?? [0, 3]; a.cinePhase = lerp(a0, a1, p); v.cinePhase = lerp(v0, v1, p);
    a.animate(); v.animate();
    if (b.dmg && !c.hit && c.t >= (b.at ?? Math.round(b.d * 0.4))) {
      c.hit = true; const dmg = Math.round(b.dmg * c.scale * a.def.power * v.def.guard * (this.opts.power?.[a.idx] ?? 1)); this.hurtHp(v, dmg); a.comboN++; a.comboDmg += dmg; a.stats.hits++; a.stats.dmg += dmg; a.stats.maxCombo = Math.max(a.stats.maxCombo, a.comboN); this.emit({ k: 'combo', who: a.idx, n: a.comboN, dmg: a.comboDmg, done: false }); v.lastHitT = 0;
      const h = v.joints.chest, w = v.w(h); this.hitstop = b.hit === 'huge' ? 12 : b.hit === 'heavy' ? 7 : 4; this.emit({ k: 'hit', x: w[0], y: w[1], dir: c.dir, w: b.hit === 'huge' ? 'ultimate' : b.hit === 'heavy' ? 'special' : 'heavy', att: a.idx, dmg, block: false, col: a.def.ult.col, react: 'heavy' });
    }
    if (c.t >= b.d) {
      c.i++; if (c.i < c.beats.length) { this.beatIn(); return; }
      this.cine = null; this.emit({ k: 'cine', who: a.idx, on: false }); a.toNeutral(8); a.y = 0; v.y = Math.max(0.05, v.y); v.set('airhit', 0, 3); v.airPhase = 1.6; v.juggle = JUGGLE_MAX; v.hard = true; v.vx = c.dir * 2.4; v.vy = 2.2;
    }
  }
}

/** 2.5D overlap: depth is compressed because the fight is judged from the side, as the player sees it. */
function overlap(atk: Capsule[], hurt: Capsule[]): V3 | null {
  let best: V3 | null = null, bd = 1e9; const z = (v: V3): V3 => [v[0], v[1], v[2] * 0.3];
  for (const a of atk) for (const h of hurt) { const s = segSeg(z(h.a), z(h.b), z(a.a), z(a.b)), r = a.r + h.r; if (s.d2 < r * r) { const q = segSeg(z(a.a), z(a.b), z(h.a), z(h.b)); const m: V3 = [(s.p[0] + q.p[0]) / 2, (s.p[1] + q.p[1]) / 2, 0]; const d = s.d2 - (h.part === 'head' ? 0.02 : 0); if (d < bd) { bd = d; best = m; } } }
  return best;
}
