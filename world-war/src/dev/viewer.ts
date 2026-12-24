/** Development viewer: /viewer.html?ids=don,vlad&view=body|face|back|side&pose={json}&bind=1 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FighterView, loadFighter } from '../render/fighterView';
import { solve } from '../anim/rigpose';
import { poseOf } from '../anim/stance';
import { BY_ID, palette } from '../data/fighters';
const q = new URLSearchParams(location.search), ids = (q.get('ids') ?? 'don').split(','), view = q.get('view') ?? 'body', poses: any[] = JSON.parse(q.get('pose') ?? '[{}]');
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.setPixelRatio(1); document.body.append(r.domElement);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
const s = new THREE.Scene(); s.background = new THREE.Color(0x23262c); const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.35;
const key = new THREE.DirectionalLight(0xffe2c0, 2.3); key.position.set(-3, 5, 5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -6; key.shadow.camera.right = 6; key.shadow.camera.top = 4; key.shadow.camera.bottom = -2; key.shadow.normalBias = 0.02; key.shadow.bias = -0.0004; s.add(key);
const rim = new THREE.DirectionalLight(0x86b4ff, 2.6); rim.position.set(3, 4, -5); s.add(rim);
const g = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: 0.6 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; s.add(g);
const N = Math.max(ids.length, poses.length), gap = view === "face" ? 0.72 : +(q.get('gap') ?? 1.35), face = +(q.get('f') ?? 1), cam = new THREE.PerspectiveCamera(view === 'face' ? 16 : 22, innerWidth / innerHeight, 0.05, 60);
if (q.get('grid')) { // one column per fighter: portrait, front, back three-quarter and fighting stance, each with its own camera
  const cw = innerWidth / ids.length, rows = [0.40, 0.33, 0.27]; r.setScissorTest(true); let i = 0;
  for (const id of ids) {
    const a = await loadFighter(id), v = new FighterView(a); s.add(v.group); { const z = palette(BY_ID[id], +(q.get('pal') ?? 0)); v.u.uZoneA.value.setRGB(...z[0]); v.u.uZoneB.value.setRGB(...z[1]); v.u.uZoneC.value.setRGB(...z[2]); } const x0 = i * cw, H = innerHeight; let top = 0;
    rows.forEach((f, k) => {
      const h = H * f, y = H - top - h; top += h; const shots: number[][] = k === 0 ? [[x0, cw, 25]] : k === 1 ? [[x0, cw / 2, 12], [x0 + cw / 2, cw / 2, 200]] : [[x0, cw, 0]];
      if (k === 2) { v.group.position.set(0, 0, 0); v.group.rotation.set(0, 0, 0); const p = poseOf({}), j = solve(p, v.metrics); v.apply(j, p, 0, 0, 0, 1); v.teleport(); for (let n = 0; n < 60; n++) v.simulate(1 / 60, 0); for (let n = 0; n < 20; n++) v.commit(1 / 20, 1); }
      for (const [x, w, deg] of shots) {
        const c = new THREE.PerspectiveCamera(k === 0 ? 11 : 20, w / h, 0.05, 60), cy = k === 0 ? +(q.get('cy') ?? a.meta.height - 0.17) : 0.93, d = k === 0 ? 2.9 : Math.max(5.6, 1.75 / (w / h) / 0.352 * (k === 1 ? 0.62 : 0.8)), t = deg * Math.PI / 180;
        c.position.set(Math.sin(t) * d, cy + 0.05, Math.cos(t) * d); c.lookAt(0, cy, 0); r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.render(s, c);
      }
    }); s.remove(v.group); i++;
  }
  (window as any).__ready = true; throw new Error('done');
}
const vs: FighterView[] = [];
for (let i = 0; i < N; i++) {
  const a = await loadFighter(ids[i % ids.length]), v = new FighterView(a); s.add(v.group); vs.push(v); const z = JSON.parse(q.get('zones') ?? 'null'); if (z) { v.u.uZoneA.value.set(z[0]); v.u.uZoneB.value.set(z[1]); v.u.uZoneC.value.set(z[2]); }
  const e = q.get('expr'); if (e) v.expr = { [e]: 1 }; const x = (i - (N - 1) / 2) * gap;
  if (q.get('bind')) { v.group.position.x = x; v.group.rotation.y = +(q.get('ry') ?? 0) * Math.PI / 180; continue; }
  const p = poseOf(poses[i % poses.length] ?? {}), j = solve(p, v.metrics); v.apply(j, p, x, 0, 0, face); v.teleport(); for (let k = 0; k < 90; k++) v.simulate(1 / 60, 0); for (let k = 0; k < 20; k++) v.commit(1 / 20, 1);
}
const cy = view === "face" ? +(q.get("cy") ?? 1.6) : 0.95, d = view === 'face' ? 3.2 * Math.max(1, N / 3.2) : Math.max(5.2, N * gap * 1.45), ry = view === 'back' ? Math.PI : +(q.get('cam') ?? 0) * Math.PI / 180;
cam.position.set(Math.sin(ry) * d, cy + (view === 'face' ? 0 : 0.25), Math.cos(ry) * d); cam.lookAt(0, cy, 0); r.render(s, cam); (window as any).__ready = true;
