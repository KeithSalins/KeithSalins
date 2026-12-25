import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Joints, Metrics, Pose } from '../anim/rigpose';
import { CH, limb } from '../anim/rigpose';
import { DEG, M3, V3, lerp } from '../core/math';
import { fighterMaterial, FighterUniforms, makeUniforms } from './materials';
import type { DetailKind } from './detail';

interface Chain { bones: string[]; tip: V3; stiff: number; kind: string }
export interface FighterAsset { gltf: any; tex: Record<string, THREE.Texture>; meta: { metrics: Metrics; secondary: Chain[]; height: number } }

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const texLoader = new THREE.TextureLoader();
export const ASSETS = `${import.meta.env?.BASE_URL ?? '/'}assets/`;
let hairTex: THREE.Texture | null = null, hairVol: THREE.Texture | null = null;
export async function loadTex(url: string, srgb = true): Promise<THREE.Texture> {
  const t = await texLoader.loadAsync(url);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t;
}
/** `npm run build:embedded` ships models as text glTF, for hosts that refuse .glb files. */
const EMBEDDED = import.meta.env?.MODE === 'embedded';
async function loadEmbedded(url: string) {
  const res = await fetch(url); if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const json = await res.json(), text = atob(json.buffers[0].uri.split(',')[1]), bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  const blob = URL.createObjectURL(new Blob([bytes])); json.buffers[0].uri = blob;
  try { return await loader.parseAsync(json, ''); } finally { URL.revokeObjectURL(blob); }
}
const assetCache = new Map<string, Promise<FighterAsset>>();
export function loadFighter(id: string): Promise<FighterAsset> {
  let p = assetCache.get(id);
  if (!p) {
    p = (async () => {
      const b = `${ASSETS}fighters/${id}/`;
      const gltf: any = EMBEDDED ? await loadEmbedded(`${b}model.json`) : await loader.loadAsync(`${b}model.glb`);
      const extras = gltf.parser.json.extras, names = ['body_color', 'body_normal', 'body_orm', 'body_zone', 'head_color', 'head_normal', 'head_orm'];
      if (gltf.parser.json.materials.some((m: any) => m.name === 'opac')) names.push('opac');
      const tex: Record<string, THREE.Texture> = {};
      await Promise.all(names.map(async (n) => { const t = await loadTex(`${b}${n}.webp`, n.endsWith('color') || n === 'opac'); t.flipY = false; tex[n] = t; }));
      if (!hairTex) { hairTex = await loadTex(`${ASSETS}fighters/hair.webp`); hairTex.flipY = false; hairTex.wrapS = hairTex.wrapT = THREE.RepeatWrapping; hairVol = await loadTex(`${ASSETS}fighters/hairvol.webp`); hairVol.flipY = false; hairVol.wrapS = hairVol.wrapT = THREE.RepeatWrapping; hairVol.repeat.set(2, 1); }
      return { gltf, tex, meta: extras };
    })();
    p.catch(() => assetCache.delete(id));
    assetCache.set(id, p);
  }
  return p;
}
export function evictFighters(keep: string[]) {
  for (const [id, p] of assetCache) if (!keep.includes(id)) {
    assetCache.delete(id);
    p.then((a) => { Object.values(a.tex).forEach((t) => t.dispose()); a.gltf.scene.traverse((o: any) => o.geometry?.dispose()); }).catch(() => {});
  }
}

/** Largest bend per cloth joint, radians. */
const LIMIT: Record<string, number> = { cape: 0.36, skirt: 0.30, hem: 0.24, tie: 0.62 };
const DETAIL: Record<string, [DetailKind, number, number]> = { // kind, repeats per UV unit (metres), strength
  wool: ['wool', 14, 0.7], cotton: ['cotton', 12, 0.6], silk: ['silk', 6, 0.5], leather: ['leather', 9, 0.8], metal: ['metal', 5, 0.45], fur: ['fur', 9, 1.6], rubber: ['skin', 10, 0.3], glow: ['silk', 2, 0], skin: ['skin', 20, 0.4], glass: ['silk', 1, 0],
};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const basisQ = (out: THREE.Quaternion, dir: THREE.Vector3, hint: THREE.Vector3) => { // z = dir, y ~ hint
  const y = _b.copy(hint).addScaledVector(dir, -hint.dot(dir)).normalize(), x = _c.crossVectors(y, dir);
  return out.setFromRotationMatrix(_m.makeBasis(x, y, dir));
};

/** One skinned fighter on screen. Takes solved joints from the simulation and drives the skeleton, cloth chains and face. */
export class FighterView {
  readonly group = new THREE.Group();
  readonly u: FighterUniforms = makeUniforms();
  readonly bones: Record<string, THREE.Bone> = {};
  readonly rest: Record<string, THREE.Vector3> = {};
  private wq: Record<string, THREE.Quaternion> = {};
  private wp: Record<string, THREE.Vector3> = {};
  private order: string[] = [];
  private parent: Record<string, string | null> = {};
  private head: THREE.Mesh | null = null;
  private bindInv: Record<string, THREE.Quaternion> = {};
  private fingers: { b: string; axis: THREE.Vector3; amt: number }[][] = [[], []];
  private chains: { c: Chain; rest: THREE.Vector3[]; pos: THREE.Vector3[]; prev: THREE.Vector3[]; len: number[]; rad: number[]; root: string }[] = [];
  private acc = 0;
  materials: THREE.MeshStandardMaterial[] = [];
  expr: Record<string, number> = {};
  private exprNow: Record<string, number> = {};
  blinkT = 2;
  facing = 1;
  readonly metrics: Metrics;
  readonly height: number;

  constructor(readonly asset: FighterAsset) {
    this.metrics = asset.meta.metrics; this.height = asset.meta.height;
    const src = asset.gltf.scene as THREE.Object3D, T = asset.tex, u = this.u;
    // Clone the skeleton so two players can pick the same fighter.
    const root = cloneSkinned(src); this.group.add(root);
    root.traverse((o: any) => {
      if (o.isBone) { this.bones[o.name] = o; this.rest[o.name] = o.position.clone(); this.order.push(o.name); this.parent[o.name] = o.parent?.isBone ? o.parent.name : null; }
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        const src = o.material as THREE.MeshStandardMaterial, n = src.name, ex = src.userData;
        let m: THREE.MeshStandardMaterial;
        if (n === 'body') m = fighterMaterial(u, { kind: 'body', map: T.body_color, normalMap: T.body_normal, orm: T.body_orm, zones: T.body_zone, detail: 'wool', detailScale: 26, detailAmt: 0.55 });
        else if (n === 'head') { m = fighterMaterial(u, { kind: 'head', map: T.head_color, normalMap: T.head_normal, orm: T.head_orm }); this.head = o; }
        else if (n === 'opac') { m = fighterMaterial(u, { kind: 'opac', map: T.opac, roughness: 0.5 }); }
        else if (n.startsWith('hair')) m = fighterMaterial(u, { kind: 'hair', map: n.startsWith('hair_card') ? hairTex : hairVol, color: src.color.clone().multiplyScalar(1.5), roughness: 0.52, card: n.startsWith('hair_card') });
        else {
          const d = DETAIL[ex.detail] ?? DETAIL.cotton;
          m = fighterMaterial(u, { kind: 'trim', color: src.color.clone(), roughness: src.roughness, metalness: src.metalness, detail: d[0], detailScale: d[1], detailAmt: d[2], zone: ex.zone, glow: ex.glow });
          if (ex.detail === 'glass') { m.transparent = true; m.opacity = 0.25; m.depthWrite = false; }
        }
        o.material = m; this.materials.push(m);
        if (o.morphTargetInfluences && !this.head) this.head = o;
      }
    });
    for (const b of this.order) {
      this.wq[b] = new THREE.Quaternion(); const p = this.parent[b];
      this.wp[b] = this.rest[b].clone(); if (p) this.wp[b].add(this.wp[p]);
    }
    const P = (n: string) => this.wp[n].clone();
    for (const s of ['L', 'R']) {
      const seg = (n: string, c: string, hint: THREE.Vector3) => { this.bindInv[n] = basisQ(new THREE.Quaternion(), P(c).sub(P(n)).normalize(), hint).invert(); };
      const back = new THREE.Vector3(0, 0, -1), fwd = new THREE.Vector3(0, 0, 1), up = new THREE.Vector3(0, 1, 0);
      seg(`${s}_Clavicle`, `${s}_UpperArm`, up); seg(`${s}_UpperArm`, `${s}_Forearm`, back); seg(`${s}_Forearm`, `${s}_Hand`, back);
      seg(`${s}_Thigh`, `${s}_Calf`, fwd); seg(`${s}_Calf`, `${s}_Foot`, fwd);
      const across = P(`${s}_Finger4`).sub(P(`${s}_Finger1`)).normalize().multiplyScalar(s === 'L' ? 1 : -1), k = s === 'L' ? 0 : 1;
      for (let f = 1; f < 5; f++) for (let j = 0; j < 3; j++) this.fingers[k].push({ b: `${s}_Finger${f}${j || ''}`, axis: across.clone(), amt: [78, 98, 62][j] });
      const pal = P(`${s}_Finger2`).sub(P(`${s}_Hand`)).normalize(); const ta = new THREE.Vector3().crossVectors(across, pal).normalize();
      for (let j = 0; j < 3; j++) this.fingers[k].push({ b: `${s}_Finger0${j || ''}`, axis: across.clone().multiplyScalar(0.55).add(pal.clone().multiplyScalar(-0.75 * (s === 'L' ? 1 : -1))).add(ta.clone().multiplyScalar(0)).normalize(), amt: [26, 42, 50][j] });
    }
    for (const c of asset.meta.secondary) {
      const rest = c.bones.map((b, i) => (i + 1 < c.bones.length ? this.rest[c.bones[i + 1]].clone() : new THREE.Vector3(...c.tip)));
      const pos = c.bones.map((b, i) => P(b).add(rest[i]));
      this.chains.push({ c, rest, pos, prev: pos.map((p) => p.clone()), len: rest.map((r) => r.length()), rad: pos.map((p) => this.capDist(p, this.wp.Pelvis, this.wp.Spine2) * 0.985), root: this.parent[c.bones[0]]! });
    }
  }

  private frameQ(out: THREE.Quaternion, m: M3) { // rig frame (x fwd, y up) -> world rotation of a model that faces +Z
    const f = _a.set(m[0][0] * this.facing, m[0][1], m[0][2]), u = _b.set(m[1][0] * this.facing, m[1][1], m[1][2]), x = _c.crossVectors(u, f);
    return out.setFromRotationMatrix(_m.makeBasis(x, u, f));
  }
  private place(b: string) { const p = this.parent[b]; if (p) this.wp[b].copy(this.rest[b]).applyQuaternion(this.wq[p]).add(this.wp[p]); }
  private toW(v: V3, rx: number): V3 { return [v[0] * this.facing + rx, v[1], v[2]]; }

  /** Drive the whole body from one solved pose. x is the root position on the fight plane. */
  apply(j: Joints, q: Pose, x: number, y: number, z: number, facing: number) {
    this.facing = facing; const W = this.wq, P = this.wp;
    const off = (v: V3): V3 => { const w = this.toW(v, x); w[1] += y; w[2] += z; return w; };
    P.Pelvis.set(...off(j.pelvis)); this.frameQ(W.Pelvis, j.pelvisR); const chest = this.frameQ(new THREE.Quaternion(), j.chestR);
    const sp: [string, number][] = [['Spine', 0.25], ['Spine1', 0.62], ['Spine2', 1]];
    for (const [b, t] of sp) { this.place(b); W[b].copy(W.Pelvis).slerp(chest, t); }
    const headQ = this.frameQ(new THREE.Quaternion(), j.headR);
    this.place('Neck'); W.Neck.copy(chest).slerp(headQ, 0.45); this.place('Head'); W.Head.copy(headQ);
    const lead = facing > 0 ? 'L' : 'R', rear = facing > 0 ? 'R' : 'L';
    this.arm(lead, off(j.shL), off(j.elL), off(j.haL), q[CH.Lr], q[CH.Lw], q[CH.Lf]);
    this.arm(rear, off(j.shR), off(j.elR), off(j.haR), q[CH.Rr], q[CH.Rw], q[CH.Rf]);
    this.leg(lead, off(j.hiL), off(j.knL), off(j.anL), q[CH.lp], q[CH.ly], j.pelvisR, q[CH.fs]);
    this.leg(rear, off(j.hiR), off(j.knR), off(j.anR), q[CH.rp], q[CH.ry], j.pelvisR, q[CH.fs]);
  }
  private arm(s: string, sh: V3, el: V3, ha: V3, roll: number, wrist: number, fist: number) {
    const W = this.wq, P = this.wp, cl = `${s}_Clavicle`, ua = `${s}_UpperArm`, fa = `${s}_Forearm`, h = `${s}_Hand`;
    this.place(cl); const d = new THREE.Vector3(...sh).sub(P[cl]).normalize(); const up = new THREE.Vector3(0, 1, 0).applyQuaternion(W.Spine2);
    basisQ(W[cl], d, up).multiply(this.bindInv[cl]); this.place(ua);
    const o = P[ua], pole = new THREE.Vector3(...el).sub(_a.set((sh[0] + ha[0]) / 2, (sh[1] + ha[1]) / 2, (sh[2] + ha[2]) / 2)); if (pole.lengthSq() < 1e-6) pole.set(0, -1, 0);
    const [e2, h2] = limb([o.x, o.y, o.z], ha, this.rest[fa].length(), this.rest[h].length(), [pole.x, pole.y, pole.z]);
    const E = new THREE.Vector3(...e2), Hn = new THREE.Vector3(...h2), d1 = E.clone().sub(o).normalize(), d2 = Hn.clone().sub(E).normalize(), dir = Hn.clone().sub(o).normalize();
    const hint = pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    basisQ(W[ua], d1, hint).multiply(this.bindInv[ua]); this.place(fa);
    basisQ(W[fa], d2, hint).multiply(this.bindInv[fa]);
    const sg = (s === 'L' ? 1 : -1), tw = _q.setFromAxisAngle(d2, roll * DEG * sg * 0.55); W[fa].premultiply(tw); this.place(h);
    W[h].copy(W[fa]).premultiply(tw); const k = s === 'L' ? 0 : 1, ax = _a.copy(this.fingers[k][0].axis).applyQuaternion(W[h]).normalize();
    W[h].premultiply(_q2.setFromAxisAngle(ax, wrist * DEG * 1));
    for (const f of this.fingers[k]) { this.place(f.b); W[f.b].copy(W[this.parent[f.b]!]).multiply(_q.setFromAxisAngle(f.axis, f.amt * DEG * (0.12 + 0.88 * fist) * sg)); }
  }
  private leg(s: string, hi: V3, kn: V3, an: V3, pitch: number, yaw: number, pr: M3, loc: number) {
    const W = this.wq, P = this.wp, t = `${s}_Thigh`, c = `${s}_Calf`, f = `${s}_Foot`, toe = `${s}_Toe0`; this.place(t); const o = P[t];
    const pole = new THREE.Vector3(...kn).sub(_a.set((hi[0] + an[0]) / 2, (hi[1] + an[1]) / 2, (hi[2] + an[2]) / 2));
    const [k2, a2] = limb([o.x, o.y, o.z], an, this.rest[c].length(), this.rest[f].length(), [pole.x, pole.y, pole.z]);
    const K = new THREE.Vector3(...k2), A = new THREE.Vector3(...a2), d1 = K.clone().sub(o).normalize(), d2 = A.clone().sub(K).normalize(), dir = A.clone().sub(o).normalize(), hint = pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    basisQ(W[t], d1, hint).multiply(this.bindInv[t]); this.place(c); basisQ(W[c], d2, hint).multiply(this.bindInv[c]); this.place(f);
    // planted feet are oriented in the world; airborne feet follow the shin
    const cy = Math.cos(yaw * DEG), sy = Math.sin(yaw * DEG), cp = Math.cos(pitch * DEG), sp = Math.sin(pitch * DEG);
    const fwd = new THREE.Vector3(cy * cp * this.facing, sp, sy * cp), upv = new THREE.Vector3(-cy * sp * this.facing, cp, -sy * sp);
    const world = _q.setFromRotationMatrix(_m.makeBasis(new THREE.Vector3().crossVectors(upv, fwd), upv, fwd));
    if (loc > 0) { const shin = _q2.copy(W[c]).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (25 - pitch) * DEG)); world.slerp(shin, loc); }
    W[f].copy(world); this.place(toe); W[toe].copy(world); if (pitch < -8 && loc < 0.5) W[toe].multiply(_q2.setFromAxisAngle(_a.set(1, 0, 0), Math.max(-50, pitch) * DEG * 0.8));
  }

  /** Cloth chains: verlet with rest-shape stiffness, stepped at a fixed 120 Hz so it behaves at any frame rate. */
  simulate(dt: number, wind = 0) {
    this.acc = Math.min(this.acc + dt, 0.05); const h = 1 / 120;
    while (this.acc >= h) { this.acc -= h; for (const c of this.chains) this.stepChain(c, h, wind); }
    for (const c of this.chains) {
      for (let i = 0; i < c.c.bones.length; i++) {
        const b = c.c.bones[i]; this.place(b); const pq = this.wq[this.parent[b]!];
        const rd = _a.copy(c.rest[i]).applyQuaternion(pq).normalize(), sd = _b.copy(c.pos[i]).sub(this.wp[b]).normalize();
        this.wq[b].copy(pq).premultiply(_q.setFromUnitVectors(rd, sd));
      }
    }
  }
  private stepChain(c: FighterView['chains'][0], h: number, wind: number) {
    let base = this.wp[c.c.bones[0]].copy(this.rest[c.c.bones[0]]).applyQuaternion(this.wq[c.root]).add(this.wp[c.root]); const pq = _q.copy(this.wq[c.root]);
    const t = performance.now() * 0.001, W = this.wp; if (c.c.kind === 'tie') wind *= 0.35;
    for (let i = 0; i < c.pos.length; i++) {
      const p = c.pos[i], pr = c.prev[i], vx = (p.x - pr.x) * 0.962, vy = (p.y - pr.y) * 0.962, vz = (p.z - pr.z) * 0.962; pr.copy(p);
      p.x += vx + wind * h * h * (3 + 2 * Math.sin(t * 2.1 + p.y * 3)); p.y += vy - 9.8 * h * h; p.z += vz + wind * h * h * Math.sin(t * 1.3 + i) * 1.5;
      const goal = _a.copy(c.rest[i]).applyQuaternion(pq).add(base); const st = c.c.kind === 'tie' ? 0.16 / (1 + i * 0.25) : c.c.stiff * (c.c.stiff > 0.4 ? 0.22 : 0.10) / (1 + i * 0.35); p.lerp(goal, st);
      if (c.c.kind !== 'tie' && c.c.kind !== 'hem') { // keep capes and skirts off the legs and back
        for (const s of ['L', 'R']) this.push(p, W[`${s}_Thigh`], W[`${s}_Calf`], 0.115 * this.metrics.bulk); this.push(p, W.Pelvis, W.Spine2, 0.17 * this.metrics.bulk);
        for (const s of ['L', 'R']) this.push(p, W[`${s}_Calf`], W[`${s}_Foot`], 0.085);
      } else if (c.c.kind === 'hem') for (const s of ['L', 'R']) this.push(p, W[`${s}_Thigh`], W[`${s}_Calf`], 0.105 * this.metrics.bulk);
      else this.push(p, W.Pelvis, W.Spine2, c.rad[i]);
      if (p.y < 0.02) p.y = 0.02;
      const d = _b.copy(p).sub(base).normalize(); const g = _a.copy(c.rest[i]).applyQuaternion(pq).normalize(), cos = d.dot(g), lim = LIMIT[c.c.kind] ?? 0.42; // heavy cloth bends only so far per joint, so nothing ever flies like paper
      if (cos < Math.cos(lim)) { d.addScaledVector(g, -cos); if (d.lengthSq() < 1e-8) d.set(0, 0, 1); d.normalize().multiplyScalar(Math.sin(lim)).addScaledVector(g, Math.cos(lim)); }
      p.copy(base).addScaledVector(d, c.len[i]); if (i === 0 || c.c.kind !== 'tie') { const vx2 = p.x - pr.x, vy2 = p.y - pr.y, vz2 = p.z - pr.z, sp = Math.hypot(vx2, vy2, vz2), mx = 9 * h; if (sp > mx) { const k = 1 - mx / sp; pr.x += vx2 * k; pr.y += vy2 * k; pr.z += vz2 * k; } }
      _q2.setFromUnitVectors(_a.copy(c.rest[i]).applyQuaternion(pq).normalize(), _b.copy(p).sub(base).normalize()); pq.premultiply(_q2); base = p;
    }
  }
  private push(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, r: number) {
    const ab = _c.copy(b).sub(a), t = Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y + (p.z - a.z) * ab.z) / (ab.lengthSq() || 1)));
    const cx = a.x + ab.x * t, cy = a.y + ab.y * t, cz = a.z + ab.z * t, dx = p.x - cx, dy = p.y - cy, dz = p.z - cz, d = Math.hypot(dx, dy, dz);
    if (d < r && d > 1e-5) { const k = r / d; p.set(cx + dx * k, cy + dy * k, cz + dz * k); }
  }
  private capDist(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); return p.distanceTo(a.clone().addScaledVector(ab, t)); }
  teleport() { for (const c of this.chains) { let bp = this.wp[c.root]; const q = this.wq[c.root]; let base = this.rest[c.c.bones[0]].clone().applyQuaternion(q).add(bp); c.pos.forEach((p, i) => { p.copy(c.rest[i]).applyQuaternion(q).add(base); c.prev[i].copy(p); base = p; }); } }

  /** Write world rotations back as local bone transforms, then faces. */
  commit(dt: number, time: number) {
    for (const b of this.order) {
      const p = this.parent[b], o = this.bones[b];
      if (p) o.quaternion.copy(_q.copy(this.wq[p]).invert()).multiply(this.wq[b]); else { o.quaternion.copy(this.wq[b]); o.position.copy(this.wp[b]); }
    }
    this.u.uTime.value = time; this.blinkT -= dt; if (this.blinkT < -0.14) this.blinkT = 1.5 + ((time * 7.13) % 1) * 3.5;
    const bl = this.blinkT < 0 ? Math.sin((-this.blinkT / 0.14) * Math.PI) : 0;
    if (this.head?.morphTargetDictionary) for (const k in this.head.morphTargetDictionary) {
      const tgt = this.expr[k] ?? 0; this.exprNow[k] = lerp(this.exprNow[k] ?? 0, tgt, 1 - Math.exp(-dt * 22));
      this.head.morphTargetInfluences![this.head.morphTargetDictionary[k]] = k === 'blink' ? Math.max(bl, this.exprNow[k]) : this.exprNow[k];
    }
  }
  /** Mocap override (intros, victories): world rotations relative to bind for the main bones. */
  setWorldQ(b: string, q: THREE.Quaternion) { this.wq[b]?.copy(q); }
  worldPos(b: string) { return this.wp[b]; }
  worldQ(b: string) { return this.wq[b]; }
  boneOrder() { return this.order; }
  replace(b: string) { this.place(b); }
  parentOf(b: string) { return this.parent[b]; }
  dispose() { this.materials.forEach((m) => m.dispose()); this.group.traverse((o: any) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); this.group.removeFromParent(); }
}

function cloneSkinned(src: THREE.Object3D) {
  const map = new Map<THREE.Object3D, THREE.Object3D>(), c = src.clone();
  const walk = (a: THREE.Object3D, b: THREE.Object3D) => { map.set(a, b); a.children.forEach((k, i) => walk(k, b.children[i])); }; walk(src, c);
  src.traverse((o: any) => { if (o.isSkinnedMesh) { const n = map.get(o) as THREE.SkinnedMesh; n.skeleton = new THREE.Skeleton(o.skeleton.bones.map((b: THREE.Bone) => map.get(b) as THREE.Bone), o.skeleton.boneInverses); n.bindMatrix.copy(o.bindMatrix); n.bindMatrixInverse.copy(o.bindMatrixInverse); } });
  return c;
}
