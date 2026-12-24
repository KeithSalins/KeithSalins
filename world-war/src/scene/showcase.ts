import * as THREE from 'three';
import { solve } from '../anim/rigpose';
import { Fighter } from '../combat/fighter';
import type { FighterDef } from '../combat/types';
import { clamp, damp, lerp, smooth } from '../core/math';
import { palette } from '../data/fighters';
import type { Engine } from '../render/engine';
import { FighterView, loadFighter } from '../render/fighterView';
import type { Stage } from '../render/stage';

export interface Spot { x: number; z?: number; face: 1 | -1; yaw?: number }
interface Model { key: string; def: FighterDef; f: Fighter; v: FighterView; k: number; out: boolean; pose: string; poseT: number }
/** Menu-side presence of the roster: standing, breathing, posing on demand, with the same rig and cloth as in a fight. */
export class Showcase {
  readonly group = new THREE.Group(); slots: (Model | null)[] = []; private leaving: Model[] = []; private want: string[] = []; private acc = 0; private t = 0; spots: Spot[] = []; active = false;
  cam = { p: new THREE.Vector3(0, 1.3, 6), l: new THREE.Vector3(0, 1.1, 0), fov: 30 }; private cur = { p: new THREE.Vector3(0, 1.3, 6), l: new THREE.Vector3(0, 1.1, 0), fov: 30 }; drift = 1; rate = 3.2; spin = 0;
  onReady: ((slot: number) => void) | null = null;
  constructor(readonly eng: Engine, readonly stage: Stage) { eng.scene.add(this.group); this.group.visible = false; }
  open(spots: Spot[], cam?: Partial<Showcase['cam']>, cut = true) { this.spots = spots; this.active = true; this.group.visible = true; if (cam) Object.assign(this.cam, cam); if (cut) { this.cur.p.copy(this.cam.p); this.cur.l.copy(this.cam.l); this.cur.fov = this.cam.fov; } const f = this.eng.fx; f.bars = f.radial = f.chroma = f.flash = f.desat = 0; f.cx = f.cy = 0.5; }
  look(p: [number, number, number], l: [number, number, number], fov = this.cam.fov) { this.cam.p.set(...p); this.cam.l.set(...l); this.cam.fov = fov; }
  close() { this.active = false; this.group.visible = false; for (const m of [...this.slots, ...this.leaving]) m?.v.dispose(); this.slots = []; this.leaving = []; this.want = []; }
  /** Put a fighter in a slot. Requests that are overtaken while loading are dropped. */
  async set(slot: number, def: FighterDef | null, pal = 0, o: { locked?: boolean; pose?: string } = {}) {
    const key = def ? `${def.id}:${o.locked ? 'x' : ''}` : ''; if (this.want[slot] === key) { const m = this.slots[slot]; if (m && def) this.paint(m, pal, !!o.locked); return; } this.want[slot] = key; const old = this.slots[slot]; if (!def) { if (old) { old.out = true; this.leaving.push(old); this.slots[slot] = null; } return; }
    const a = await loadFighter(def.id).catch(() => null); if (!a || this.want[slot] !== key || !this.active) return; const prev = this.slots[slot]; if (prev) { prev.out = true; this.leaving.push(prev); }
    const v = new FighterView(a), f = new Fighter(slot, def, v.metrics, () => {}), s = this.spots[slot] ?? { x: 0, face: 1 }; f.facing = s.face; f.x = 0; const m: Model = { key, def, f, v, k: 0, out: false, pose: '', poseT: 0 }; this.paint(m, pal, !!o.locked); v.u.uRim.value.set(this.stage.arena?.rim ?? 0xffb070).multiplyScalar(0.55); this.slots[slot] = m; this.group.add(v.group); f.animate(); this.apply(m, s, 1 / 60); v.teleport(); for (let i = 0; i < 24; i++) v.simulate(1 / 60, 0); if (o.pose) this.pose(slot, o.pose); this.onReady?.(slot);
  }
  private paint(m: Model, pal: number, locked: boolean) { const c = palette(m.def, pal), u = m.v.u; u.uZoneA.value.setRGB(...c[0]); u.uZoneB.value.setRGB(...c[1]); u.uZoneC.value.setRGB(...c[2]); u.uSil.value = locked ? 1 : 0; }
  /** Signature pose for a moment, then back to stance. `hold` 0 keeps it. */
  pose(slot: number, clip: string, hold = 110) { const m = this.slots[slot]; if (!m) return; m.pose = clip; m.poseT = hold; m.f.cineClip = clip; m.f.set(clip === m.def.lose ? 'lose' : 'win', 0, 12); }
  private tick(m: Model) { const f = m.f; f.t++; if (m.pose && m.poseT > 0 && f.t > m.poseT) { m.pose = ''; f.set('idle', 0, 20); } f.animate(); }
  private apply(m: Model, s: Spot, dt: number) {
    const f = m.f, j = solve(f.pose, m.v.metrics), y = m.out ? 0 : 0; m.v.apply(j, f.pose, 0, y, 0, s.face); m.v.group.position.set(s.x, 0, s.z ?? 0); m.v.group.rotation.y = (s.yaw ?? 0) + (this.spots.length === 1 ? this.spin : 0);
    m.v.expr = m.pose ? (m.pose === m.def.lose ? { pain: 0.4, blink: 0.3 } : { smile: 0.55, smirk: 0.3 }) : { smirk: 0.3, angry: 0.15 }; void dt;
  }
  update(dt: number) {
    if (!this.active) return; this.t += dt; this.acc = Math.min(0.1, this.acc + dt); let n = 0; while (this.acc >= 1 / 60) { this.acc -= 1 / 60; n++; } const E = this.eng, ar = this.stage.arena;
    const each = (m: Model, i: number) => { for (let q = 0; q < n; q++) this.tick(m); const s = this.spots[i] ?? this.spots[0]; this.apply(m, s, dt); m.v.simulate(dt, 0.4 + Math.sin(this.t) * 0.3); m.v.commit(dt, this.t); m.k = clamp(m.k + (m.out ? -dt * 6 : dt * 4), 0, 1); const e = smooth(m.k); m.v.group.position.x = s.x + (1 - e) * (m.out ? 0.5 : -0.7) * s.face * (s.x === 0 ? 1 : 1) * (m.out ? -1 : 1); m.v.u.uFlash.value.set(1, 0.72, 0.4, m.out ? 0 : (1 - e) * 0.8); m.v.group.visible = m.k > 0.02 || !m.out; };
    this.slots.forEach((m, i) => { if (m) each(m, i); }); this.leaving = this.leaving.filter((m) => { each(m, m.f.idx); m.v.group.visible = false; if (m.k <= 0 || true) { m.v.dispose(); return false; } return true; });
    const c = this.cur, k = 1 - Math.exp(-this.rate * dt); c.p.lerp(this.cam.p, k); c.l.lerp(this.cam.l, k); c.fov = lerp(c.fov, this.cam.fov, k); const cam = E.camera, d = this.drift; cam.position.set(c.p.x + Math.sin(this.t * 0.17) * 0.16 * d, c.p.y + Math.sin(this.t * 0.23 + 1) * 0.05 * d, c.p.z + Math.cos(this.t * 0.13) * 0.1 * d); cam.lookAt(c.l); cam.fov = cam.aspect < 1.777 ? (Math.atan((Math.tan((c.fov * Math.PI) / 360) * 1.777) / cam.aspect) * 360) / Math.PI : c.fov; cam.updateProjectionMatrix(); E.fx.focus = damp(E.fx.focus, cam.position.distanceTo(c.l), 5, dt); E.fx.flash = damp(E.fx.flash, 0, 6, dt); E.fx.bars = damp(E.fx.bars, 0, 6, dt); E.fx.desat = damp(E.fx.desat, 0, 6, dt); E.fx.dof = 0;
    if (ar) { const B = ar.floor.uBlob.value; for (let i = 0; i < B.length; i++) B[i].set(0, 0, 0.1, 0); this.slots.forEach((m, i) => { if (!m || i > 1) return; const s = this.spots[i], j = m.f.joints ?? null; void j; const p = (b: string) => m.v.group.localToWorld(m.v.worldPos(b).clone()); const a = p('L_Foot'), z = p('R_Foot'); B[i * 2].set(a.x, a.z, 0.17, 0.85); B[i * 2 + 1].set(z.x, z.z, 0.17, 0.85); if (B[4 + i]) B[4 + i].set(s.x, s.z ?? 0, 0.55, 0.35); }); }
    this.stage.update(this.t, dt, c.p.x * 0.3);
  }
}
