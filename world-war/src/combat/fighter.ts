import { CH, Joints, Metrics, N_CH, Pose, solve } from '../anim/rigpose';
import { basePose, poseOf } from '../anim/stance';
import { compile, sample } from '../anim/clips';
import { NORMALS } from '../data/normals';
import { DEG, V3, clamp, clamp01, lerp, mad, norm, smooth, sub } from '../core/math';
import { BTN, BuffId, FighterDef, Limb, Move, React, SimEvent } from './types';

export type State = 'intro' | 'idle' | 'walk' | 'crouch' | 'jumpsquat' | 'air' | 'land' | 'dashF' | 'dashB' | 'attack' | 'hit' | 'block' | 'airhit' | 'down' | 'getup' | 'dizzy'
  | 'throwing' | 'thrown' | 'tech' | 'win' | 'lose' | 'cine';
export const DT = 1 / 60, GRAVITY = 20.5, STAGE = 6.2, MAX_SEP = 4.7;
export const METER_MAX = 300, HP_MAX = 1000;
const BUFFER = 7;
/** Rotation channels that may have wound past a full turn; these blend along the short way round. */
const WRAP = [CH.pr, CH.pr + 1, CH.h, CH.ly, CH.ry];
export interface Capsule { a: V3; b: V3; r: number; part: 'head' | 'torso' | 'legs' | 'limb' }

/** One combatant: input buffer, finite state machine, physics and pose. Knows nothing about rendering. */
export class Fighter {
  x = 0; y = 0; vx = 0; vy = 0; facing = 1;
  hp = HP_MAX; meter = 0; stunMeter = 0; stunMax = 420;
  state: State = 'idle'; t = 0; dur = 0;
  move: Move | null = null; ex = false; hitMask = 0; contact = 0; contactT = 0; evDone = 0; armorLeft = 0;
  input = 0; prev = 0; pressT: Record<number, number> = {}; tapL = 99; tapR = 99;
  react: React = 'light'; hitHeight = 1; juggle = 0; wallHit = false; downT = 0; spin = 0; hard = false;
  comboN = 0; comboDmg = 0; comboT = 0; stale: string[] = [];
  buffs: Partial<Record<BuffId, number>> = {}; dizzyCount = 0; invul = 0; throwInv = 0; crouchK = 0; projLock = 0; blockT = 0; lastHitT = 999; recoverable = 0;
  pose: Pose = basePose(); joints!: Joints; private tgt = basePose(); private snap = basePose(); private blT = 1; private blN = 1;
  private feetOff = [0, 0]; private stepT = [0, 0]; private gaitH = [0, 0]; private lift = [0, 0]; private footW = [0, 0]; private footZ = [0, 0]; private lastX = 0; gait = 0;
  private idleT = 0; airPhase = 0; private jumpT = 0; P: Record<string, Pose>; cineClip = ''; cinePhase = 0;
  readonly normals: Record<string, Move>; training = { infHp: false, infMeter: false };
  stats = { hits: 0, maxCombo: 0, dmg: 0, blocks: 0, specials: 0 };
  slowWalk = 1;

  constructor(readonly idx: number, readonly def: FighterDef, readonly metrics: Metrics, private emit: (e: SimEvent) => void) {
    const s = def.stance;
    this.P = {
      stand: poseOf(s),
      crouch: poseOf(s, { p: [-0.02, -0.41, 0], pr: [44, 14, 0], c: [2, 14, 0], L: [0.42, 1.08, 0.06], R: [0.26, 1.04, 0.24], lf: [0.28, 0, -0.09], rf: [-0.28, 0, 0.12], rp: -30 }),
      block: poseOf(s, { p: [-0.05, -0.12, 0], pr: [26, 3, 0], c: [0, 8, 0], h: [0, 10, 0], L: [0.34, 1.46, 0.10], Le: 50, R: [0.35, 1.36, -0.03], Re: 54, Lr: 40, Rr: 40, Lf: 1, Rf: 1 }),
      cblock: poseOf(s, { p: [-0.04, -0.43, 0], pr: [26, 14, 0], c: [0, 14, 0], h: [0, 8, 0], L: [0.36, 1.12, 0.10], Le: 50, R: [0.36, 1.00, -0.03], Re: 54, Lr: 40, Rr: 40, Lf: 1, Rf: 1, lf: [0.28, 0, -0.09], rf: [-0.28, 0, 0.12], rp: -30 }),
    };
    const n = def.normals, N = NORMALS;
    this.normals = { LP: N[n.lp], HP: N[n.hp], LK: N[n.lk], HK: N[n.hk], cLP: N.cjab, cHP: N.uppercut, cLK: N.ckick, cHK: N.sweep, jLP: N.jlight, jLK: { ...N.jkick, id: 'jlk', name: 'Air Knee', kind: 'light', s: 5, hits: [{ ...N.jkick.hits[0], dmg: 40, hs: 17, bs: 12, w: 'light', react: 'light' }] }, jHP: N.jpunch, jHK: N.jkick, throw: N.grab, counter: N.counterpose };
    this.pose.set(this.P.stand); this.joints = solve(this.pose, metrics);
  }

  // ------------------------------------------------------------------ helpers
  get grounded() { return this.y <= 0 && this.vy <= 0; }
  get actionable() { return this.state === 'idle' || this.state === 'walk' || this.state === 'crouch'; }
  get airborne() { return this.state === 'air' || this.state === 'airhit' || (this.state === 'attack' && this.y > 0.001); }
  get stunned() { return this.state === 'hit' || this.state === 'airhit' || this.state === 'thrown' || this.state === 'dizzy' || this.state === 'down'; }
  get ko() { return this.hp <= 0; }
  held(b: number) { return (this.input & b) !== 0; }
  get fwd() { return this.facing > 0 ? BTN.R : BTN.L; }
  get bwd() { return this.facing > 0 ? BTN.L : BTN.R; }
  pressed(b: number, win = BUFFER) { return (this.pressT[b] ?? 99) <= win; }
  consume(...bs: number[]) { for (const b of bs) this.pressT[b] = 99; }
  gain(m: number) { this.meter = clamp(this.meter + m * (this.buffs.meter ? 1.6 : 1), 0, METER_MAX); }
  total(m = this.move!) { return m.s + m.a + m.r; }

  set(state: State, dur = 0, blend = 5) {
    if (blend > 0) { this.snap.set(this.pose); this.blT = 0; this.blN = blend; } else this.blT = this.blN = 1;
    this.state = state; this.t = 0; this.dur = dur; if (state !== 'attack') { this.move = null; }
  }
  /** Re-express the current pose for the opposite facing so a turn is a real pivot through the camera, not a flip. */
  turn() {
    this.facing *= -1;
    for (const p of [this.pose, this.snap]) {
      p[0] *= -1; p[3] = 180 - p[3]; p[5] *= -1; p[6] *= -1; p[8] *= -1; p[9] = 152 - p[9]; p[11] *= -1;
      for (let i = 0; i < 7; i++) { const a = CH.L + i, b = CH.R + i, v = p[a]; p[a] = p[b]; p[b] = v; }
      for (let i = 0; i < 6; i++) { const a = CH.lf + i, b = CH.rf + i, v = p[a]; p[a] = p[b]; p[b] = v; }
      p[CH.L] *= -1; p[CH.R] *= -1; p[CH.lf] *= -1; p[CH.rf] *= -1; p[CH.ly] = 180 - p[CH.ly]; p[CH.ry] = 180 - p[CH.ry];
    }
    this.feetOff = [-this.feetOff[1], -this.feetOff[0]]; this.stepT.reverse(); this.lift.reverse(); this.footW.reverse(); this.footZ.reverse(); this.snap.set(this.pose); this.blT = 0; this.blN = 9;
  }

  // ------------------------------------------------------------------ input
  read(input: number) {
    this.prev = this.input; this.input = input; const down = input & ~this.prev;
    for (const k in BTN) { const b = (BTN as any)[k] as number; this.pressT[b] = down & b ? 0 : Math.min(99, (this.pressT[b] ?? 99) + 1); }
    this.tapL++; this.tapR++;
  }
  private dashDir(): number {
    let d = 0; const down = this.input & ~this.prev;
    if (down & BTN.L) { if (this.tapL < 13) d = -1; this.tapL = 0; } if (down & BTN.R) { if (this.tapR < 13) d = 1; this.tapR = 0; }
    if (d) { this.tapL = this.tapR = 99; } return d;
  }

  // ------------------------------------------------------------------ state machine
  start(m: Move, ex = false, blend = 3) {
    if (ex && m.ex) m = { ...m, ...m.ex, id: m.id, kind: m.kind };
    this.set('attack', 0, blend); this.move = m; this.ex = ex; this.dur = this.total(m); this.hitMask = 0; this.contact = 0; this.contactT = 0; this.evDone = 0;
    this.armorLeft = m.armor ? m.armor[2] : 0; if (this.buffs.armor && !this.armorLeft && m.kind !== 'light') this.armorLeft = 1;
    if (!m.air) this.vx *= 0.35;
    this.emit({ k: 'swing', who: this.idx, w: m.kind, clip: m.clip });
    if (m.kind === 'special' || m.kind === 'ultimate') { this.stats.specials++; this.emit({ k: 'move', who: this.idx, id: m.id, name: m.name, kind: m.kind, ex, col: this.def.col }); }
  }
  specialFor(): Move | null {
    const s = this.def.specials, air = this.y > 0.05;
    if (air) return s.find((m) => m.air) ?? null;
    const i = this.held(this.fwd) ? 1 : this.held(BTN.D) ? 2 : this.held(this.bwd) ? 3 : 0;
    const m = s[i] ?? s[0]; return m.air && m.untilLand && !air ? m : m;
  }
  /** Try to begin an attack from neutral or from a cancel window. Returns true if one started. */
  tryAttack(level: 0 | 1 | 2 | 3, foeInAir = false): boolean {
    const B = BTN; void foeInAir; const air = this.y > 0.05;
    if (level <= 3 && !air && this.pressed(B.UL, 9) && this.meter >= METER_MAX) { this.consume(B.UL, B.SP); this.meter = 0; this.start(this.def.ult.start); return true; }
    const exChord = this.pressed(B.EX, 8) || (this.pressed(B.SP, 8) && (this.pressed(B.HP, 8) || (this.held(B.HP) && this.move?.kind === 'heavy' && this.t < 6)));
    if (level <= 2 && (this.pressed(B.SP, 8) || this.pressed(B.EX, 8))) {
      const m = this.specialFor();
      if (m && !(m.ev?.some((e) => e.k === 'proj' && !e.p.trap && !e.p.target) && this.projLock > 0)) {
        const ex = exChord && this.meter >= 100; this.consume(B.SP, B.EX, B.HP); if (ex) this.meter -= 100;
        this.start(m, ex); return true;
      }
    }
    if (air) {
      if (level > 0) return false;
      for (const [b, k] of [[B.HP, 'jHP'], [B.HK, 'jHK'], [B.LP, 'jLP'], [B.LK, 'jLK']] as const) if (this.pressed(b)) { this.consume(b); this.start(this.normals[k]); return true; }
      return false;
    }
    if (level === 0) {
      if (this.pressed(B.LP, 4) && this.pressed(B.LK, 4)) { this.consume(B.LP, B.LK); const back = this.held(this.bwd); this.start({ ...this.normals.throw, hits: [{ ...this.normals.throw.hits[0], grab: back ? this.def.normals.throwB : this.def.normals.throwF }], tags: back ? ['back'] : [] }); return true; }
      if (this.held(B.BL) && this.pressed(B.HP, 5)) { this.consume(B.HP); this.start(this.normals.counter, false, 2); return true; }
    }
    const c = this.held(B.D) ? 'c' : '';
    if (level <= 1) for (const [b, k] of [[B.HP, 'HP'], [B.HK, 'HK']] as const) if (this.pressed(b)) { this.consume(b); this.start(this.normals[c + k]); return true; }
    if (level === 0) for (const [b, k] of [[B.LP, 'LP'], [B.LK, 'LK']] as const) if (this.pressed(b)) { this.consume(b); this.start(this.normals[c + k]); return true; }
    if (level === 1) for (const [b, k] of [[B.LP, 'LP'], [B.LK, 'LK']] as const) if (this.pressed(b) && this.normals[c + k].id !== this.move?.id) { this.consume(b); this.start(this.normals[c + k]); return true; }
    return false;
  }
  toNeutral(blend = 6) { this.set(this.y > 0.01 ? 'air' : this.held(BTN.D) ? 'crouch' : 'idle', 0, blend); }

  update(foe: Fighter, canAct: boolean) {
    this.t++; this.lastHitT++; if (this.invul > 0) this.invul--; if (this.throwInv > 0) this.throwInv--; if (this.projLock > 0) this.projLock--;
    for (const k in this.buffs) { const b = k as BuffId; if (--this.buffs[b]! <= 0) delete this.buffs[b]; else if (b === 'regen' && this.hp > 0) this.hp = Math.min(HP_MAX, this.hp + 0.35); }
    if (this.comboT > 0 && --this.comboT === 0) { /* closed by world */ }
    if (this.stunMeter > 0 && this.lastHitT > 60) this.stunMeter -= 1.2;
    const spd = this.buffs.speed ? 1.3 : 1, B = BTN, dash = this.dashDir();
    const wantFace = foe.x > this.x ? 1 : -1;
    switch (this.state) {
      case 'idle': case 'walk': case 'crouch': {
        this.blockT = this.held(B.BL) ? this.blockT + 1 : 0;
        if (wantFace !== this.facing && Math.abs(foe.x - this.x) > 0.08) this.turn();
        if (!canAct) { this.vx *= 0.7; if (this.state !== 'idle') this.set('idle'); break; }
        if (this.tryAttack(0)) break;
        if (dash && !this.held(B.D)) { const f = dash === this.facing; this.set(f ? 'dashF' : 'dashB', f ? 16 : 19, 2); this.vx = dash * this.def.dash * spd * (f ? 1 : 0.92); if (!f) this.invul = 5; this.emit({ k: 'dash', who: this.idx, x: this.x, dir: dash }); break; }
        if (this.held(B.U) && !this.held(B.D)) { this.set('jumpsquat', 4, 2); this.vx *= 0.5; break; }
        if (this.held(B.D)) { this.vx *= 0.6; if (this.state !== 'crouch') this.set('crouch', 0, 5); break; }
        if (this.held(B.BL)) { this.vx *= 0.6; if (this.state !== 'idle') this.set('idle', 0, 4); break; }
        const dir = (this.held(B.R) ? 1 : 0) - (this.held(B.L) ? 1 : 0);
        if (dir) { const v = (dir === this.facing ? this.def.walk : -this.def.back) * this.facing * spd * this.slowWalk; this.vx = lerp(this.vx, v, 0.35); if (this.state !== 'walk') this.set('walk', 0, 6); }
        else { this.vx *= 0.55; if (this.state !== 'idle') this.set('idle', 0, 7); }
        break;
      }
      case 'jumpsquat':
        if (this.t >= this.dur) {
          const dir = (this.held(B.R) ? 1 : 0) - (this.held(B.L) ? 1 : 0); this.vy = this.def.jump; this.vx = dir * (dir === this.facing ? 2.9 : 2.5) * spd; this.y = 0.01; this.jumpT = 0;
          this.set('air', 0, 3); this.emit({ k: 'jump', who: this.idx, x: this.x });
        } break;
      case 'air':
        if (canAct) this.tryAttack(0); break;
      case 'land': this.vx *= 0.6; if (this.t >= this.dur) this.toNeutral(4); else if (this.t > 2 && canAct) this.tryAttack(0); break;
      case 'dashF':
        this.vx *= 0.93; if (this.t > 6 && canAct && this.tryAttack(0)) break; if (this.t >= this.dur) this.toNeutral(5); break;
      case 'dashB': this.vx *= 0.90; if (this.t >= this.dur) this.toNeutral(5); break;
      case 'attack': this.attackTick(foe, canAct); break;
      case 'block': this.vx *= 0.86; if (this.t >= this.dur) { if (canAct && this.pressed(B.UL, 9) && this.meter >= METER_MAX) this.tryAttack(3); else this.toNeutral(5); } break;
      case 'hit': this.vx *= 0.87; if (this.t >= this.dur) { if (this.ko) { this.set('airhit', 0, 5); this.vy = 1.5; this.y = 0.01; } else if (this.react === 'crumple') { this.set('airhit', 0, 6); this.airPhase = 0.6; this.y = 0.01; this.vy = 0.8; this.vx = this.facing * -0.6; } else this.toNeutral(6); } break;
      case 'tech': this.vx *= 0.88; if (this.t >= this.dur) this.toNeutral(5); break;
      case 'dizzy': this.vx *= 0.8; if (this.t >= this.dur) { this.stunMeter = 0; this.toNeutral(6); } break;
      case 'down':
        this.vx *= 0.84; this.downT++;
        if (!this.ko && canAct && this.t >= (this.hard ? 34 : 16) + (this.held(B.D) ? 16 : 0)) { this.set('getup', this.hard ? 26 : 22, 3); this.invul = this.dur + 4; this.throwInv = this.dur + 10; } break;
      case 'getup': this.vx = this.t < 14 && this.held(this.bwd) ? -this.facing * 1.5 : this.vx * 0.8; if (this.t >= this.dur) { this.juggle = 0; this.toNeutral(4); } break;
    }
  }

  private attackTick(foe: Fighter, canAct: boolean) {
    const m = this.move!, t = this.t; if (this.contact) this.contactT++;
    if (this.y <= 0.001) this.vx *= t < m.s ? 0.92 : 0.84;
    // a heavy started a moment before the special button still becomes an enhanced special
    if (canAct && m.kind !== 'special' && m.kind !== 'ultimate' && t <= 4 && !m.air && (this.pressed(BTN.SP, 1) || this.pressed(BTN.EX, 1)) && this.tryAttack(2)) return;
    if (canAct && t <= 3 && m.kind === 'light' && !m.air && this.pressed(BTN.LP, 4) && this.pressed(BTN.LK, 4)) { this.set('idle', 0, 0); this.pressT[BTN.LP] = this.pressT[BTN.LK] = 0; this.tryAttack(0); return; }
    if (canAct && this.contact && t >= m.s && t < m.s + m.a + 9 && !this.held(0)) {
      const lv = m.kind === 'light' ? 1 : m.kind === 'heavy' ? 2 : m.kind === 'special' ? 3 : 4;
      if (lv < 4 && !(m.kind === 'light' && this.contactT < 3)) { const a: any = this.tryAttack(lv as any, foe.airborne); if (a) return; }
    }
    if (m.untilLand) { if (this.y <= 0 && t > 3) { this.landFrom(m); return; } return; }
    if (t >= this.dur) this.toNeutral(m.kind === 'light' ? 5 : 7);
  }
  landFrom(m: Move | null) { this.y = 0; this.vy = 0; this.set('land', m?.land ?? 3, 3); this.emit({ k: 'land', who: this.idx, x: this.x, s: m ? 1.2 : 0.8 }); }

  physics() {
    const airHit = this.state === 'airhit', prevY = this.y;
    if (this.state === 'thrown' || this.state === 'cine') return;
    this.x += this.vx * DT;
    if (this.y > 0 || this.vy > 0 || airHit) {
      const g = this.move?.untilLand ? 0 : airHit ? GRAVITY * 0.86 : GRAVITY; this.vy -= g * DT; this.y += this.vy * DT;
      const floor = airHit ? -0.76 * (this.metrics.hipY / 0.95) : 0;
      if (this.y <= floor && this.vy <= 0) {
        if (airHit) {
          const sp = -this.vy; this.pose[1] += this.y / (this.metrics.hipY / 0.95); this.y = 0; this.vy = 0; this.emit({ k: 'fall', who: this.idx, x: this.x, s: clamp(sp / 5, 0.4, 1.6) });
          this.set('down', 0, 5); this.downT = 0; this.vx *= 0.55; this.spin = 0;
        } else { this.y = 0; this.vy = 0; if (this.state === 'air' || (this.state === 'attack' && !this.move?.untilLand && (this.move?.air || prevY > 0))) { if (this.state === 'attack' && !this.move?.air) return; this.landFrom(this.move); } }
      }
    }
  }

  // ------------------------------------------------------------------ animation
  attackPhase(m = this.move!, t = this.t) { return t < m.s ? t / m.s : t < m.s + m.a ? 1 + (t - m.s) / m.a : 2 + (t - m.s - m.a) / m.r; }
  private clip(name: string, phase: number, fpp = 8) { return sample(this.tgt, compile(name, this.def.id, this.def.stance), phase, fpp); }

  animate() {
    const T = this.tgt, P = this.P, id = this.def.idle, st = this.state; this.idleT += (id.rate * (this.stunMeter > 200 || this.hp < 250 ? 1.5 : 1)) / 60; let planted = true, own = false;
    const w = this.idleT * Math.PI * 2, breath = (k: number) => {
      const b = Math.sin(w), b2 = Math.sin(w - 0.9); T[1] += (b * 0.008 * id.breath - Math.abs(Math.sin(w * 1.0)) * 0.016 * id.bounce) * k; T[0] += Math.sin(w * 0.5) * 0.018 * id.sway * k; T[3] += Math.sin(w * 0.5 + 0.6) * 3 * id.sway * k;
      T[7] += b * 1.7 * id.breath * k; T[41] += b * 0.22 * id.breath * k; T[42] += b * 0.22 * id.breath * k; T[14] += b2 * 0.013 * k; T[21] += Math.sin(w - 1.2) * 0.014 * k; T[13] += Math.sin(w * 0.5 + 1) * 0.012 * id.sway * k;
      T[9] += Math.sin(w * 0.25) * 3 * k; T[10] += b2 * 1.2 * k;
    };
    switch (st) {
      case 'idle': T.set(this.held(BTN.BL) ? P.block : P.stand); breath(this.held(BTN.BL) ? 0.5 : 1); break;
      case 'crouch': T.set(this.held(BTN.BL) ? P.cblock : P.crouch); breath(0.6); break;
      case 'walk': {
        T.set(P.stand); const d = (this.x - this.lastX) * this.facing, k = this.metrics.hipY / 0.95, A = 0.2; this.gait = (this.gait + d / (4 * A * k) + 1) % 1; own = true; planted = false;
        const foot = (ph: number): [number, number] => { ph = (ph + 1) % 1; return ph < 0.5 ? [A - ph * 4 * A, 0] : [-A + smooth((ph - 0.5) * 2) * 2 * A, Math.sin((ph - 0.5) * 2 * Math.PI) * 0.085]; };
        const a = foot(this.gait), b = foot(this.gait + 0.5), prevA = this.gaitH[0], prevB = this.gaitH[1];
        T[CH.lf] += a[0]; T[CH.lf + 1] += a[1]; T[CH.rf] += b[0]; T[CH.rf + 1] += b[1]; T[CH.lp] = a[1] > 0 ? 12 - a[1] * 200 : 0; T[CH.rp] = -14 - b[1] * 160;
        if (prevA > 0.004 && a[1] <= 0.004) this.emit({ k: 'step', who: this.idx, x: this.x + this.facing * 0.3, s: 0.5 * this.def.weight }); if (prevB > 0.004 && b[1] <= 0.004) this.emit({ k: 'step', who: this.idx, x: this.x - this.facing * 0.2, s: 0.5 * this.def.weight });
        this.gaitH = [a[1], b[1]];
        const g = this.gait * Math.PI * 4, s = Math.sin(this.gait * Math.PI * 2); T[1] -= 0.014 + Math.cos(g) * 0.014 * this.def.weight; T[5] += s * 2.2 * this.def.weight; T[8] -= s * 2.4 * this.def.weight; T[3] += s * 5; T[6] -= s * 6;
        T[4] += this.vx * this.facing * 2.2; T[13] += s * 0.022; T[20] -= s * 0.026; T[14] += Math.cos(g) * 0.01; T[21] += Math.sin(g) * 0.01; break;
      }
      case 'jumpsquat': this.clip('jumpsquat', (this.t / this.dur) * 3); break;
      case 'air': this.jumpT++; this.clip('jump', clamp(1.4 - (this.vy / this.def.jump) * 1.4, 0, 3)); planted = false; break;
      case 'land': this.clip('land', (this.t / Math.max(this.dur, 5)) * 3); break;
      case 'dashF': case 'dashB': this.clip(st, (this.t / this.dur) * 3); planted = false; break;
      case 'attack': { const m = this.move!; this.clip(m.clip, m.untilLand ? Math.min(1.9, this.t / m.s) : this.attackPhase(), m.s); if (m.air || this.y > 0.02) planted = false; break; }
      case 'block': { const c = this.held(BTN.D); T.set(c ? P.cblock : P.block); const k = 1 - clamp01(this.t / this.dur); T[0] -= 0.09 * k; T[7] -= 9 * k; T[13] -= 0.07 * k; T[20] -= 0.07 * k; T[10] += 8 * k; break; }
      case 'hit': { const r = this.react, c = r === 'low' ? 'hitLow' : r === 'heavy' || r === 'crumple' || r === 'spin' ? 'hitHeavy' : this.hitHeight > 1.32 ? 'hitHigh' : 'hitBody'; this.clip(c, (this.t / this.dur) * (r === 'crumple' ? 1.6 : 3)); if (this.held(BTN.D) && r !== 'heavy') T[1] = Math.min(T[1], -0.36); break; }
      case 'airhit': {
        this.airPhase = Math.min(3, this.airPhase + (this.vy > 0 ? 0.035 : 0.085)); planted = false;
        if (this.spin) this.clip('spinout', Math.min(3, this.airPhase * 1.05)); else this.clip('airhit', this.airPhase); break;
      }
      case 'thrown': this.clip(this.cineClip, this.cinePhase); planted = false; break;
      case 'throwing': this.clip(this.cineClip, this.cinePhase); break;
      case 'down': this.clip('floor', Math.min(3, this.t / 9)); planted = false; break;
      case 'getup': this.clip('getup', (this.t / this.dur) * 3); planted = false; break;
      case 'tech': this.clip('hitBody', 0.5 + (this.t / this.dur) * 2.5); break;
      case 'dizzy': this.clip('dizzy', (this.t / 34) * 1.0); break;
      case 'win': case 'intro': if (this.cineClip) this.clip(this.cineClip, Math.min(3, this.t / 26)); else { T.set(P.stand); breath(1); } if (this.cineClip) breath(0.7); break;
      case 'lose': this.clip(this.def.lose, Math.min(3, this.t / 30)); breath(0.8); break;
      case 'cine': this.clip(this.cineClip || 'dizzy', this.cinePhase, 12); planted = this.y < 0.02 && this.cineClip !== 'floor' && this.cineClip !== 'airhit'; break;
    }
    if (this.blT < this.blN) { this.blT++; const k = smooth(this.blT / this.blN), s = this.snap; for (let i = 0; i < N_CH; i++) this.pose[i] = lerp(s[i], T[i], k); for (const i of WRAP) { let d = (T[i] - s[i]) % 360; if (d > 180) d -= 360; else if (d < -180) d += 360; this.pose[i] = T[i] - d * (1 - k); } }
    else this.pose.set(T);
    // Fingers curl a touch differently each side so hands never look stamped.
    this.feet(planted, own); this.lastX = this.x; this.joints = solve(this.pose, this.metrics);
  }

  /** Planted feet stay put in the world while the root drifts, then take a real step once stretched. */
  private feet(planted: boolean, own: boolean) {
    const p = this.pose, k = this.metrics.hipY / 0.95, dx = ((this.x - this.lastX) * this.facing) / k, idx = [CH.lf, CH.rf];
    for (let i = 0; i < 2; i++) {
      const c = idx[i]; let step = 0;
      if (own || !planted) { this.feetOff[i] *= 0.6; this.stepT[i] = 0; }
      else {
        if (Math.abs(dx) < 0.2) this.feetOff[i] -= dx;
        if (p[c + 1] > 0.03) this.feetOff[i] *= 0.7;
        else if (this.stepT[i] > 0) { this.stepT[i]--; this.feetOff[i] *= 0.62; step = Math.sin((1 - this.stepT[i] / 7) * Math.PI) * 0.07; if (this.stepT[i] === 0) this.emit({ k: 'step', who: this.idx, x: this.x + this.facing * p[c], s: 0.35 * this.def.weight }); }
        else if (Math.abs(this.feetOff[i]) > (Math.abs(dx) > 0.012 ? 0.17 : 0.05) && (this.stepT[1 - i] < 3 || Math.abs(this.feetOff[i]) > 0.34)) this.stepT[i] = 7;
      }
      p[c] += this.feetOff[i];
      // whatever the clip asks for, a foot that is travelling over the floor is a foot that is off the floor
      const wx = this.x / k + this.facing * p[c], v = Math.max(Math.abs(wx - this.footW[i]), Math.abs(p[c + 2] - this.footZ[i]) * 0.6); this.footW[i] = wx; this.footZ[i] = p[c + 2];
      const want = Math.max(step, v > 0.3 ? 0 : clamp((v - 0.005) * 3, 0, 0.07)); this.lift[i] = want > this.lift[i] ? want : this.lift[i] * 0.62; if (this.lift[i] < 0.002) this.lift[i] = 0;
      if (p[CH.fs] < 0.5) p[c + 1] = Math.max(p[c + 1], this.lift[i]);
    }
    // hips absorb the stretch between the feet
    if (planted && !own) { const s = (this.feetOff[0] + this.feetOff[1]) * 0.25; p[0] += clamp(s, -0.08, 0.08); }
  }
  snapFeet() { this.feetOff = [0, 0]; this.stepT = [0, 0]; this.lastX = this.x; }

  // ------------------------------------------------------------------ collision volumes, straight from the solved skeleton
  w(v: V3): V3 { return [this.x + v[0] * this.facing, this.y + v[1], v[2]]; }
  hurt(): Capsule[] {
    const j = this.joints, b = this.metrics.bulk, W = (v: V3) => this.w(v);
    return [
      { a: W(j.head), b: W(j.neck), r: 0.115, part: 'head' }, { a: W(j.pelvis), b: W(j.chest), r: 0.17 * b, part: 'torso' },
      { a: W(j.hiL), b: W(j.knL), r: 0.09 * b, part: 'legs' }, { a: W(j.hiR), b: W(j.knR), r: 0.09 * b, part: 'legs' },
      { a: W(j.knL), b: W(j.anL), r: 0.07 * b, part: 'legs' }, { a: W(j.knR), b: W(j.anR), r: 0.07 * b, part: 'legs' },
    ];
  }
  strike(limb: Limb, r?: number): Capsule[] {
    const j = this.joints, W = (v: V3) => this.w(v), b = Math.sqrt(this.metrics.bulk);
    const arm = (e: V3, h: V3): Capsule => ({ a: W(e), b: W(mad(h, norm(sub(h, e)), 0.1)), r: (r ?? 0.1) * b, part: 'limb' });
    const leg = (k: V3, a: V3): Capsule => ({ a: W(k), b: W(mad(a, norm(sub(a, k)), 0.09)), r: (r ?? 0.11) * b, part: 'limb' });
    switch (limb) {
      case 'haL': return [arm(j.elL, j.haL)]; case 'haR': return [arm(j.elR, j.haR)]; case 'hands': return [arm(j.elL, j.haL), arm(j.elR, j.haR)];
      case 'anL': return [leg(j.knL, j.anL)]; case 'anR': return [leg(j.knR, j.anR)];
      case 'knR': return [{ a: W(j.hiR), b: W(j.knR), r: (r ?? 0.14) * b, part: 'limb' }]; case 'elL': return [{ a: W(j.shL), b: W(j.elL), r: (r ?? 0.12) * b, part: 'limb' }];
      case 'head': return [{ a: W(j.neck), b: W(j.head), r: (r ?? 0.15) * b, part: 'limb' }]; case 'shL': return [{ a: W(j.chest), b: W(j.shL), r: (r ?? 0.17) * b, part: 'limb' }, { a: W(j.shL), b: W(j.elL), r: (r ?? 0.13) * b, part: 'limb' }];
      case 'body': return [{ a: W(j.pelvis), b: W(j.head), r: (r ?? 0.3) * b, part: 'limb' }];
    }
  }
  get width() { return 0.31 * this.metrics.bulk; }
}
export const _deg = DEG;
