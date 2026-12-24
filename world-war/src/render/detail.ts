import * as THREE from 'three';

/** Tiling micro-surface normal maps (rgb = normal, a = cavity), synthesised once and shared by every material. */
export type DetailKind = 'wool' | 'cotton' | 'silk' | 'leather' | 'metal' | 'fur' | 'skin' | 'stone';
const cache = new Map<string, THREE.DataTexture>();
const S = 256;

function hash(x: number, y: number, s: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function tileNoise(x: number, y: number, period: number, seed: number) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), m = (a: number) => ((a % period) + period) % period;
  const a = hash(m(xi), m(yi), seed), b = hash(m(xi + 1), m(yi), seed), c = hash(m(xi), m(yi + 1), seed), d = hash(m(xi + 1), m(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function tileFbm(x: number, y: number, period: number, oct: number, seed: number) {
  let s = 0, a = 0.5, p = period;
  for (let i = 0; i < oct; i++) { s += a * tileNoise(x * p, y * p, p, seed + i * 17); a *= 0.5; p *= 2; }
  return s;
}
function voronoi(x: number, y: number, n: number, seed: number) {
  const px = x * n, py = y * n, cx = Math.floor(px), cy = Math.floor(py);
  let f1 = 9, f2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const gx = cx + i, gy = cy + j, mx = ((gx % n) + n) % n, my = ((gy % n) + n) % n;
    const dx = gx + hash(mx, my, seed) - px, dy = gy + hash(mx, my, seed + 5) - py, d = Math.sqrt(dx * dx + dy * dy);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return [f1, f2];
}

const H: Record<DetailKind, (u: number, v: number) => number> = {
  // 2/2 twill
  wool: (u, v) => {
    const n = 32, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i - 0.5, fy = y - j - 0.5;
    const over = ((i + j) & 3) < 2;
    const r = over ? 1 - fx * fx * 3.2 : 1 - fy * fy * 3.2;
    return r * 0.55 + (over ? 0.25 : 0) + tileFbm(u, v, 48, 2, 3) * 0.5;
  },
  cotton: (u, v) => { const n = 44; return Math.abs(Math.sin(u * n * Math.PI)) * 0.35 + Math.abs(Math.sin(v * n * Math.PI)) * 0.35 + tileFbm(u, v, 32, 3, 9) * 0.6; },
  silk: (u, v) => Math.sin((u + v) * 64 * Math.PI) * 0.12 + tileFbm(u, v, 6, 3, 4) * 0.25,
  leather: (u, v) => { const [a, b] = voronoi(u, v, 22, 2); return Math.min(1, (b - a) * 2.4) * 0.7 + tileFbm(u, v, 16, 4, 5) * 0.5; },
  metal: (u, v) => tileNoise(u * 4, v * 160, 160, 8) * 0.10 + tileFbm(u, v, 8, 4, 12) * 0.35,
  fur: (u, v) => { const w = tileFbm(u, v, 6, 3, 7); return tileNoise(u * 96 + w * 6, v * 12, 96, 21) * 0.9 + tileNoise(u * 48 + w * 6, v * 8, 48, 22) * 0.6; },
  skin: (u, v) => { const [a] = voronoi(u, v, 40, 6); return a * 0.5 + tileFbm(u, v, 24, 3, 13) * 0.4; },
  stone: (u, v) => { const n = tileFbm(u, v, 6, 6, 31), c = Math.abs(tileFbm(u, v, 4, 5, 77) - 0.48); return n * 0.8 + Math.min(1, c * 26) * 0.35; },
};
const AMP: Record<DetailKind, number> = { wool: 2.2, cotton: 1.6, silk: 0.7, leather: 2.0, metal: 0.7, fur: 4, skin: 1.2, stone: 5 };

export function detailMap(kind: DetailKind): THREE.DataTexture {
  let t = cache.get(kind);
  if (t) return t;
  const h = new Float32Array(S * S), f = H[kind];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = f(x / S, y / S);
  const d = new Uint8Array(S * S * 4), a = AMP[kind];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, l = h[y * S + ((x + S - 1) % S)], r = h[y * S + ((x + 1) % S)], u = h[((y + S - 1) % S) * S + x], b = h[((y + 1) % S) * S + x];
    const nx = (l - r) * a, ny = (u - b) * a, il = 1 / Math.hypot(nx, ny, 1);
    d[i * 4] = (nx * il * 0.5 + 0.5) * 255; d[i * 4 + 1] = (ny * il * 0.5 + 0.5) * 255; d[i * 4 + 2] = (il * 0.5 + 0.5) * 255;
    d[i * 4 + 3] = Math.max(0, Math.min(255, h[i] * 200));
  }
  t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  cache.set(kind, t);
  return t;
}
