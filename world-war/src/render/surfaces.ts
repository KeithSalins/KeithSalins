import * as THREE from 'three';

/** Shared GLSL noise: value, simplex-like gradient, ridged and cellular, all tileable on period p. */
export const NOISE = /* glsl */ `
float hh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h2(vec2 p){ return vec2(hh(p), hh(p + 17.17)); }
float gn(vec2 p, float per){ vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); vec2 a = mod(i, per), b = mod(i + 1.0, per);
  #define GR(c, o) dot(normalize(h2(c) * 2.0 - 1.0 + 1e-4), f - o)
  return mix(mix(GR(a, vec2(0.0)), GR(vec2(b.x, a.y), vec2(1.0, 0.0)), u.x), mix(GR(vec2(a.x, b.y), vec2(0.0, 1.0)), GR(b, vec2(1.0)), u.x), u.y) * 1.4; }
float fbm(vec2 p, float per){ float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * gn(p, per); p *= 2.0; per *= 2.0; a *= 0.5; } return s; }
float ridge(vec2 p, float per){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * (1.0 - abs(gn(p, per)) * 2.0); p *= 2.0; per *= 2.0; a *= 0.5; } return s; }
vec3 cell(vec2 p, float per){ vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0, id = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = mod(i + g, per), o = h2(c), r = g + o - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; id = hh(c + 3.1); } else if (d < d2) d2 = d; } return vec3(sqrt(d1), sqrt(d2), id); }
`;
/** Each surface writes albedo c, height h, roughness r, metal m from tiling uv p in 0..1 */
const SURF: Record<string, { code: string; bump: number; size: number }> = {
  marble: { size: 1024, bump: 2.0, code: `
    vec2 q = p * 4.0; vec2 id = mod(floor(q), 4.0), f = fract(q); float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)); float joint = smoothstep(0.004, 0.014, e); float t = hh(id + 2.0); vec2 o = p + vec2(t, hh(id)) * 3.0;
    float w = fbm(o * 3.0, 3.0), v = 1.0 - abs(gn(o * 4.0 + w * 1.6, 4.0)); v = pow(clamp(v, 0.0, 1.0), 14.0); float v2 = pow(clamp(1.0 - abs(gn(o * 9.0 + w * 2.4 + 5.0, 9.0)), 0.0, 1.0), 22.0);
    c = mix(vec3(0.115, 0.12, 0.135), vec3(0.055, 0.06, 0.07), smoothstep(-0.4, 0.5, w)) * (0.82 + 0.36 * t); c = mix(c, vec3(0.42, 0.40, 0.37), v * 0.55 + v2 * 0.22); c = mix(vec3(0.03, 0.028, 0.026), c, joint);
    float scr = smoothstep(0.62, 0.9, ridge(p * 24.0, 24.0)); r = 0.20 + 0.14 * (fbm(p * 8.0, 8.0) + 0.5) + scr * 0.07 + (1.0 - joint) * 0.5; h = joint * 0.75 + smoothstep(0.0, 0.03, e) * 0.2 + fbm(p * 32.0, 32.0) * 0.012; m = 0.0;` },
  sandstone: { size: 1024, bump: 5.0, code: `
    vec2 q = p * vec2(3.0, 6.0); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 id = vec2(mod(floor(q.x), 3.0), mod(floor(q.y), 6.0)), f = fract(q); float w = gn(p * 24.0, 24.0) * 0.012; float e = min(min(f.x, 1.0 - f.x) * 2.0, min(f.y, 1.0 - f.y)) + w; float j = smoothstep(0.015, 0.06, e); float t = hh(id + 9.0);
    float n = fbm(p * 8.0 + t * 7.0, 8.0), pits = smoothstep(0.32, 0.05, cell(p * 38.0, 38.0).x), layer = gn(vec2(p.x * 3.0, p.y * 40.0 + n * 3.0), 40.0); c = mix(vec3(0.47, 0.36, 0.245), vec3(0.62, 0.50, 0.36), n + 0.5) * (0.78 + 0.34 * t); c *= 0.94 + 0.12 * layer; c = mix(c, c * vec3(0.5, 0.45, 0.4), pits * 0.5); c *= mix(0.42, 1.0, j);
    float crack = smoothstep(0.93, 0.985, 1.0 - abs(gn(p * 5.0 + n, 5.0))); c *= 1.0 - crack * 0.5; h = j * 0.55 + n * 0.22 - pits * 0.12 - crack * 0.25 + layer * 0.03; r = 0.86 + n * 0.12; m = 0.0;` },
  brick: { size: 1024, bump: 4.0, code: `
    vec2 q = p * vec2(6.0, 18.0); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 id = vec2(mod(floor(q.x), 6.0), mod(floor(q.y), 18.0)), f = fract(q); float e = min(min(f.x, 1.0 - f.x) * 3.0, min(f.y, 1.0 - f.y)) + gn(p * 60.0, 60.0) * 0.03; float j = smoothstep(0.05, 0.13, e); float t = hh(id), n = fbm(p * 12.0, 12.0);
    c = mix(vec3(0.17, 0.065, 0.045), vec3(0.30, 0.12, 0.075), t) * (0.85 + n * 0.5); c = mix(vec3(0.16, 0.145, 0.13), c, j); h = j * 0.6 + n * 0.15; r = 0.88; m = 0.0;` },
  plaster: { size: 1024, bump: 2.5, code: `
    float n = fbm(p * 5.0, 5.0), f2 = fbm(p * 28.0, 28.0); float st = smoothstep(0.1, 0.6, fbm(vec2(p.x * 14.0, p.y * 2.0), 14.0) + 0.2); c = vec3(0.60, 0.565, 0.50) * (0.9 + n * 0.22) * (0.96 + f2 * 0.1); c *= mix(1.0, 0.80, st * 0.5); h = n * 0.2 + f2 * 0.12; r = 0.82 + f2 * 0.1; m = 0.0;` },
  limestone: { size: 1024, bump: 3.0, code: `
    vec2 q = p * vec2(2.0, 4.0); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 id = vec2(mod(floor(q.x), 2.0), mod(floor(q.y), 4.0)), f = fract(q); float e = min(min(f.x, 1.0 - f.x) * 2.0, min(f.y, 1.0 - f.y)); float j = smoothstep(0.006, 0.022, e), t = hh(id + 4.0), n = fbm(p * 6.0 + t * 3.0, 6.0), g = fbm(p * 40.0, 40.0); float drip = smoothstep(0.15, 0.7, fbm(vec2(p.x * 18.0, p.y * 1.0), 18.0) + 0.25);
    c = vec3(0.56, 0.53, 0.475) * (0.86 + 0.2 * t) * (0.94 + n * 0.22 + g * 0.1); c *= 1.0 - drip * 0.2; c *= mix(0.45, 1.0, j); h = j * 0.6 + n * 0.08 + g * 0.1; r = 0.78 + g * 0.15; m = 0.0;` },
  cobble: { size: 1024, bump: 6.0, code: `
    vec3 k = cell(p * 11.0, 11.0); float e = k.y - k.x, j = smoothstep(0.03, 0.22, e), n = fbm(p * 16.0, 16.0); c = mix(vec3(0.13, 0.125, 0.12), vec3(0.26, 0.245, 0.225), k.z) * (0.9 + n * 0.4); c = mix(vec3(0.045, 0.042, 0.036), c, j); h = j * 0.7 + (1.0 - k.x) * 0.25 + n * 0.06; r = mix(0.95, 0.55 + n * 0.2, j); m = 0.0;` },
  slab: { size: 1024, bump: 4.5, code: `
    vec2 q = p * vec2(3.0, 4.0); float row = floor(q.y); q.x += hh(vec2(mod(row, 4.0), 1.0)); vec2 id = vec2(mod(floor(q.x), 3.0), mod(row, 4.0)), f = fract(q); float w = gn(p * 18.0, 18.0) * 0.018; float e = min(min(f.x, 1.0 - f.x) * 1.35, min(f.y, 1.0 - f.y)) + w; float j = smoothstep(0.012, 0.045, e), edge = smoothstep(0.0, 0.14, e), t = hh(id + 5.0), n = fbm(p * 7.0 + t * 5.0, 7.0), g = fbm(p * 44.0, 44.0);
    c = mix(vec3(0.20, 0.185, 0.165), vec3(0.34, 0.31, 0.27), t * 0.7 + n * 0.5 + 0.2) * (0.92 + g * 0.3); float cr = smoothstep(0.955, 0.992, 1.0 - abs(gn(p * 4.0 + n * 0.8 + t * 9.0, 4.0))); c *= 1.0 - cr * 0.6; float moss = smoothstep(0.05, 0.5, fbm(p * 5.0 + 3.0, 5.0)) * (1.0 - edge); c = mix(c, vec3(0.07, 0.085, 0.035), moss * 0.7); c *= mix(0.3, 1.0, j) * mix(1.12, 1.0, smoothstep(0.02, 0.12, e)); h = j * 0.6 + edge * 0.15 + n * 0.1 + g * 0.05 - cr * 0.25; r = 0.66 + g * 0.2 + (1.0 - j) * 0.25; m = 0.0;` },
  sand: { size: 1024, bump: 3.0, code: `
    float n = fbm(p * 5.0, 5.0), g = fbm(p * 60.0, 60.0), rip = gn(vec2(p.x * 8.0 + n * 2.0, p.y * 26.0 + n * 3.0), 26.0); vec3 k = cell(p * 40.0, 40.0); float peb = smoothstep(0.24, 0.14, k.x) * step(0.8, k.z); c = mix(vec3(0.46, 0.335, 0.205), vec3(0.62, 0.475, 0.31), n + 0.5) * (0.92 + g * 0.3); c = mix(c, vec3(0.34, 0.28, 0.22) * (0.7 + k.z), peb * 0.8); float st = smoothstep(0.25, 0.6, fbm(p * 3.0 + 7.0, 3.0)); c *= 1.0 - st * 0.35; h = n * 0.35 + rip * 0.08 + g * 0.08 + peb * 0.2; r = 0.93; m = 0.0;` },
  mud: { size: 1024, bump: 7.0, code: `
    float n = fbm(p * 4.0, 4.0), g = fbm(p * 30.0, 30.0), rd = ridge(p * 6.0 + n, 6.0); vec3 k = cell(p * 22.0, 22.0); float st = smoothstep(0.34, 0.22, k.x) * step(0.72, k.z); c = mix(vec3(0.085, 0.062, 0.045), vec3(0.19, 0.145, 0.105), n + 0.5) * (0.85 + g * 0.5); c = mix(c, vec3(0.16, 0.15, 0.14) * (0.6 + k.z * 0.8), st * 0.8); h = n * 0.5 + rd * 0.2 + g * 0.12 + st * 0.2; r = 0.62 + g * 0.3 + h * 0.2; m = 0.0;` },
  snow: { size: 1024, bump: 3.0, code: `
    float n = fbm(p * 4.0, 4.0), g = fbm(p * 48.0, 48.0), w = gn(vec2(p.x * 5.0, p.y * 16.0 + n * 3.0), 16.0); c = mix(vec3(0.66, 0.74, 0.86), vec3(0.86, 0.90, 0.96), n + 0.55); h = n * 0.5 + w * 0.1 + g * 0.06; r = 0.72 + g * 0.2; m = 0.0;` },
  ice: { size: 1024, bump: 1.2, code: `
    float n = fbm(p * 4.0, 4.0); vec3 k = cell(p * 5.0 + n * 0.4, 5.0), k2 = cell(p * 13.0 + n * 0.8, 13.0); float cr = smoothstep(0.035, 0.0, k.y - k.x) + smoothstep(0.02, 0.0, k2.y - k2.x) * 0.45; float sn = smoothstep(0.02, 0.42, fbm(p * 3.0 + 4.0, 3.0) + gn(p * 24.0, 24.0) * 0.08); c = mix(vec3(0.035, 0.075, 0.115), vec3(0.09, 0.17, 0.23), n + 0.5); c = mix(c, vec3(0.55, 0.68, 0.78), clamp(cr, 0.0, 1.0) * 0.55); c = mix(c, vec3(0.72, 0.80, 0.90), sn); r = mix(0.10 + 0.1 * (n + 0.5) + cr * 0.25, 0.8, sn); h = sn * 0.5 + cr * 0.05 + fbm(p * 40.0, 40.0) * 0.06 * sn; m = 0.0;` },
  rooftile: { size: 512, bump: 6.0, code: `
    vec2 q = p * vec2(12.0, 8.0); float cx = abs(fract(q.x) - 0.5) * 2.0, ry = fract(q.y), t = hh(vec2(mod(floor(q.x), 12.0), mod(floor(q.y), 8.0))); float tube = sqrt(max(0.0, 1.0 - cx * cx)); c = mix(vec3(0.42, 0.21, 0.035), vec3(0.60, 0.34, 0.06), t) * (0.45 + tube * 0.6) * (0.75 + 0.3 * ry); c *= 0.85 + fbm(p * 12.0, 12.0) * 0.5; h = tube * 0.6 + ry * 0.2; r = 0.34 + t * 0.18; m = 0.0;` },
  lacquer: { size: 512, bump: 1.2, code: `
    float n = fbm(vec2(p.x * 24.0, p.y * 3.0), 24.0), g = fbm(p * 9.0, 9.0), chip = smoothstep(0.42, 0.5, fbm(p * 14.0 + 2.0, 14.0)); c = vec3(0.40, 0.035, 0.022) * (0.85 + g * 0.5) * (0.95 + n * 0.2); c = mix(c, vec3(0.10, 0.055, 0.035), chip); h = n * 0.1 - chip * 0.3; r = 0.36 + g * 0.2 + chip * 0.4; m = 0.0;` },
  gold: { size: 512, bump: 1.6, code: `
    float n = fbm(p * 10.0, 10.0), g = fbm(p * 50.0, 50.0), tar = smoothstep(0.1, 0.5, fbm(p * 5.0 + 8.0, 5.0)); c = mix(vec3(0.83, 0.56, 0.20), vec3(0.36, 0.21, 0.07), tar * 0.7) * (0.9 + n * 0.3); h = n * 0.1 + g * 0.08; r = 0.30 + tar * 0.3 + g * 0.12; m = 0.95;` },
  bronze: { size: 512, bump: 2.0, code: `
    float n = fbm(p * 8.0, 8.0), v = smoothstep(0.0, 0.45, fbm(vec2(p.x * 10.0, p.y * 3.0) + 3.0, 10.0)); c = mix(vec3(0.24, 0.145, 0.075), vec3(0.10, 0.20, 0.165), v) * (0.85 + n * 0.5); h = n * 0.2; r = 0.42 + v * 0.4; m = 0.85 - v * 0.6;` },
  steel: { size: 512, bump: 1.4, code: `
    float n = fbm(p * 8.0, 8.0), br = gn(vec2(p.x * 4.0, p.y * 180.0), 180.0); c = vec3(0.34, 0.35, 0.37) * (0.9 + n * 0.3); h = br * 0.05 + n * 0.05; r = 0.34 + n * 0.2 + br * 0.08; m = 0.9;` },
  wood: { size: 512, bump: 2.6, code: `
    vec2 q = p * vec2(5.0, 1.0); float t = hh(vec2(mod(floor(q.x), 5.0), 3.0)), f = fract(q.x), e = min(f, 1.0 - f); float g = gn(vec2(p.x * 50.0 + gn(p * vec2(4.0, 8.0), 8.0) * 2.0, p.y * 5.0), 50.0); c = mix(vec3(0.115, 0.066, 0.036), vec3(0.24, 0.145, 0.08), t * 0.6 + g * 0.5 + 0.2); c *= smoothstep(0.0, 0.04, e) * 0.7 + 0.3; h = g * 0.2 + smoothstep(0.0, 0.04, e) * 0.5; r = 0.72 + g * 0.15; m = 0.0;` },
  foliage: { size: 512, bump: 5.0, code: `
    vec3 k = cell(p * 26.0, 26.0), k2 = cell(p * 60.0 + 3.0, 60.0); c = mix(vec3(0.022, 0.045, 0.014), vec3(0.085, 0.13, 0.035), k.z) * (0.5 + 0.7 * (1.0 - k.x)) * (0.7 + 0.5 * k2.z); h = (1.0 - k.x) * 0.6 + (1.0 - k2.x) * 0.2; r = 0.75; m = 0.0;` },
  cloth: { size: 512, bump: 1.2, code: `float a = sin(p.x * 804.0) * 0.5 + 0.5, b = sin(p.y * 804.0) * 0.5 + 0.5, n = fbm(p * 6.0, 6.0); c = vec3(0.85 + n * 0.15) * (0.9 + 0.1 * a * b); h = a * 0.1 + b * 0.1; r = 0.85; m = 0.0;` },
};
export interface Surface { map: THREE.Texture; normal: THREE.Texture; orm: THREE.Texture }
const cache = new Map<string, Surface>(), rts = new Map<string, THREE.WebGLRenderTarget[]>();

/** Bake a procedural surface on the GPU once: albedo+roughness, then a normal map from height with cavity AO. */
export function surface(gl: THREE.WebGLRenderer, name: string): Surface {
  const hit = cache.get(name); if (hit) return hit; const S = SURF[name]; if (!S) throw new Error('surface ' + name);
  const N = S.size, mk = () => { const t = new THREE.WebGLRenderTarget(N, N, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping; t.texture.anisotropy = 8; return t; };
  const a = mk(), n = mk(), o = mk(), hrt = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, depthBuffer: false }); hrt.texture.wrapS = hrt.texture.wrapT = THREE.RepeatWrapping;
  const vs = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); q.frustumCulled = false; sc.add(q);
  const go = (fs: string, rt: THREE.WebGLRenderTarget, u: any = {}) => { const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false }); q.material = m; gl.setRenderTarget(rt); gl.render(sc, cam); m.dispose(); };
  const body = `varying vec2 v; ${NOISE} void main(){ vec2 p = v; vec3 c = vec3(0.5); float h = 0.0, r = 0.8, m = 0.0; ${S.code}`;
  const old = gl.getRenderTarget(); go(`${body} gl_FragColor = vec4(sqrt(clamp(c, 0.0, 1.0)), 1.0); }`, a); go(`${body} gl_FragColor = vec4(h, clamp(r, 0.04, 1.0), m, 1.0); }`, hrt);
  go(`varying vec2 v; uniform sampler2D t; void main(){ float e = 1.0 / ${N}.0; float x = texture2D(t, v - vec2(e, 0.0)).r - texture2D(t, v + vec2(e, 0.0)).r, y = texture2D(t, v - vec2(0.0, e)).r - texture2D(t, v + vec2(0.0, e)).r; gl_FragColor = vec4(normalize(vec3(x, y, ${(1 / (S.bump * (N / 256))).toFixed(5)})) * 0.5 + 0.5, 1.0); }`, n, { t: { value: hrt.texture } });
  go(`varying vec2 v; uniform sampler2D t; void main(){ vec4 q = texture2D(t, v); float s = 0.0; for (int i = 0; i < 8; i++) { float an = float(i) * 0.785; s += max(0.0, texture2D(t, v + vec2(cos(an), sin(an)) * 0.008).r - q.r); } gl_FragColor = vec4(clamp(1.0 - s * 0.32, 0.25, 1.0), q.g, q.b, 1.0); }`, o, { t: { value: hrt.texture } });
  gl.setRenderTarget(old); hrt.dispose(); q.geometry.dispose(); const s = { map: a.texture, normal: n.texture, orm: o.texture }; cache.set(name, s); rts.set(name, [a, n, o]); return s;
}
/** Free surfaces the next arena does not need. */
export function evictSurfaces(keep: string[]) { for (const k of [...cache.keys()]) if (!keep.includes(k)) { rts.get(k)!.forEach((r) => r.dispose()); rts.delete(k); cache.delete(k); } }

export interface EnvOpts { scale?: number; tint?: number | string; rough?: number; bump?: number; ao?: number; glow?: THREE.Texture | null; dirt?: number; edge?: number; wet?: number; snow?: number; side?: THREE.Side; vc?: boolean }
/** Environment PBR material with world-space (triplanar) projection, macro variation, grime at the base and optional settled snow. */
export function envMaterial(gl: THREE.WebGLRenderer, name: string, o: EnvOpts = {}): THREE.MeshStandardMaterial {
  const s = surface(gl, name), m = new THREE.MeshStandardMaterial({ color: new THREE.Color(o.tint ?? 0xffffff), roughness: 1, metalness: 1, side: o.side ?? THREE.FrontSide, vertexColors: !!o.vc });
  m.onBeforeCompile = (h) => {
    Object.assign(h.uniforms, { tC: { value: s.map }, tN: { value: s.normal }, tO: { value: s.orm }, uS: { value: 1 / (o.scale ?? 4) }, uB: { value: o.bump ?? 1 }, uR: { value: o.rough ?? 1 }, uDirt: { value: o.dirt ?? 0.4 }, uSnow: { value: o.snow ?? 0 }, uWet: { value: o.wet ?? 0 } });
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vWN;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wq = vec4(transformed, 1.0); vec3 nq = objectNormal;
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq; nq = mat3(instanceMatrix) * nq;
      #endif
      vW = (modelMatrix * wq).xyz; vWN = mat3(modelMatrix) * nq;`);
    h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW, vWN; uniform sampler2D tC, tN, tO; uniform float uS, uB, uR, uDirt, uSnow, uWet; vec3 gO; float gSn = 0.0;
      float mh(vec2 p){ return fract(sin(dot(floor(p), vec2(12.98, 78.23))) * 43758.54); } float mn(vec2 p){ vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mh(p), mh(p + vec2(1, 0)), f.x), mix(mh(p + vec2(0, 1)), mh(p + 1.0), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 bw = pow(abs(normalize(vWN)), vec3(6.0)); bw /= bw.x + bw.y + bw.z; vec2 ux = vW.zy * uS, uy = vW.xz * uS, uz = vW.xy * uS;
        vec3 al = texture2D(tC, ux).rgb * bw.x + texture2D(tC, uy).rgb * bw.y + texture2D(tC, uz).rgb * bw.z; al *= al; gO = texture2D(tO, ux).rgb * bw.x + texture2D(tO, uy).rgb * bw.y + texture2D(tO, uz).rgb * bw.z;
        float mac = mn((vW.xz + vW.yx * 0.7) * 0.31) * 0.6 + mn((vW.xy + vW.zz) * 1.13) * 0.4; al *= 0.74 + 0.5 * mac; al *= mix(1.0, mix(0.45, 1.0, smoothstep(-0.1, 1.6, vW.y + mac * 0.6)), uDirt);
        gSn = uSnow * smoothstep(0.35, 0.75, normalize(vWN).y + (mac - 0.5) * 0.4); al = mix(al, vec3(0.74, 0.82, 0.93), gSn); al *= mix(1.0, 0.62, uWet); diffuseColor.rgb *= al;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(gO.g * uR, 0.8, gSn) * mix(1.0, 0.35, uWet), 0.04, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gO.b * (1.0 - gSn);')
      .replace('#include <normal_fragment_maps>', `vec3 wn = normalize(vWN) * (gl_FrontFacing ? 1.0 : -1.0); vec3 tx = texture2D(tN, ux).xyz * 2.0 - 1.0, ty = texture2D(tN, uy).xyz * 2.0 - 1.0, tz = texture2D(tN, uz).xyz * 2.0 - 1.0;
        wn = normalize(wn + (vec3(0.0, tx.y, tx.x) * bw.x + vec3(ty.x, 0.0, ty.y) * bw.y + vec3(tz.x, tz.y, 0.0) * bw.z) * uB * (1.0 - gSn * 0.7)); normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);`)
      .replace('#include <aomap_fragment>', 'float aoE = gO.r; reflectedLight.indirectDiffuse *= aoE; reflectedLight.indirectSpecular *= aoE; reflectedLight.directDiffuse *= mix(1.0, aoE, 0.5);');
  };
  m.customProgramCacheKey = () => 'env' + (o.vc ? 'v' : ''); return m;
}

export interface FloorOpts { surface: string; scale: number; tint?: number; rough?: number; bump?: number; wet: number; puddle: number; reflect: number; blur: number; second?: string; secondMask?: number; spark?: number }
export interface FloorUniforms { tR: { value: THREE.Texture | null }; uM: { value: THREE.Matrix4 }; uBlob: { value: THREE.Vector4[] }; uDim: { value: number }; uTime: { value: number }; uRipple: { value: number }; uRefl: { value: number }; uGlow: { value: THREE.Vector4[] }; uGlowC: { value: THREE.Color[] } }
/**
 * Fight floor: planar reflection sampled through the surface normal, blurred by roughness via mip level, gated by a
 * wetness mask that pools into puddles. Contact shadows are evaluated analytically from the fighters' feet.
 */
export function floorMaterial(gl: THREE.WebGLRenderer, o: FloorOpts): { mat: THREE.MeshStandardMaterial; u: FloorUniforms } {
  const s = surface(gl, o.surface), s2 = o.second ? surface(gl, o.second) : s, m = new THREE.MeshStandardMaterial({ color: new THREE.Color(o.tint ?? 0xffffff), roughness: 1, metalness: 0 });
  const u: FloorUniforms = { tR: { value: null }, uM: { value: new THREE.Matrix4() }, uBlob: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0.1, 0)) }, uDim: { value: 0 }, uTime: { value: 0 }, uRipple: { value: 0 }, uRefl: { value: 1 }, uGlow: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 1, 0)) }, uGlowC: { value: Array.from({ length: 4 }, () => new THREE.Color()) } };
  m.onBeforeCompile = (h) => {
    Object.assign(h.uniforms, u, { tC: { value: s.map }, tN: { value: s.normal }, tO: { value: s.orm }, tC2: { value: s2.map }, tN2: { value: s2.normal }, tO2: { value: s2.orm }, uS: { value: 1 / o.scale }, uWet: { value: o.wet }, uPud: { value: o.puddle }, uK: { value: o.reflect }, uBlur: { value: o.blur }, uRg: { value: o.rough ?? 1 }, uB: { value: o.bump ?? 1 }, uMix: { value: o.second ? o.secondMask ?? 0.5 : -9 }, uSpark: { value: o.spark ?? 0 } });
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D tC, tN, tO, tC2, tN2, tO2, tR; uniform mat4 uM; uniform float uS, uWet, uPud, uK, uBlur, uRg, uB, uMix, uDim, uTime, uRipple, uRefl, uSpark; uniform vec4 uBlob[6], uGlow[4]; uniform vec3 uGlowC[4]; float gW, gP; vec3 gN, gO; float gBl;
      float mh(vec2 p){ return fract(sin(dot(floor(p), vec2(12.98, 78.23))) * 43758.54); } float mn(vec2 p){ vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mh(p), mh(p + vec2(1, 0)), f.x), mix(mh(p + vec2(0, 1)), mh(p + 1.0), f.x), f.y); } float mf(vec2 p){ return mn(p) * 0.55 + mn(p * 2.1 + 3.0) * 0.28 + mn(p * 4.3 + 7.0) * 0.17; }
      vec2 rip(vec2 p){ vec2 s = vec2(0.0); for (int k = 0; k < 3; k++) { vec2 q = p * (1.6 + float(k) * 0.7) + float(k) * 5.7, i = floor(q); float t = uTime * (1.1 + 0.23 * float(k)) + mh(i) * 9.0; vec2 o = vec2(mh(i + floor(t) * 3.1), mh(i + 7.0 + floor(t) * 1.7)) * 0.6 + 0.2, d = fract(q) - o; float a = fract(t), l = length(d), w = sin((l - a * 0.55) * 60.0) * smoothstep(0.09, 0.0, abs(l - a * 0.55)) * (1.0 - a); s += d / max(l, 1e-3) * w; } return s; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 uv0 = vW.xz * uS; vec3 al = texture2D(tC, uv0).rgb; al *= al; gO = texture2D(tO, uv0).rgb; vec3 n1 = texture2D(tN, uv0).xyz * 2.0 - 1.0; float k2 = smoothstep(uMix - 0.08, uMix + 0.12, 1.0 - mf(vW.xz * 0.42 + 4.0)); if (uMix > -5.0) { vec3 a2 = texture2D(tC2, uv0 * 1.13 + 0.3).rgb; al = mix(al, a2 * a2, k2); gO = mix(gO, texture2D(tO2, uv0 * 1.13 + 0.3).rgb, k2); n1 = normalize(mix(n1, texture2D(tN2, uv0 * 1.13 + 0.3).xyz * 2.0 - 1.0, k2)); } else k2 = 0.0;
        float mac = mf(vW.xz * 0.23); al *= 0.72 + 0.56 * mac; float wm = mf(vW.xz * 0.55 + 11.0); gP = smoothstep(1.0 - uPud, 1.0 - uPud + 0.16, wm + (1.0 - gO.r) * 0.16) * step(0.01, uPud) * (1.0 - k2 * 0.85); gW = clamp(max(uWet * (0.55 + 0.6 * mf(vW.xz * 1.3)), gP), 0.0, 1.0);
        al *= mix(1.0, 0.48, gW * 0.85); vec2 rp = uRipple * rip(vW.xz) * gW; gN = normalize(vec3(n1.xy * uB * mix(1.0, 0.10, gP) + rp * 0.22, n1.z)); gBl = 0.0;
        for (int i = 0; i < 6; i++) { vec2 d = vW.xz - uBlob[i].xy; d.y *= 1.35; gBl = max(gBl, uBlob[i].w * exp(-dot(d, d) / (uBlob[i].z * uBlob[i].z))); } al *= 1.0 - gBl * 0.55; diffuseColor.rgb *= al * (1.0 - uDim * 0.85);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(gO.g * uRg, 0.05, gW * 0.9), 0.04, 1.0);')
      .replace('#include <normal_fragment_maps>', 'vec3 wn = normalize(vec3(gN.x, gN.z, gN.y)); normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', 'float aoE = gO.r * (1.0 - gBl * 0.8); reflectedLight.indirectDiffuse *= aoE; reflectedLight.directDiffuse *= 1.0 - gBl * 0.35; float specKeep = 1.0 - uRefl * uK; reflectedLight.indirectSpecular *= aoE * specKeep;')
      .replace('#include <opaque_fragment>', `
        { vec3 V = normalize(cameraPosition - vW); float ndv = max(dot(wn, V), 0.0), F = 0.035 + 0.965 * pow(1.0 - ndv, 5.0), rg = roughnessFactor; vec4 q = uM * vec4(vW, 1.0); vec2 ru = q.xy / q.w + wn.xz * vec2(0.055, 0.085) * mix(1.0, 0.4, gP); float lod = rg * uBlur; vec3 rc = textureLod(tR, ru, lod).rgb; rc = mix(rc, textureLod(tR, ru + vec2(0.0, 0.006 * lod), lod + 0.7).rgb, 0.4); rc = min(rc, vec3(9.0));
          outgoingLight += rc * uRefl * uK * (F * (1.0 - rg * 0.45) + 0.10 * gW + 0.02) * (1.0 - gBl * 0.7) * (1.0 - uDim * 0.6); if (uSpark > 0.0) { float sp = mh(vW.xz * 180.0); outgoingLight += vec3(0.8, 0.9, 1.0) * step(0.9975, sp) * pow(max(0.0, sin(sp * 9000.0 + cameraPosition.x * 9.0 + vW.x * 4.0)), 8.0) * uSpark; }
          for (int i = 0; i < 4; i++) { vec2 d = vW.xz - uGlow[i].xy; outgoingLight += uGlowC[i] * uGlow[i].w * exp(-dot(d, d) / (uGlow[i].z * uGlow[i].z)) * (0.12 + diffuseColor.rgb * 2.0 + F); } }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'floor'; return { mat: m, u };
}
