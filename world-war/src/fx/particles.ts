import * as THREE from 'three';

/** Particle looks. Glow, spark and star are additive; smoke, chunk, paper and drop are alpha blended. */
export const K = { glow: 0, spark: 1, star: 2, smoke: 3, chunk: 4, paper: 5, drop: 6, ember: 7, leaf: 8, flake: 9 } as const;
export type Kind = keyof typeof K;
export interface Spawn { x: number; y: number; z?: number; vx?: number; vy?: number; vz?: number; life: number; size: number; grow?: number; g?: number; drag?: number; col: THREE.ColorRepresentation; i?: number; kind: Kind; rot?: number; spin?: number; floor?: number }
const VS = /* glsl */ `
attribute vec4 aP, aV, aC, aS, aR; uniform float uT; varying vec2 v; varying vec4 vC; varying vec4 vK; varying vec3 vN;
void main(){ float a = uT - aP.w, L = aV.w, k = a / L; if (k < 0.0 || k > 1.0 || L <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float d = max(aS.w, 0.001), e = (1.0 - exp(-d * a)) / d; vec3 p = aP.xyz + aV.xyz * e; p.y -= 0.5 * aS.z * a * a; vec3 vel = aV.xyz * exp(-d * a); vel.y -= aS.z * a; float kind = aR.w; float sz = mix(aS.x, aS.y, kind > 2.5 && kind < 3.5 ? sqrt(k) : k); float land = 0.0;
  if (p.y < aR.z) { land = 1.0; p.y = aR.z + abs(sin(a * 9.0)) * 0.05 * exp(-a * 3.0); vel = vec3(0.0); }
  v = position.xy * 2.0; vC = aC; vK = vec4(k, kind, aR.x, a); vec4 q = viewMatrix * vec4(p, 1.0); float r = aR.x + aR.y * a * (1.0 - land); vN = vec3(0.0, 0.0, 1.0);
  if (kind > 0.5 && kind < 1.5) { vec3 vv = (viewMatrix * vec4(vel, 0.0)).xyz; float sp = length(vv.xy); vec2 dr = sp > 0.01 ? vv.xy / sp : vec2(0.0, 1.0); float len = sz + min(sp * 0.045, 0.9); q.xy += dr * position.y * len + vec2(-dr.y, dr.x) * position.x * sz * 0.34 * (1.0 - k * 0.7); }
  else if (kind > 3.5 && kind != 6.0 && kind != 7.0 && kind != 9.0) { float a1 = r, a2 = r * 0.73 + aR.x * 3.0; if (land > 0.5 && kind > 4.5) { a1 = aR.x; a2 = 1.45; } vec3 X = vec3(cos(a1), 0.0, sin(a1)), Y = vec3(-sin(a1) * sin(a2), cos(a2), cos(a1) * sin(a2)); vec3 o = (X * position.x + Y * position.y * (kind > 4.5 && kind < 5.5 ? 1.35 : 1.0)) * sz; vN = normalize(cross(X, Y)); q = viewMatrix * vec4(p + o, 1.0); }
  else { float c = cos(r), s = sin(r); q.xy += mat2(c, s, -s, c) * position.xy * sz; }
  gl_Position = projectionMatrix * q; }`;
const FS = /* glsl */ `
varying vec2 v; varying vec4 vC; varying vec4 vK; varying vec3 vN; uniform vec3 uL, uA;
float h(vec2 p){ return fract(sin(dot(floor(p), vec2(12.98, 78.23))) * 43758.54); } float n(vec2 p){ vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(p), h(p + vec2(1, 0)), f.x), mix(h(p + vec2(0, 1)), h(p + 1.0), f.x), f.y); }
void main(){ float k = vK.x, kind = vK.y, r = length(v), a = 0.0; vec3 c = vC.rgb;
#ifdef ADD
  if (kind < 0.5) { a = pow(max(0.0, 1.0 - r), 2.2) * (1.0 - k); } else if (kind < 1.5) { a = max(0.0, 1.0 - abs(v.x)) * smoothstep(-1.0, 0.9, v.y) * smoothstep(1.0, 0.85, v.y) * (1.0 - k * k); c = mix(vec3(1.0, 0.98, 0.9), c, min(1.0, k * 1.6 + 0.25)); }
  else if (kind < 2.5) { float an = atan(v.y, v.x); float ray = pow(abs(cos(an * 3.0 + vK.z)), 22.0) + 0.6 * pow(abs(cos(an * 5.0 + vK.z * 2.0)), 36.0); float w = 1.0 - k; a = max(0.0, 1.0 - r) * ray * w * 1.7 + pow(max(0.0, 1.0 - r * (1.4 + k * 2.0)), 3.0) * 3.0 * w * w; c = mix(c, vec3(1.0), clamp(1.0 - r * 2.5, 0.0, 1.0)); }
  else { a = pow(max(0.0, 1.0 - r), 1.8) * (1.0 - k) * (0.55 + 0.45 * sin(vK.w * 23.0 + vK.z * 40.0)); }
  a *= vC.a; gl_FragColor = vec4(c * a, a);
#else
  if (kind < 3.5) { vec2 q = v * 1.5 + vK.z * 9.0; float d = n(q * 1.3 + k * 1.3) * 0.6 + n(q * 3.1 - k) * 0.4; a = smoothstep(0.15 + k * 0.45, 0.95, d * (1.35 - r * r * 1.25)) * smoothstep(1.0, 0.7, r) * (1.0 - k) * smoothstep(0.0, 0.06, k); c *= uA + uL * (0.35 + 0.65 * smoothstep(-0.6, 0.8, v.y * 0.7 + v.x * 0.3 + d * 0.5)); }
  else if (kind < 4.5) { float s = h(vec2(vK.z * 91.0, 3.0)); if (max(abs(v.x) * (0.9 + s * 0.4) + abs(v.y) * 0.35, abs(v.y) + abs(v.x) * 0.3 * s) > 0.8) discard; a = 1.0 - smoothstep(0.8, 1.0, k); c *= uA + uL * abs(vN.y * 0.7 + vN.z * 0.4 + vN.x * 0.2); c *= 0.75 + 0.5 * n(v * 3.0 + vK.z * 20.0); }
  else if (kind < 5.5) { if (max(abs(v.x), abs(v.y)) > 0.96) discard; a = 1.0 - smoothstep(0.85, 1.0, k); float ln = step(0.55, fract(v.y * 5.0)) * step(abs(v.x), 0.72) * step(h(vec2(floor(v.y * 5.0), vK.z * 77.0)), 0.8); c = mix(c, c * 0.35, ln * 0.7); c *= uA + uL * (0.25 + 0.75 * abs(vN.y * 0.6 + vN.z * 0.6)); }
  else if (kind < 6.5) { a = smoothstep(1.0, 0.6, r) * (1.0 - k) * 0.8; c = c * uA + uL * pow(max(0.0, 1.0 - length(v - vec2(-0.3, 0.4))), 3.0); }
  else if (kind < 8.5) { float w = (1.0 - v.y * v.y) * 0.62; if (abs(v.x) > w) discard; a = 1.0 - smoothstep(0.85, 1.0, k); c *= (uA + uL * (0.3 + 0.7 * abs(vN.y * 0.7 + vN.z * 0.5))) * (0.75 + 0.35 * smoothstep(0.08, 0.0, abs(v.x))); }
  else { a = pow(max(0.0, 1.0 - r), 1.3) * (1.0 - k) * 0.9; c *= uA + uL; }
  a *= vC.a; if (a < 0.004) discard; gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
#endif
}`;

/** Ring-buffered instanced particles. The CPU writes a particle once; all motion happens in the vertex shader. */
class Pool {
  readonly mesh: THREE.Mesh; private arr: THREE.InstancedBufferAttribute[]; private head = 0; private lo = Infinity; private hi = -1; private wrapped = false; private until = 0; u;
  constructor(readonly N: number, add: boolean) {
    const g = new THREE.PlaneGeometry(1, 1), ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.setAttribute('position', g.getAttribute('position')); this.arr = ['aP', 'aV', 'aC', 'aS', 'aR'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); ig.setAttribute(n, a); return a; }); ig.instanceCount = N;
    this.u = { uT: { value: 0 }, uL: { value: new THREE.Color(1, 1, 1) }, uA: { value: new THREE.Color(0.4, 0.4, 0.45) } };
    const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, defines: add ? { ADD: 1 } : {} }); this.mesh = new THREE.Mesh(ig, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = add ? 12 : 11; this.mesh.visible = false;
  }
  add(s: Spawn, t: number, c: THREE.Color) {
    const i = this.head; this.head = (i + 1) % this.N; if (this.head === 0) this.wrapped = true; this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i); this.until = Math.max(this.until, t + s.life);
    const [P, V, C, S, R] = this.arr; P.setXYZW(i, s.x, s.y, s.z ?? 0, t); V.setXYZW(i, s.vx ?? 0, s.vy ?? 0, s.vz ?? 0, s.life); C.setXYZW(i, c.r, c.g, c.b, s.i ?? 1); S.setXYZW(i, s.size, s.size * (s.grow ?? 1), s.g ?? 0, s.drag ?? 0); R.setXYZW(i, s.rot ?? Math.random() * 6.28, s.spin ?? 0, s.floor ?? -99, K[s.kind]);
  }
  flush(t: number) {
    this.u.uT.value = t; this.mesh.visible = t < this.until; if (this.hi < 0) return;
    for (const a of this.arr) { a.clearUpdateRanges(); if (this.wrapped) a.addUpdateRange(0, this.N * 4); else a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); a.needsUpdate = true; } this.lo = Infinity; this.hi = -1; this.wrapped = false;
  }
  reset() { this.arr[1].array.fill(0); this.wrapped = true; this.hi = 0; this.lo = 0; this.until = 0; }
}
export class Particles {
  readonly group = new THREE.Group(); private a: Pool; private b: Pool; t = 0; density = 1; private c = new THREE.Color();
  constructor() { this.a = new Pool(1400, true); this.b = new Pool(900, false); this.group.add(this.b.mesh, this.a.mesh); }
  light(key: THREE.Color, amb: THREE.Color) { this.b.u.uL.value.copy(key); this.b.u.uA.value.copy(amb); }
  spawn(s: Spawn) { this.c.set(s.col); const k = K[s.kind]; (k <= 2 || k === 7 ? this.a : this.b).add(s, this.t, this.c); }
  /** n scaled by the quality preset. Fractions are rounded stochastically so sparse effects still appear. */
  many(n: number, f: (i: number, n: number) => Spawn) { const q = n * this.density, m = Math.floor(q) + (Math.random() < q % 1 ? 1 : 0); for (let i = 0; i < m; i++) this.spawn(f(i, m)); }
  update(dt: number) { this.t += dt; this.a.flush(this.t); this.b.flush(this.t); }
  reset() { this.a.reset(); this.b.reset(); }
}
