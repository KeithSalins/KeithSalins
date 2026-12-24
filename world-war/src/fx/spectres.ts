import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Spectral legionaries and riders. Each is one merged mesh drawn twice: a depth-only pass first, so limbs behind limbs never
 * glow through, then a lit pass with rim light and drifting wisps. Legs swing in the vertex shader around hip and knee.
 */
type G = THREE.BufferGeometry; type P3 = [number, number, number];
/** hip x, hip y, phase, swing. Zero swing means the part is rigid, negative means it is rigid and glows. */
type Leg = [number, number, number, number];
const part = (g: G, p: P3 = [0, 0, 0], r: P3 = [0, 0, 0], s: P3 = [1, 1, 1], leg: Leg = [0, 0, 0, 0]): G => {
  const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv');
  q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
  const n = q.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(leg, i * 4);
  q.setAttribute('leg', new THREE.BufferAttribute(a, 4)); return q;
};
const LIT: Leg = [0, 0, 0, -1];
const lathe = (p: [number, number][], s = 18) => new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(q[0], q[1])), s);
const rod = (a: number, b: number, h: number, s = 10) => new THREE.CylinderGeometry(a, b, h, s);
/** Smooth closed outline in the side plane, extruded with a rounded edge. */
const slab = (pts: [number, number][], d: number, bevel = 0.4) => {
  const s = new THREE.Shape(new THREE.SplineCurve([...pts, pts[0]].map((q) => new THREE.Vector2(...q))).getPoints(pts.length * 5));
  const g = new THREE.ExtrudeGeometry(s, { depth: d * (1 - bevel), bevelEnabled: true, bevelSize: Math.min(0.03, d * 0.25), bevelThickness: d * bevel * 0.5, bevelSegments: 3 }); g.translate(0, 0, (-d * (1 - bevel)) / 2); return g;
};
const once = (f: () => G[]) => { let g: G | null = null; return () => (g ??= mergeGeometries(f(), false)!); };

const legionary = once(() => {
  const arc = (r: number, h: number, y: number, l?: Leg) => part(new THREE.CylinderGeometry(r, r, h, 14, 1, true, 0.02, 1.3), [-0.12, y, -0.08], [0, 0, 0], [1, 1, 1], l);
  const leg = (z: number, ph: number) => { const L: Leg = [0, 0.86, ph, 0.62]; return [part(lathe([[0.001, 0.9], [0.1, 0.86], [0.105, 0.7], [0.075, 0.5], [0.07, 0.46]]), [0, 0, z], [0, 0, 0], [1, 1, 1], L), part(lathe([[0.07, 0.48], [0.084, 0.44], [0.08, 0.34], [0.05, 0.14], [0.05, 0.07], [0.001, 0.06]]), [0, 0, z], [0, 0, 0], [1, 1, 1], L), part(new THREE.SphereGeometry(0.075, 12, 8), [0.06, 0.045, z], [0, 0, 0], [1.7, 0.6, 0.8], L)]; };
  return [
    ...leg(0.1, 0), ...leg(-0.1, Math.PI),
    part(lathe([[0.23, 0.6], [0.2, 0.78], [0.17, 0.93], [0.175, 0.98], [0.19, 1.12], [0.225, 1.32], [0.2, 1.46], [0.09, 1.53], [0.06, 1.58], [0.001, 1.58]], 22), [0, 0, 0], [0, 0, 0], [0.82, 1, 1.05]),
    ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => part(new THREE.SphereGeometry(0.125 - i * 0.008, 14, 8, 0, Math.PI * 2, 0, 1.5), [0, 1.4 - i * 0.05, s * (0.2 + i * 0.025)], [s * 0.7, 0, 0]))),
    part(rod(0.05, 0.045, 0.3), [0.1, 1.27, -0.27], [0, 0, 0.9]), part(rod(0.045, 0.04, 0.28), [0.3, 1.3, -0.28], [0, 0, -1.1]),
    part(new THREE.SphereGeometry(0.1, 16, 12), [0.025, 1.68, 0], [0, 0, 0], [1, 1.2, 0.86]), part(new THREE.ConeGeometry(0.02, 0.05, 6), [0.13, 1.67, 0], [0, 0, -1.2]),
    part(lathe([[0.001, 0.155], [0.07, 0.14], [0.118, 0.08], [0.13, 0.005], [0.145, -0.005], [0.13, -0.012]]), [0.01, 1.71, 0]), part(new THREE.SphereGeometry(0.13, 14, 6, 0, Math.PI * 2, 1.1, 0.5), [-0.07, 1.6, 0], [0, 0, 0.5]),
    ...[-1, 1].map((s) => part(new THREE.SphereGeometry(0.06, 10, 8), [0.035, 1.635, s * 0.074], [0, 0, 0.2], [0.62, 1.25, 0.34])),
    part(slab([[0.15, 1.86], [0.13, 1.99], [0, 2.07], [-0.14, 2.03], [-0.23, 1.88], [-0.24, 1.68], [-0.17, 1.7], [-0.13, 1.82], [0, 1.89], [0.08, 1.87]], 0.07)),
    arc(0.5, 1.02, 0.98), arc(0.515, 0.035, 1.48, LIT), arc(0.515, 0.035, 0.48, LIT), part(new THREE.SphereGeometry(0.09, 14, 8), [0.18, 0.98, 0.3], [0, 0, 0], [1, 1, 1], LIT), part(new THREE.CylinderGeometry(0.512, 0.512, 0.9, 3, 1, true, 0.64, 0.06), [-0.12, 0.98, -0.08], [0, 0, 0], [1, 1, 1], LIT), ...[[0.1, 0.5], [0.76, 0.5]].flatMap(([a, l]) => [0.3, 0, -0.3].map((y, i) => part(new THREE.CylinderGeometry(0.511, 0.511, 0.025, 8, 1, true, a + (i === 1 ? 0 : 0.08), l - (i === 1 ? 0 : 0.12)), [-0.12, 0.98 + y, -0.08], [0, 0, 0], [1, 1, 1], LIT))), arc(0.496, 0.98, 0.98),
    part(slab([[0.05, 1.45], [-0.12, 1.42], [-0.24, 1.1], [-0.42, 0.72], [-0.3, 0.62], [-0.14, 0.66], [-0.1, 1.05]], 0.22, 0.8)),
    part(rod(0.016, 0.02, 1.25, 8), [0.42, 1.36, -0.27], [0, 0, -1.25]), part(rod(0.008, 0.01, 0.5, 6), [1.24, 1.63, -0.27], [0, 0, -1.25]), part(new THREE.ConeGeometry(0.03, 0.14, 4), [1.54, 1.73, -0.27], [0, 0, -1.25], [1, 1, 1], LIT),
  ];
});
const rider = once(() => {
  const leg = (x: number, z: number, ph: number, back: boolean) => { const L: Leg = [x, 1.0, ph, 0.85]; return [part(lathe([[0.001, 1.16], [0.13, 1.08], [0.13, 0.9], [0.075, 0.66], [0.06, 0.54]]), [x + (back ? -0.02 : 0), 0, z], [0, 0, 0], [back ? 1.25 : 1, 1, 0.8], L), part(lathe([[0.062, 0.56], [0.062, 0.48], [0.04, 0.36], [0.038, 0.16], [0.055, 0.1], [0.07, 0.02], [0.001, 0.02]]), [x, 0, z], [0, 0, 0], [1, 1, 1], L)]; };
  return [
    part(lathe([[0.001, -0.78], [0.17, -0.74], [0.285, -0.55], [0.29, -0.3], [0.255, 0], [0.28, 0.3], [0.25, 0.56], [0.12, 0.74], [0.001, 0.77]], 22), [0, 1.2, 0], [0, 0, -Math.PI / 2], [1, 1, 0.86]),
    part(slab([[0.35, 1.2], [0.42, 1.45], [0.62, 1.72], [0.8, 1.94], [0.87, 2.05], [0.93, 1.95], [1.03, 1.86], [1.22, 1.62], [1.24, 1.53], [1.15, 1.48], [1.02, 1.6], [0.9, 1.65], [0.8, 1.5], [0.72, 1.22], [0.6, 1.08]], 0.24, 0.85)),
    part(slab([[0.36, 1.46], [0.5, 1.72], [0.7, 1.95], [0.8, 2.04], [0.72, 2.06], [0.54, 1.96], [0.4, 1.86], [0.24, 1.7], [0.3, 1.62], [0.22, 1.52]], 0.08)),
    part(slab([[-0.7, 1.32], [-0.9, 1.4], [-1.14, 1.3], [-1.44, 1.02], [-1.5, 0.84], [-1.28, 0.94], [-1.08, 0.98], [-0.86, 1.12]], 0.12)),
    ...leg(0.5, 0.14, 0, false), ...leg(0.46, -0.14, 0.7, false), ...leg(-0.5, 0.14, 2.9, true), ...leg(-0.54, -0.14, 3.6, true),
    part(lathe([[0.18, 1.4], [0.15, 1.56], [0.17, 1.72], [0.205, 1.92], [0.17, 2.03], [0.07, 2.09], [0.055, 2.14], [0.001, 2.14]]), [0.18, -0.02, 0], [0, 0, -0.14], [0.8, 1, 1.02]),
    ...[-1, 1].flatMap((s) => [part(rod(0.09, 0.07, 0.46, 12), [0.12, 1.38, s * 0.27], [0, 0, 0.75]), part(rod(0.065, 0.05, 0.42, 12), [0.2, 1.06, s * 0.3], [0, 0, -0.25]), part(new THREE.SphereGeometry(0.095, 14, 8, 0, Math.PI * 2, 0, 1.5), [0.46, 1.9, s * 0.19], [s * 0.8, 0, 0])]),
    part(rod(0.05, 0.045, 0.32), [0.5, 1.76, -0.25], [0, 0, 0.5]), part(rod(0.045, 0.04, 0.3), [0.68, 1.66, -0.26], [0, 0, -1.3]),
    part(new THREE.SphereGeometry(0.1, 16, 12), [0.5, 2.2, 0], [0, 0, 0], [1, 1.15, 0.86]), part(lathe([[0.001, 0.2], [0.05, 0.16], [0.11, 0.08], [0.128, 0], [0.15, -0.012], [0.12, -0.02]]), [0.49, 2.23, 0]),
    part(slab([[0.5, 2.4], [0.44, 2.56], [0.26, 2.56], [0.12, 2.38], [0.06, 2.18], [0.18, 2.26], [0.34, 2.36]], 0.07)),
    part(slab([[0.42, 1.98], [0.24, 1.98], [-0.05, 1.78], [-0.42, 1.72], [-0.78, 1.8], [-0.7, 1.6], [-0.4, 1.42], [-0.02, 1.42], [0.2, 1.6]], 0.2, 0.8)),
    part(rod(0.016, 0.022, 2.3, 8), [1.05, 1.66, -0.3], [0, 0, -1.5]), part(new THREE.ConeGeometry(0.04, 0.24, 4), [2.3, 1.75, -0.3], [0, 0, -1.5], [1, 1, 1], LIT),
  ];
});

const VERT = `attribute vec4 leg; uniform float t; varying vec3 vN, vP, vW; varying float vL;
  vec2 rot(vec2 p, float a){ float s = sin(a), c = cos(a); return mat2(c, s, -s, c) * p; }
  void main(){ vec3 p = position, n = normal; if (leg.w > 0.0) { float ph = t + leg.z, a = sin(ph) * leg.w, ky = leg.y * 0.53, kb = -max(0.0, cos(ph)) * leg.w * 1.5 * smoothstep(ky + 0.03, ky - 0.03, p.y);
    vec2 k = vec2(leg.x, ky); p.xy = k + rot(p.xy - k, kb); n.xy = rot(n.xy, kb); p.xy = leg.xy + rot(p.xy - leg.xy, a); n.xy = rot(n.xy, a); }
    vL = step(leg.w, -0.5); vP = p; vN = normalMatrix * n; vec4 q = modelViewMatrix * vec4(p, 1.0); vW = -q.xyz; gl_Position = projectionMatrix * q; }`;
const FRAG = `varying vec3 vN, vP, vW; varying float vL; uniform vec3 c; uniform float t, k;
  float h(vec2 p){ return fract(sin(dot(floor(p), vec2(12.98, 78.23))) * 43758.54); }
  float n(vec2 p){ vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(p), h(p + vec2(1, 0)), f.x), mix(h(p + vec2(0, 1)), h(p + 1.0), f.x), f.y); }
  void main(){ vec3 N = normalize(vN), V = normalize(vW); float nv = dot(N, V); if (nv < 0.0) { N = -N; nv = -nv; }
    float rim = pow(1.0 - nv, 2.6), key = max(0.0, dot(N, normalize(vec3(-0.45, 0.8, 0.45))));
    float w = n(vec2(vP.x * 4.0 + t * 0.55, vP.y * 15.0)) * 0.55 + n(vec2(vP.x * 11.0 + t * 1.1, vP.y * 34.0)) * 0.45, low = smoothstep(0.0, 0.6, vP.y + w * 0.3), wear = smoothstep(0.12, 0.5, w + 0.12 * nv);
    float a = k * low * mix(0.45, 0.86, wear); vec3 hot = mix(c, vec3(1.0, 0.75, 0.4), 0.22);
    vec3 col = c * (0.03 + key * key * 0.26) * (0.3 + w * 1.3) + hot * rim * (0.5 + w * 2.6) + hot * vL * (0.15 + w * 1.9); gl_FragColor = vec4(col * a, a); }`;

export interface Spectres { obj: THREE.Group; mats: THREE.Material[]; tick(t: number): void }
export function spectres(kind: 'legion' | 'cavalry', col: number): Spectres {
  const cav = kind === 'cavalry', g = new THREE.Group(), geo = cav ? rider() : legionary(), step = cav ? 15 : 11, floor = cav ? -1 : -0.32, mats: THREE.ShaderMaterial[] = [];
  const spots: [number, number][] = cav ? [[0.5, 0.35], [-0.75, -0.5], [-1.9, 0.1]] : [[0.35, 0.5], [0.62, -0.35], [-0.42, 0.42], [-0.2, -0.5], [-1.15, 0.3], [-1.0, -0.6]];
  spots.forEach(([x, z], i) => {
    const u = { c: { value: new THREE.Color(col) }, t: { value: i * 1.9 }, k: { value: 1 } }, base = { uniforms: u, vertexShader: VERT, transparent: true, side: THREE.DoubleSide };
    const pre = new THREE.ShaderMaterial({ ...base, fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }', colorWrite: false });
    const lit = new THREE.ShaderMaterial({ ...base, fragmentShader: FRAG, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    const o = new THREE.Group(), a = new THREE.Mesh(geo, pre), b = new THREE.Mesh(geo, lit); a.renderOrder = 3; b.renderOrder = 4; o.add(a, b); o.position.set(x, floor, z); if (cav) o.scale.setScalar(0.86); g.add(o); mats.push(pre, lit);
  });
  return { obj: g, mats, tick(t) { g.children.forEach((o, i) => { const p = t * step + i * 1.9, l = mats[i * 2 + 1]; l.uniforms.t.value = p; o.position.y = floor + Math.abs(Math.cos(p)) * (cav ? 0.13 : 0.035); if (cav) o.rotation.z = Math.sin(p) * 0.06; }); } };
}
