import * as THREE from 'three';
import type { Engine } from '../render/engine';
import { Arena, CrowdSpec, FlagSpec, Kit, fountain, leafBall, balustrade, bevelBox, column, crowd, envFrom, finish, flags, glows, lathe, lights, sky, steps, towerMat, weather } from './kit';

/** Global Summit: assembly building at sunset after a storm, black marble still wet, press pen, waving flags. */
export async function summit(eng: Engine): Promise<Arena> {
  const k = new Kit(eng, 5), R = k.rng; k.mat('lime', 'limestone', { scale: 3.4, tint: 0xf4e6d2, dirt: 0.5 }); k.mat('dark', 'marble', { scale: 5, tint: 0xffffff }); k.mat('steel', 'steel', { scale: 1.5, tint: 0xa8a8ac }); k.mat('gold', 'gold', { scale: 1.2 }); k.mat('roof', 'bronze', { scale: 5, tint: 0xc8d8cc }); k.mat('trunk', 'wood', { scale: 1.5 }); k.mat('leaf', 'foliage', { scale: 1.4, dirt: 0.2 });
  k.mats.glass = towerMat({ base: '#1a0f08', lit: '#ff9a40', density: 0.92, w: 0.42, h: 0.62, glow: 2.2 }); k.mats.lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 4.3, 2.0) }); k.mats.city = towerMat({ base: '#1c1f2e', lit: '#ffb060', density: 0.3, glow: 1.4 });
  const Z = -92; // facade plane
  steps(k, 'lime', 46, 9, 0.17, 0.62, [0, 0, Z + 7.5]); const H = 9 * 0.17; k.box('lime', 60, H, 16, [0, 0, Z - 6]); fountain(k, 'lime', [0, 0, -34], 4.2);
  const col = column(8.4, 0.46, 'corinthian', 20); for (let i = 0; i < 12; i++) { const x = (i - 5.5) * 3.1; k.put('lime', col, [x, H, Z + 0.4]); if (Math.abs(i - 5.5) > 0.6) { k.box('glass', 1.5, 3.4, 0.1, [x + 1.55 * (i < 6 ? -1 : 1) * 0 + 1.55, H + 0.4, Z - 2.3]); k.box('glass', 1.5, 1.9, 0.1, [x + 1.55, H + 4.9, Z - 2.3]); } }
  k.box('lime', 42, 9.4, 1, [0, H, Z - 3]); k.box('lime', 40, 0.9, 3.2, [0, H + 8.4, Z - 0.2]); k.box('lime', 41, 0.55, 3.8, [0, H + 9.3, Z - 0.2]); k.box('lime', 42, 0.25, 4.4, [0, H + 9.85, Z - 0.2]);
  for (let i = 0; i < 66; i++) k.box('lime', 0.3, 0.26, 0.3, [(i - 32.5) * 0.62, H + 9.62, Z + 1.75]);
  { const s = new THREE.Shape(); s.moveTo(-11, 0); s.lineTo(11, 0); s.lineTo(0, 3.1); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }); k.put('lime', g, [0, H + 10.1, Z - 1.6]); k.put('gold', new THREE.TorusGeometry(0.9, 0.08, 8, 40), [0, H + 11.2, Z + 1.5]); k.put('gold', new THREE.SphereGeometry(0.55, 24, 16), [0, H + 11.2, Z + 1.4], [0, 0, 0], [1, 1, 0.4]); for (const a of [-1, 1]) for (let i = 0; i < 7; i++) k.put('gold', lathe([[0.001, 0], [0.12, 0.25], [0.001, 0.6]], 6), [a * (1.15 + i * 0.05), H + 10.5 + i * 0.22, Z + 1.5], [0, 0, a * (-0.9 + i * 0.12)], [1, 1, 0.4]); }
  // drum and dome
  k.put('lime', new THREE.CylinderGeometry(6.2, 6.6, 3.4, 48), [0, H + 11.6, Z - 9]); for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; k.put('lime', column(3.1, 0.2, 'doric', 0), [Math.cos(a) * 6.7, H + 11, Z - 9 + Math.sin(a) * 6.7]); } k.put('roof', lathe([[6.9, 0], [6.9, 0.3], [6.2, 0.35], [6.05, 1.6], [5.4, 3.2], [4.2, 4.6], [2.6, 5.6], [1.2, 6.05], [1.1, 7.4], [0.7, 7.7], [0.1, 9.6], [0.001, 9.7]], 48), [0, H + 13.9, Z - 9]);
  for (const s of [-1, 1]) { // wings
    k.box('lime', 24, 6.6, 8, [s * 34, 0, Z - 4]); k.box('lime', 24.8, 0.5, 8.8, [s * 34, 6.6, Z - 4]); for (let i = 0; i < 8; i++) { const x = s * 34 + (i - 3.5) * 2.8; k.box('lime', 0.5, 6.4, 0.5, [x + 1.4, 0, Z + 0.1]); k.box('glass', 1.3, 2.1, 0.12, [x, 0.9, Z + 0.02]); k.box('glass', 1.3, 1.5, 0.12, [x, 4.2, Z + 0.02]); k.box('lime', 1.7, 0.18, 0.4, [x, 3.15, Z + 0.1]); }
    for (let i = 0; i < 9; i++) { const z = -26 - i * 6.2, x = s * (13.5 + i * 1.1); k.box('lime', 1.7, 0.7, 1.7, [x, 0, z]); k.put('trunk', new THREE.CylinderGeometry(0.09, 0.13, 2.2, 8), [x, 1.6, z]); for (let q = 0; q < 5; q++) k.put('leaf', leafBall(R.next() * 99), [x + R.range(-0.7, 0.7), 3.3 + R.range(-0.5, 0.9), z + R.range(-0.7, 0.7)], [0, R.next() * 6, 0], R.range(0.8, 1.25)); }
    for (let i = 0; i < 3; i++) balustrade(k, 'lime', 9, [s * (15 + i * 9.4), 0, -21.5], 1.0);
  }
  for (let i = 0; i < 46; i++) { const h = R.range(26, 78) * (0.55 + Math.abs(i - 22.5) / 40), x = (i - 22.5) * 13 + R.range(-3, 3); k.box('city', R.range(9, 18), h, R.range(8, 14), [x, 0, -230 - R.range(0, 90)]); }
  // flag avenue
  const F: FlagSpec[] = [], post = lathe([[0.16, 0], [0.16, 0.08], [0.09, 0.12], [0.055, 0.3], [0.035, 7.4]], 10); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const x = s * (3.3 + i * 0.95), z = -12.5 - i * i * 0.42 - i * 2.2; k.put('steel', post, [x, 0, z], [0, 0, 0], [1, 0.68, 1]); k.put('gold', new THREE.SphereGeometry(0.09, 12, 8), [x, 5.08, z]); F.push({ p: [x + 0.04, 4.95, z], w: 1.7, h: 1.12, i: (i * 3 + (s > 0 ? 1 : 0)) % 16, ry: 0.12 }); }
  // lamp posts and bollard uplights
  const G: Parameters<typeof glows>[1] = []; for (const s of [-1, 1]) for (const [x, z] of [[3.4, -9.6], [8.8, -10.6], [14.5, -12]]) { k.put('steel', lathe([[0.17, 0], [0.17, 0.2], [0.08, 0.32], [0.05, 0.7], [0.04, 3.3], [0.1, 3.36], [0.02, 3.44]], 12), [s * x, 0, z]); k.put('lamp', new THREE.SphereGeometry(0.17, 16, 12), [s * x, 3.62, z]); k.put('steel', new THREE.TorusGeometry(0.19, 0.012, 6, 24), [s * x, 3.62, z], [Math.PI / 2, 0, 0]); G.push({ p: [s * x, 3.62, z], s: [3.6, 3.6], c: '#ff9a48', i: 0.42 }); }
  // press barrier
  for (let i = 0; i < 26; i++) { const x = (i - 12.5) * 1.5; if (Math.abs(x) < 1.2) continue; k.put('steel', lathe([[0.15, 0], [0.15, 0.04], [0.03, 0.07], [0.028, 0.98], [0.05, 1.0], [0.05, 1.06], [0.001, 1.09]], 12), [x, 0, -6.6]); k.put('rope', new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 0.96, -6.6), new THREE.Vector3(x + 0.75, 0.62, -6.6), new THREE.Vector3(x + 1.5, 0.96, -6.6)), 10, 0.026, 7)); }
  k.mats.rope = new THREE.MeshStandardMaterial({ color: 0x5a0d14, roughness: 0.75 });
  // lectern in the distance
  k.put('dark', bevelBox(1.1, 1.05, 0.5, 0.05), [0, 0.52, -9.4]); k.box('gold', 1.2, 0.05, 0.6, [0, 1.05, -9.4]); for (const x of [-0.12, 0.12]) k.put('steel', new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6), [x, 1.28, -9.35], [0.5, 0, 0]);
  k.bake({ cast: [] }); flags(k, F, { wind: 1.15 });
  const s = sky({ top: '#141a33', mid: '#5b4a66', low: '#f08a4a', ground: '#1a1416', sunDir: [-0.27, 0.05, -1], sunCol: '#ff9440', cloudLit: '#ff9a62', cloudDark: '#1b1c2b', cover: 0.62, sunGlow: 0.95, sunSize: 0.022, strength: 1.0 }); k.group.add(s); k.ticks.push((t) => { (s.userData.u as any).uT.value = t; });
  const env = envFrom(eng, s, [{ p: [-6, 4, 5], s: [6, 6], c: '#ffb070', i: 2.2 }, { p: [7, 3, 4], s: [5, 5], c: '#7f9ae0', i: 1.3 }]);
  const C: CrowdSpec[] = []; for (let i = 0; i < 46; i++) { const x = (i - 22.5) * 0.78 + R.range(-0.2, 0.2); if (Math.abs(x) < 1.0) continue; C.push({ p: [x, 0, -7.4 - R.range(0, 0.5)], mode: R.chance(0.55) ? 1 : 2 }); C.push({ p: [x + 0.35, 0.05, -8.3 - R.range(0, 0.6)], mode: R.chance(0.5) ? 1 : 2, s: 1.04 }); }
  await crowd(k, C, { light: '#d8875a', amb: '#5a5a7e', people: [0, 3, 4, 5, 7, 12, 13, 14] });
  // camera flashes: a shuffled pool, brightness decays fast
  const fl = C.filter((c) => c.mode === 1).slice(0, 40), FG = glows(k, fl.map((c) => ({ p: [c.p[0], 1.62, c.p[2] + 0.12] as [number, number, number], s: [2.0, 2.0] as [number, number], c: '#dfe8ff', i: 0 }))), arr = FG.mesh.geometry.getAttribute('aC') as THREE.InstancedBufferAttribute, lv = new Float32Array(fl.length); let excite = 0.4;
  k.ticks.push((_t, dt) => { excite = Math.max(0.3, excite - dt * 0.5); for (let i = 0; i < lv.length; i++) { lv[i] *= Math.exp(-dt * 16); if (Math.random() < dt * 0.35 * excite) lv[i] = 1.6 + Math.random(); arr.setW(i, lv[i]); } arr.needsUpdate = true; });
  G.push({ p: [-34, 6, -150], s: [150, 46], c: '#ff8a40', i: 0.30 }, { p: [0, 4, Z + 9], s: [70, 12], c: '#ff9a50', i: 0.14, kind: 1 }); for (let i = 0; i < 5; i++) G.push({ p: [-10 + i * 5, 0.8, -12 - i], s: [16, 2.6], c: '#b08a86', i: 0.10, kind: 1 }); glows(k, G);
  weather(k, 'rain', 900, { c: [0, 0, -3], box: [18, 8, 12], col: '#ffd0a8', col2: '#a8b8e8', size: 0.02, speed: 9, wind: -1.2, lit: 0.55 });
  const floor = k.floor({ surface: 'marble', scale: 6, wet: 0.55, puddle: 0.55, reflect: 1, blur: 7, tint: 0xffffff, bump: 0.7 }, 170, 150, -58); floor.uRipple.value = 0.55;
  const L = lights(k, { key: '#ffdcb8', keyI: 3.1, keyDir: [-0.62, 0.78, 0.66], rim: '#ff8a4a', rimI: 3.6, rimDir: [-4, 3.2, -7], sky: '#7f8fc8', ground: '#5a4a48', ambI: 0.95, fill: '#c2d2ff', fillI: 0.95 });
  eng.scene.environment = env.texture; eng.scene.environmentIntensity = 0.55; eng.scene.fog = new THREE.FogExp2(0x9a5f4a, 0.0052);
  return finish(k, { id: 'summit', floor, key: L.key, wind: 5, rim: 0xffa060, ambience: 'rain', dust: 0, footstep: 'wet', pulse: (e) => { excite = Math.max(excite, e * 9); }, grade: { exposure: 1.02, contrast: 1.07, sat: 1.08, vignette: 0.36, bloom: 0.55, lift: new THREE.Vector3(0.004, 0.004, 0.012), gain: new THREE.Vector3(1.03, 1.0, 0.97) } });
}
