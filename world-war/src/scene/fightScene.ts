import * as THREE from 'three';
import { CH, Joints, Pose, solve } from '../anim/rigpose';
import { World } from '../combat/world';
import type { Fighter } from '../combat/fighter';
import type { FighterDef, Limb, SimEvent } from '../combat/types';
import { V3, clamp, damp, lerp } from '../core/math';
import { palette } from '../data/fighters';
import { Effects, Trail } from '../fx/effects';
import { handProp } from '../fx/props';
import type { Engine } from '../render/engine';
import { FighterView, loadFighter } from '../render/fighterView';
import type { Stage } from '../render/stage';
import { Director } from './director';

interface Snap { pose: Pose; x: number; y: number; f: number }
const EXPR: Record<string, Record<string, number>> = { calm: { smirk: 0.5 }, focus: { angry: 0.4 }, attack: { angry: 0.75, shout: 0.6 }, hurt: { pain: 1, shout: 0.25 }, dizzy: { pain: 0.45, blink: 0.45 }, win: { smile: 0.9 }, lose: { pain: 0.4, blink: 0.35 }, block: { angry: 0.7, blink: 0.25 } };
const _q = new THREE.Quaternion(), _v = new THREE.Vector3();

/** One fighter's on-screen presence: skinned model, prop, weapon trails, blob shadows and facial state. */
class Actor {
  prev: Snap; cur: Snap; trails: Record<string, Trail> = {}; prop: THREE.Object3D | null = null; propId = ''; joints!: Joints; x = 0; y = 0; private jit = 0; private flash = 0; private aura = 0;
  constructor(readonly f: Fighter, readonly v: FighterView, scene: THREE.Group, pal: number, rim: number) {
    const c = palette(f.def, pal), u = v.u; u.uZoneA.value.setRGB(...c[0]); u.uZoneB.value.setRGB(...c[1]); u.uZoneC.value.setRGB(...c[2]); u.uRim.value.set(rim).multiplyScalar(0.55); scene.add(v.group);
    for (const k of ['haL', 'haR', 'anL', 'anR', 'wp']) { const t = new Trail(); this.trails[k] = t; scene.add(t.mesh); } this.cur = this.grab(); this.prev = this.cur;
  }
  private grab(): Snap { return { pose: this.f.pose.slice() as Pose, x: this.f.x, y: this.f.y, f: this.f.facing }; }
  tick() { this.prev = this.cur; this.cur = this.grab(); if (this.prev.f !== this.cur.f || Math.abs(this.prev.x - this.cur.x) > 0.6) this.prev = this.cur; }
  hit(w: string, block: boolean, col: number) { this.flash = block ? 0.10 : w === 'light' ? 0.16 : 0.3; this.jit = block ? 0.4 : { light: 0.5, heavy: 1, special: 1.2, ultimate: 1.5 }[w] ?? 0.6; this.v.u.uFlash.value.set(...(new THREE.Color(block ? 0x9fd4ff : 0xffffff).lerp(new THREE.Color(col), 0.2).toArray() as V3), 0); }
  setProp(id: string) { if (id === this.propId) return; this.prop?.removeFromParent(); this.propId = id; this.prop = id ? handProp(id) : null; }
  pose(alpha: number, dt: number, t: number, wind: number, stop: number, w: World) {
    const a = this.prev, b = this.cur, p = b.pose.slice() as Pose; if (a !== b) for (let i = 0; i < p.length; i++) { const d = b.pose[i] - a.pose[i]; if (Math.abs(d) < 90) p[i] = a.pose[i] + d * alpha; }
    const f = this.f, m = f.move; let x = lerp(a.x, b.x, a === b ? 1 : alpha); const y = lerp(a.y, b.y, a === b ? 1 : alpha); this.jit *= Math.exp(-dt * 9); if (stop > 0) x += Math.sin(t * 190) * 0.024 * this.jit; this.x = x; this.y = y;
    const j = (this.joints = solve(p, this.v.metrics)); this.v.apply(j, p, x, y, 0, b.f); const st = f.state;
    this.v.expr = st === 'attack' || st === 'throwing' ? EXPR.attack : st === 'hit' || st === 'airhit' || st === 'thrown' ? EXPR.hurt : st === 'dizzy' || st === 'down' ? EXPR.dizzy : st === 'win' ? EXPR.win : st === 'lose' ? EXPR.lose : st === 'block' ? EXPR.block : st === 'cine' ? (w.cine?.who === f.idx ? EXPR.attack : EXPR.hurt) : st === 'intro' ? EXPR.calm : EXPR.focus;
    this.v.simulate(dt, wind + clamp(-f.vx * 0.6, -4, 4)); this.v.commit(dt, t);
    // hand prop follows the rear fist, or whichever fist the clip leads with
    const beat = w.cine?.who === f.idx ? w.cine.beats[w.cine.i].prop : undefined; this.setProp(beat ?? (st === 'attack' ? m?.prop ?? '' : '')); const side = b.f > 0 ? 'R' : 'L';
    if (this.prop) { const h = `${side}_Hand`, P = this.v.worldPos(h), Q = this.v.worldQ(h), F = this.v.worldPos(`${side}_Finger2`), e = this.v.worldPos(`${side}_Forearm`); if (!this.prop.parent) this.v.group.add(this.prop); const kx = this.v.worldPos(`${side}_Finger1`), across = _v.copy(kx).sub(this.v.worldPos(`${side}_Finger4`)).normalize(), fw = F.clone().sub(e).normalize(), z = new THREE.Vector3().crossVectors(fw, across).normalize(), yv = across.clone(); yv.addScaledVector(fw, 0.25).normalize(); const xv = new THREE.Vector3().crossVectors(yv, z).normalize(); this.prop.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xv, yv, new THREE.Vector3().crossVectors(xv, yv))); this.prop.position.copy(P).lerp(F, 0.85); void Q; void _q; }
    // trails
    const on = new Set<string>(); let col = f.def.col; if (st === 'attack' && m) { const lo = m.s - 5, hi = m.s + (m.untilLand ? 40 : m.a) + 2; if (f.t >= lo && f.t <= hi) { for (const h of m.hits) for (const l of limbs(h.limb)) on.add(l); if (m.kind === 'light') col = 0xcfd8e8; if (this.prop && m.prop) { on.add('wp'); on.delete('haR'); } } } else if (st === 'cine' && w.cine?.who === f.idx) { on.add('haR').add('haL').add('anR'); if (this.prop) on.add('wp'); col = f.def.ult.col; }
    const W = (v: V3): V3 => [v[0] * b.f + x, v[1] + y, v[2]], ext = (e: V3, h: V3, k0: number, k1: number): [V3, V3] => { const A = W(e), B = W(h); return [[lerp(A[0], B[0], k0), lerp(A[1], B[1], k0), lerp(A[2], B[2], k0)], [lerp(A[0], B[0], k1), lerp(A[1], B[1], k1), lerp(A[2], B[2], k1)]]; };
    for (const k in this.trails) { const T = this.trails[k]; if (on.has(k)) { T.u.c.value.set(col); T.u.k.value = m?.kind === 'light' ? 0.28 : m?.kind === 'heavy' ? 0.45 : 0.8; if (k === 'wp' && this.prop) { const o = this.prop, A = _v.set(0, 0.12, 0).applyQuaternion(o.quaternion).add(o.position), B = new THREE.Vector3(0, 0.95, 0).applyQuaternion(o.quaternion).add(o.position); T.push([A.x, A.y, A.z], [B.x, B.y, B.z], t); } else { const s = k === 'haL' ? ext(j.elL, j.haL, 0.82, 1.42) : k === 'haR' ? ext(j.elR, j.haR, 0.82, 1.42) : k === 'anL' ? ext(j.knL, j.anL, 0.75, 1.22) : ext(j.knR, j.anR, 0.75, 1.22); T.push(s[0], s[1], t); } } T.update(t, m?.kind === 'light' ? 0.09 : 0.15); }
    this.flash = damp(this.flash, 0, stop > 0 ? 4 : 17, dt); this.v.u.uFlash.value.w = this.flash; const au = (st === 'attack' && (m?.aura || f.ex) ? 1 : 0) + (f.buffs.power || f.buffs.speed || f.buffs.armor || f.buffs.regen || f.buffs.meter ? 0.45 : 0) + (f.meter >= 300 ? 0.14 : 0); this.aura = damp(this.aura, Math.min(0.55, au * 0.55), 9, dt); const c = _c.set(f.def.col); this.v.u.uAura.value.set(c.r, c.g, c.b, this.aura);
  }
  head() { return this.v.worldPos('Head'); }
  dispose() { this.prop?.removeFromParent(); Object.values(this.trails).forEach((t) => { t.mesh.removeFromParent(); t.mesh.geometry.dispose(); }); this.v.dispose(); }
}
const _c = new THREE.Color();
const limbs = (l: Limb): string[] => (l === 'haL' || l === 'elL' || l === 'shL' ? ['haL'] : l === 'haR' ? ['haR'] : l === 'hands' ? ['haL', 'haR'] : l === 'anL' ? ['anL'] : l === 'anR' || l === 'knR' ? ['anR'] : []);

/** Binds a World to the renderer. Reads the simulation, interpolates between ticks, and turns events into light and noise. */
export class FightScene {
  readonly group = new THREE.Group(); readonly fx = new Effects(); readonly dir: Director; actors: [Actor, Actor] | null = null; world!: World; private acc = 0; time = 0; onEvent: ((e: SimEvent) => void) | null = null; paused = false; private superT = 0; speed = 1; bars = 0;
  constructor(readonly eng: Engine, readonly stage: Stage) { this.dir = new Director(eng); eng.scene.add(this.group); this.group.add(this.fx.group); this.fx.onShake = (k, d) => this.dir.shake(k, d); eng.noReflect.push(this.fx.dim); }
  /** Loads models, then builds a fresh world. */
  async start(ids: [FighterDef, FighterDef], pals: [number, number], opts: ConstructorParameters<typeof World>[2]) {
    const [a, b] = await Promise.all([loadFighter(ids[0].id), loadFighter(ids[1].id)]); this.stop(); const ar = this.stage.arena!, va = new FighterView(a), vb = new FighterView(b); this.world = new World(ids, [va.metrics, vb.metrics], opts); this.fx.arena = ar; this.fx.p.density = this.eng.preset.particles; const amb = new THREE.Color(ar.rim).multiplyScalar(0.12).add(new THREE.Color(0.2, 0.2, 0.24)); this.fx.p.light(ar.key.color.clone().multiplyScalar(0.85), amb);
    this.actors = [new Actor(this.world.f[0], va, this.group, pals[0], ar.rim), new Actor(this.world.f[1], vb, this.group, pals[1], ar.rim)]; this.dir.reset(); if (opts?.skipIntro || opts?.training) { this.dir.set('fight'); this.dir.cut(); } this.acc = 0; this.group.visible = true; for (const q of this.actors) { q.pose(1, 0.016, 0, 0, 0, this.world); q.v.teleport(); } if (!this.eng.noReflect.includes(this.fx.dim)) this.eng.noReflect.push(this.fx.dim, this.fx.p.group);
  }
  stop() { this.actors?.forEach((a) => a.dispose()); this.actors = null; this.fx.clear(); const f = this.eng.fx; f.radial = f.chroma = f.flash = f.desat = f.dof = f.bars = 0; this.group.visible = false; this.superT = 0; }

  /** Advance by real time. `input` is sampled once per 60 Hz tick. */
  update(dt: number, input: () => [number, number]) {
    if (!this.actors) return; const w = this.world;
    if (!this.paused) { const rate = (w.slow > 0 ? 0.32 : 1) * this.speed; this.acc = Math.min(this.acc + dt * rate, 0.1); while (this.acc >= 1 / 60) { this.acc -= 1 / 60; const [a, b] = input(); w.step(a, b); this.actors[0].tick(); this.actors[1].tick(); for (const e of w.drain()) this.event(e); } }
    this.view(this.paused ? 0 : dt * (w.slow > 0 ? 0.4 : 1), dt, clamp(this.acc * 60, 0, 1));
  }
  /** Draw state for the current tick without advancing it. */
  view(dt: number, rdt: number, alpha: number) {
    const w = this.world, A = this.actors!, E = this.eng, ar = this.stage.arena!; this.time += dt; const wind = ar.wind * (0.35 + 0.2 * Math.sin(this.time * 0.9)); for (const a of A) a.pose(alpha, dt, this.time, wind, w.hitstop, w);
    const px = [A[0].x, A[1].x], py = [A[0].y, A[1].y]; if (w.phase === 'fight' && !w.cine && w.freeze <= 0) this.dir.set('fight'); this.dir.update(rdt, w, px, py, [A[0].head(), A[1].head()]);
    A.forEach((a, i) => { const j = a.joints, f = a.cur.f, B = ar.floor.uBlob.value, h = (y: number) => clamp(1 - y / 0.7, 0, 1); B[i * 2].set(a.x + j.anL[0] * f, j.anL[2], 0.17, 0.85 * h(j.anL[1] + a.y - 0.08)); B[i * 2 + 1].set(a.x + j.anR[0] * f, j.anR[2], 0.17, 0.85 * h(j.anR[1] + a.y - 0.08)); B[4 + i].set(a.x + j.pelvis[0] * f, j.pelvis[2], 0.5 + a.y * 0.1, 0.5 * clamp(1 - a.y / 2.6, 0.12, 1)); });
    // super freeze dims the arena; cinematics keep a softer version of it
    const sup = w.freeze > 0, cine = !!w.cine; this.superT = sup ? 1 : damp(this.superT, 0, 5, rdt); if (sup) this.fx.setDim(1, w.f[w.freezeWho].def.ult.col, 1); else if (cine) this.fx.setDim(0.62, w.f[w.cine!.who].def.ult.col, 0.45); else this.fx.setDim(0);
    this.fx.syncProjectiles(w.proj, alpha, dt); this.fx.update(dt, this.dir.x); this.bars = damp(this.bars, sup || cine || w.phase === 'intro' ? 0.075 : 0, 9, rdt); const F = E.fx; F.bars = this.bars; F.radial = damp(F.radial, sup ? 0.05 : 0, 8, rdt); F.chroma = damp(F.chroma, 0, 7, rdt); F.flash = damp(F.flash, 0, 13, rdt); F.desat = damp(F.desat, w.phase === 'ko' && w.slow > 0 ? 0.45 : 0, 7, rdt); F.dof = damp(F.dof, cine || sup || w.phase === 'intro' || w.phase === 'roundEnd' ? 0.65 : 0, 6, rdt); this.stage.update(this.time, dt, this.dir.x);
  }
  private event(e: SimEvent) {
    const w = this.world, A = this.actors!, F = this.eng.fx, D = this.dir; this.fx.handle(e);
    switch (e.k) {
      case 'hit': { const k = { light: 0.28, heavy: 0.62, special: 0.85, ultimate: 1.3 }[e.w] * (e.block ? 0.45 : 1); D.shake(k, e.dir); if (!e.block && e.w !== 'light') D.punch(k * (e.w === 'ultimate' ? 1 : 0.55)); A[1 - e.att].hit(e.w, e.block, e.col); if (!e.block && (e.w === 'special' || e.w === 'ultimate')) { F.chroma = 0.014 * k; F.radial = Math.max(F.radial, 0.045 * k); this.focusOn(e.x, e.y); } if (e.w === 'ultimate' && !e.block) { F.flash = 0.5; F.flashCol.set(e.col).lerp(new THREE.Color(1, 1, 1), 0.7); } if (!e.block && e.w !== 'light') this.stage.arena?.pulse?.(e.w === 'heavy' ? 0.3 : 0.7); break; }
      case 'parry': D.shake(0.5); D.punch(0.7); F.flash = 0.22; F.flashCol.set(0xcff4ff); break; case 'armor': A[e.who].hit('light', false, 0xffb840); D.shake(0.4); break; case 'land': if (e.s > 0.5) D.shake(0.14 * e.s); break;
      case 'super': D.set('super', e.who); D.cut(); F.flash = 0.35; F.flashCol.set(e.col); this.stage.arena?.pulse?.(1); break; case 'cine': if (!e.on) { D.set('fight'); } else { F.flash = 0.6; F.flashCol.set(0xffffff); } break;
      case 'beat': D.beat(e.cam, e.who); if (e.fx) { const v = w.f[1 - e.who]; const at = w.cine!.beats[w.cine!.i].at ?? 0, pose = !w.cine!.beats[w.cine!.i].dmg, a = w.f[e.who], id = e.fx; this.fx.after((at + (pose ? 14 : 0)) / 60, () => this.fx.named(id, pose ? a.x : v.x, 1.25, a.facing, 1.2, a.def.ult.col)); } break;
      case 'ko': D.set('ko', Math.max(0, e.who)); D.shake(1); F.flash = 0.75; F.flashCol.set(0xffffff); this.stage.arena?.pulse?.(1.4); break; case 'roundEnd': D.set('win', e.winner); break; case 'round': if (w.round > 1 || w.phase !== 'ready') D.cut(); D.set('fight'); break;
    }
    this.onEvent?.(e);
  }
  private focusOn(x: number, y: number) { _v.set(x, y, 0).project(this.eng.camera); this.eng.fx.cx = _v.x * 0.5 + 0.5; this.eng.fx.cy = _v.y * 0.5 + 0.5; }
}
void CH;
