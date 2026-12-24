/** Asset tool: renders transparent portraits of the roster. window.shoot(id) returns a PNG data URL. Driven by tools/portraits.cjs. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FighterView, evictFighters, loadFighter } from '../render/fighterView';
import { BY_ID, palette } from '../data/fighters';
const c = document.getElementById('c') as HTMLCanvasElement, r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setClearColor(0, 0); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; r.shadowMap.enabled = true;
const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.3;
const L = (col: number, i: number, x: number, y: number, z: number, sh = false) => { const l = new THREE.DirectionalLight(col, i); l.position.set(x, y, z); if (sh) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); const k = l.shadow.camera; k.left = -1; k.right = 1; k.top = 2.2; k.bottom = -0.2; k.near = 0.1; k.far = 12; l.shadow.normalBias = 0.012; l.shadow.bias = -0.0003; } s.add(l); }; L(0xffe0bc, 3.0, -2.6, 3.6, 4, true); L(0xff8038, 5.5, 3.4, 2.6, -3.4); L(0x86acff, 3.6, -3.4, 2.4, -3); L(0xc0d0ff, 0.4, 2, 1, 4);
(window as any).shoot = async (id: string) => {
  const d = BY_ID[id], a = await loadFighter(id), v = new FighterView(a), z = palette(d, 0); v.u.uZoneA.value.setRGB(...z[0]); v.u.uZoneB.value.setRGB(...z[1]); v.u.uZoneC.value.setRGB(...z[2]); v.u.uRim.value.set(0xffb070).multiplyScalar(0.5); s.add(v.group);
  v.group.rotation.y = 0.42; v.group.updateMatrixWorld(true); const m = (v as any).head as THREE.Mesh, X: Record<string, number> = { angry: 0.35, smirk: 0.55 }; if (m?.morphTargetDictionary) for (const k in X) if (k in m.morphTargetDictionary) m.morphTargetInfluences![m.morphTargetDictionary[k]] = X[k];
  const h = v.bones.Head.getWorldPosition(new THREE.Vector3()), cam = new THREE.PerspectiveCamera(15, 0.8, 0.05, 20); cam.position.set(h.x, h.y + 0.03, 2.9); cam.lookAt(h.x, h.y - 0.035, 0); r.render(s, cam); const u = c.toDataURL('image/png'); s.remove(v.group); v.dispose(); evictFighters([]); return u;
};
(window as any).ids = Object.keys(BY_ID); (window as any).__ready = true;
