import * as THREE from 'three';
import type { Engine } from '../render/engine';
import { Arena, Kit, envFrom, finish, glows, lathe, lights, sky, weather } from './kit';

/** The selection hall: black marble, slow smoke, thin gold inlay and two hard rim lights. */
export async function vault(eng: Engine): Promise<Arena> {
  const k = new Kit(eng, 77); k.mat('dark', 'marble', { scale: 4, tint: 0x4a4650 }); k.mat('gold', 'gold', { scale: 1 }); k.mats.black = new THREE.MeshStandardMaterial({ color: 0x08070a, roughness: 0.6 });
  for (let i = -6; i <= 6; i++) { if (!i) continue; const x = i * 2.3 + Math.sign(i) * 0.6; k.put('dark', new THREE.CylinderGeometry(0.42, 0.46, 9, 24), [x, 4.5, -8.5 - Math.abs(i) * 0.1]); k.put('gold', new THREE.TorusGeometry(0.46, 0.035, 8, 36).rotateX(Math.PI / 2), [x, 0.5, -8.5 - Math.abs(i) * 0.1]); k.put('gold', new THREE.TorusGeometry(0.45, 0.02, 8, 36).rotateX(Math.PI / 2), [x, 0.66, -8.5 - Math.abs(i) * 0.1]); } k.box('black', 60, 12, 0.4, [0, 0, -12]);
  for (const s of [-1, 1]) { k.put('dark', lathe([[1.15, 0], [1.15, 0.05], [1.08, 0.09], [0.001, 0.09]], 64), [s * 2.35, 0, 0]); k.put('gold', new THREE.TorusGeometry(1.11, 0.013, 6, 90).rotateX(Math.PI / 2), [s * 2.35, 0.088, 0]); }
  k.bake(); const s = sky({ top: '#020203', mid: '#08060a', low: '#140a0c', ground: '#020202', sunDir: [0, 0.3, -1], sunCol: '#3a1410', cloudLit: '#1a1014', cloudDark: '#040305', cover: 0.4, sunGlow: 0.3 }); s.visible = true;
  const env = envFrom(eng, s, [{ p: [-6, 5, 5], s: [5, 7], c: '#ffd9a8', i: 3.4 }, { p: [7, 4, 3], s: [3, 7], c: '#c9d6ff', i: 2.2 }, { p: [0, 7, -2], s: [9, 2], c: '#ffb070', i: 2.4 }, { p: [0, 2, -8], s: [18, 3], c: '#7a1a14', i: 1.5 }]);
  const G: Parameters<typeof glows>[1] = []; for (let i = 0; i < 9; i++) G.push({ p: [-9 + i * 2.25, 0.9 + (i % 3) * 0.7, -3.5 - (i % 4) * 1.1], s: [9, 3.6], c: i % 2 ? '#7a2a20' : '#6a5a58', i: 0.5, kind: 1 }); for (const q of [-1, 1]) G.push({ p: [q * 2.35, 2.6, -1.6], s: [3.4, 7], c: '#ffcf90', i: 0.22, kind: 2 }, { p: [q * 6, 3.4, -7.4], s: [7, 9], c: '#a01c18', i: 0.75 }); G.push({ p: [0, 2.4, -7.6], s: [11, 9], c: '#c0662a', i: 0.6 }); glows(k, G);
  weather(k, 'embers', 90, { c: [0, 0, -1], box: [12, 5, 6], col: '#ff9a40', col2: '#ffd080', size: 0.011, speed: 0.35, wind: 0.15, lit: 0.9 }); weather(k, 'dust', 90, { c: [0, 0, -1], col: '#ffd8a8', size: 0.014, speed: 0.25, wind: 0.2, lit: 0.6 });
  const floor = k.floor({ surface: 'marble', scale: 5, wet: 0.95, puddle: 0.2, reflect: 1, blur: 4.5, tint: 0x50484c, bump: 0.2 }, 60, 40, -8);
  const L = lights(k, { key: '#ffe6c8', keyI: 4.6, keyDir: [-0.5, 0.75, 0.9], rim: '#ff7a3a', rimI: 5.2, rimDir: [4, 3.4, -5], sky: '#6a7090', ground: '#3a2018', ambI: 0.95, fill: '#b8c8ff', fillI: 1.5 }); const r2 = new THREE.DirectionalLight('#8fb0ff', 3.4); r2.position.set(-5, 3, -5); k.group.add(r2);
  eng.scene.environment = env.texture; eng.scene.environmentIntensity = 0.95; eng.scene.fog = new THREE.FogExp2(0x0a0607, 0.055);
  return finish(k, { id: 'vault', floor, key: L.key, wind: 0.6, rim: 0xffb070, ambience: '', dust: 0, footstep: 'stone', grade: { exposure: 1.2, contrast: 1.1, sat: 1.04, vignette: 0.38, bloom: 0.6 } });
}
