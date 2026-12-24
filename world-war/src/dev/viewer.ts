/** Development viewer: /viewer.html?ids=don,vlad&view=body|face|back|side&pose={json}&bind=1 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FighterView, loadFighter } from '../render/fighterView';
import { solve } from '../anim/rigpose';
import { poseOf } from '../anim/stance';
const q = new URLSearchParams(location.search), ids = (q.get('ids') ?? 'don').split(','), view = q.get('view') ?? 'body', poses: any[] = JSON.parse(q.get('pose') ?? '[{}]');
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); r.setPixelRatio(1); document.body.append(r.domElement);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
const s = new THREE.Scene(); s.background = new THREE.Color(0x23262c); const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.35;
const key = new THREE.DirectionalLight(0xffe2c0, 2.3); key.position.set(-3, 5, 5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -6; key.shadow.camera.right = 6; key.shadow.camera.top = 4; key.shadow.camera.bottom = -2; key.shadow.normalBias = 0.02; key.shadow.bias = -0.0004; s.add(key);
const rim = new THREE.DirectionalLight(0x86b4ff, 2.6); rim.position.set(3, 4, -5); s.add(rim);
const g = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: 0.6 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; s.add(g);
const N = Math.max(ids.length, poses.length), gap = view === "face" ? 0.72 : +(q.get('gap') ?? 1.35), face = +(q.get('f') ?? 1), cam = new THREE.PerspectiveCamera(view === 'face' ? 16 : 22, innerWidth / innerHeight, 0.05, 60);
const vs: FighterView[] = [];
for (let i = 0; i < N; i++) {
  const a = await loadFighter(ids[i % ids.length]), v = new FighterView(a); s.add(v.group); vs.push(v); const z = JSON.parse(q.get('zones') ?? 'null'); if (z) { v.u.uZoneA.value.set(z[0]); v.u.uZoneB.value.set(z[1]); v.u.uZoneC.value.set(z[2]); }
  const e = q.get('expr'); if (e) v.expr = { [e]: 1 }; const x = (i - (N - 1) / 2) * gap;
  if (q.get('bind')) { v.group.position.x = x; v.group.rotation.y = +(q.get('ry') ?? 0) * Math.PI / 180; continue; }
  const p = poseOf(poses[i % poses.length] ?? {}), j = solve(p, v.metrics); v.apply(j, p, x, 0, 0, face); v.teleport(); for (let k = 0; k < 90; k++) v.simulate(1 / 60, 0); for (let k = 0; k < 20; k++) v.commit(1 / 20, 1);
}
const cy = view === "face" ? +(q.get("cy") ?? 1.6) : 0.95, d = view === 'face' ? 3.2 * Math.max(1, N / 3.2) : Math.max(5.2, N * gap * 1.45), ry = view === 'back' ? Math.PI : +(q.get('cam') ?? 0) * Math.PI / 180;
cam.position.set(Math.sin(ry) * d, cy + (view === 'face' ? 0 : 0.25), Math.cos(ry) * d); cam.lookAt(0, cy, 0); r.render(s, cam); (window as any).__ready = true;
