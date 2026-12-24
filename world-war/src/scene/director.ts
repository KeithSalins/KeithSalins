import * as THREE from 'three';
import { STAGE } from '../combat/fighter';
import type { World } from '../combat/world';
import { clamp, damp, lerp, smooth } from '../core/math';
import type { Engine } from '../render/engine';

interface Shot { p: THREE.Vector3; l: THREE.Vector3; fov: number; roll?: number }
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Cinematic camera. Frames both fighters by default, then cuts, pushes and shakes on cue. */
export class Director {
  private cur: Shot = { p: V(0, 1.3, 6.8), l: V(0, 1.12, 0), fov: 27 }; private shakeK = 0; private kick = V(); private kv = V(); private zoom = 0; private t = 0; private beatT = 0; private beatCam = ''; private who = 0; private mode: 'fight' | 'cine' | 'super' | 'intro' | 'ko' | 'win' | 'free' = 'intro'; private mt = 0; private side = 1;
  shakeScale = 1; free: Shot | null = null;
  constructor(readonly eng: Engine) {}
  get x() { return this.cur.p.x; }
  set(mode: Director['mode'], who = 0) { if (this.mode !== mode || who !== this.who) { this.mode = mode; this.who = who; this.mt = 0; } }
  beat(cam: string, who: number) { this.beatCam = cam; this.beatT = 0; this.who = who; this.mode = 'cine'; this.side = Math.random() < 0.5 ? 1 : -1; this.snap = cam !== 'side'; }
  private snap = false;
  shake(k: number, dir = 0) { this.shakeK = Math.min(1.4, Math.max(this.shakeK, k)); if (dir) this.kv.x += dir * k * 0.9; }
  punch(k: number) { this.zoom = Math.max(this.zoom, k); }
  cut() { this.snap = true; }

  /** Framing that keeps fighters at 55 to 65 percent of screen height and both of them on screen. */
  private frame(w: World, px: number[], py: number[]): Shot {
    const asp = this.eng.camera.aspect, sep = Math.abs(px[0] - px[1]), fov = 27, tan = Math.tan((fov * Math.PI) / 360), needW = (sep + 1.75) / (2 * tan * asp), z = clamp(Math.max(5.95, needW), 5.95, asp < 1.5 ? 11 : 7.7), half = z * tan * asp, mx = (px[0] + px[1]) / 2, x = clamp(mx, -(STAGE + 0.9) + half * 0.82, STAGE + 0.9 - half * 0.82), up = Math.max(py[0], py[1]); void w;
    const ly = 1.1 + up * 0.32 + (z - 5.95) * 0.05; return { p: V(x, ly + 0.2, z), l: V(x + (mx - x) * 0.1, ly, 0), fov };
  }
  private cineShot(a: { x: number; y: number }, b: { x: number; y: number }, dir: number): Shot {
    const m = (a.x + b.x) / 2, t = this.beatT, up = Math.max(a.y, b.y), s = this.side;
    switch (this.beatCam) {
      case 'low': return { p: V(m - dir * (1.3 - t * 0.3), 0.32, 3.1), l: V(m + dir * 0.1, 1.25 + up * 0.5, 0), fov: 34, roll: 0.05 * dir }; case 'close': return { p: V(m + dir * (0.35 + t * 0.4), 1.5 + up * 0.4, 2.5), l: V(m, 1.32 + up * 0.6, 0), fov: 30, roll: -0.04 * dir };
      case 'side': return { p: V(m, 1.25, 4.5 - t * 0.5), l: V(m, 1.12 + up * 0.4, 0), fov: 28 }; case 'orbit': { const q = lerp(-0.85, 0.65, smooth(Math.min(1, t * 1.4))) * s; return { p: V(m + Math.sin(q) * 3.4, 1.15, Math.cos(q) * 3.4), l: V(m, 1.15 + up * 0.5, 0), fov: 31 }; }
      case 'face': return { p: V(a.x + dir * (1.15 - t * 0.14), 1.62, 1.35), l: V(a.x + dir * 0.02, 1.54, 0), fov: 27 }; case 'high': return { p: V(m - dir * 1.1, 2.9 + t * 0.2, 2.9), l: V(m + dir * 0.1, 0.95 + up * 0.5, 0), fov: 34, roll: 0.06 * dir };
      case 'hero': return { p: V(a.x + dir * (1.5 - t * 0.5), 0.35, 2.7), l: V(a.x + dir * 0.3, 1.4 + up * 0.3, 0), fov: 36, roll: -0.06 * dir }; case 'impact': default: return { p: V(m + dir * 0.35, 0.95 + t * 0.2, 4.4 + t * 0.9), l: V(m + dir * 0.2, 1.05 + up * 0.4, 0), fov: 34 };
    }
  }
  update(dt: number, w: World, px: number[], py: number[], heads: THREE.Vector3[]) {
    this.t += dt; this.mt += dt; this.beatT += dt; const F = this.frame(w, px, py); let g = F, rate = 7, a: number = this.who; const f = w.f;
    switch (this.mode) {
      case 'cine': g = this.cineShot({ x: px[a], y: py[a] }, { x: px[1 - a], y: py[1 - a] }, w.cine?.dir ?? f[a].facing); rate = 16; break;
      case 'super': { const d = f[a].facing, h = heads[a]; g = { p: V(h.x + d * (1.0 - this.mt * 0.18), h.y - 0.06, 1.55 - this.mt * 0.25), l: V(h.x + d * 0.03, h.y - 0.02, 0), fov: 27, roll: d * 0.05 }; rate = 26; break; }
      case 'intro': { const T = w.pt / 60 + this.mt * 0; a = T < 1.72 ? 0 : 1; if (T > 3.15) { g = F; rate = 5; break; } const d = f[a].facing, h = heads[a], k = smooth(clamp((T - a * 1.72) / 1.7, 0, 1)); g = { p: V(h.x + d * lerp(1.7, 1.15, k), lerp(0.75, h.y - 0.02, k), lerp(3.1, 2.15, k)), l: V(h.x + d * lerp(0.3, 0.12, k), lerp(0.95, h.y - 0.1, k), 0), fov: 29, roll: d * lerp(0.05, 0, k) }; rate = 60; if (this.lastA !== a) { this.snap = true; this.lastA = a; } break; }
      case 'ko': { const v = 1 - a, k = smooth(clamp(this.mt / 0.5, 0, 1)), x = lerp(px[v], px[a], 0.42), z = Math.max(4.3, (Math.abs(px[0] - px[1]) + 1.5) / (2 * Math.tan((28 * Math.PI) / 360) * Math.min(1.78, this.eng.camera.aspect))); g = { p: V(lerp(F.p.x, x, k), lerp(F.p.y, 0.95 + py[v] * 0.5, k), lerp(F.p.z, z, k)), l: V(lerp(F.l.x, x, k), lerp(F.l.y, 1.0 + py[v] * 0.6, k), 0), fov: 28, roll: f[a].facing * 0.03 * k }; rate = 7; break; }
      case 'win': { const d = f[a].facing, h = heads[a], k = smooth(clamp(this.mt / 2.6, 0, 1)); g = { p: V(h.x + d * lerp(2.0, 0.9, k), lerp(0.55, 1.15, k), lerp(3.9, 3.0, k)), l: V(h.x + d * 0.1, lerp(1.15, 1.32, k), 0), fov: 31, roll: -d * 0.04 * (1 - k) }; rate = 4.5; break; }
      case 'free': if (this.free) { g = this.free; rate = 5; } break;
    }
    const c = this.cur; if (this.snap) { c.p.copy(g.p); c.l.copy(g.l); c.fov = g.fov; c.roll = g.roll ?? 0; this.snap = false; }
    else { const k = 1 - Math.exp(-rate * dt); c.p.lerp(g.p, k); c.l.lerp(g.l, k); c.fov = lerp(c.fov, g.fov, k); c.roll = lerp(c.roll ?? 0, g.roll ?? 0, k); }
    this.zoom = damp(this.zoom, 0, 6.5, dt); this.shakeK = damp(this.shakeK, 0, 7, dt); this.kv.addScaledVector(this.kick, -190 * dt); this.kv.multiplyScalar(Math.exp(-13 * dt)); this.kick.addScaledVector(this.kv, dt);
    const s = this.shakeK * this.shakeK * 0.11 * this.shakeScale, t = this.t, n = (o: number) => Math.sin(t * 61 + o) * 0.6 + Math.sin(t * 97 + o * 2.3) * 0.4, cam = this.eng.camera, d = c.p.distanceTo(c.l);
    cam.position.copy(c.p); cam.position.x += n(1) * s + this.kick.x * 0.22 * this.shakeScale; cam.position.y = Math.max(0.12, cam.position.y + n(4) * s); const l = c.l.clone(); l.x += n(7) * s * 0.6; l.y += n(9) * s * 0.6; cam.position.lerp(l, clamp(this.zoom * 0.2, 0, 0.35)); cam.lookAt(l); cam.rotateZ((c.roll ?? 0) + n(12) * s * 0.12); if (Math.abs(cam.fov - c.fov) > 0.001) { cam.fov = c.fov; cam.updateProjectionMatrix(); } this.eng.fx.focus = d; cam.updateMatrixWorld();
  }
  private lastA = -1;
  reset() { this.mode = 'intro'; this.lastA = -1; this.snap = true; this.shakeK = this.zoom = 0; this.kick.set(0, 0, 0); this.kv.set(0, 0, 0); }
}
