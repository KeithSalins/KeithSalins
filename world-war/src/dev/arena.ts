/** Dev harness: one arena with two posed fighters. ?a=summit&ids=don,vlad&cam=x,y,z,ly&t=seconds&q=high */
import * as THREE from 'three';
import { Engine, Quality } from '../render/engine';
import { Stage } from '../render/stage';
import { FighterView, loadFighter } from '../render/fighterView';
import { BY_ID, palette } from '../data/fighters';
import { poseOf } from '../anim/stance';
import { solve } from '../anim/rigpose';
const q = new URLSearchParams(location.search), c = document.getElementById('c') as HTMLCanvasElement, e = new Engine(c), st = new Stage(e); e.setQuality((q.get('q') ?? 'high') as Quality); e.autoRes = false; e.resize(innerWidth, innerHeight);
(async () => {
  const a = await st.load(q.get('a') ?? 'summit'), ids = (q.get('ids') ?? 'don,vlad').split(',').filter(Boolean), sep = +(q.get('sep') ?? 1.6), V: FighterView[] = [];
  for (let i = 0; i < ids.length; i++) { const v = new FighterView(await loadFighter(ids[i])); const p = palette(BY_ID[ids[i]], +(q.get('pal') ?? 0)); v.u.uZoneA.value.setRGB(...p[0]); v.u.uZoneB.value.setRGB(...p[1]); v.u.uZoneC.value.setRGB(...p[2]); v.u.uRim.value.set(a.rim).multiplyScalar(0.55); e.scene.add(v.group); V.push(v); const f = i ? -1 : 1, pose = poseOf(BY_ID[ids[i]].stance), j = solve(pose, v.metrics); const x = i ? sep / 2 : -sep / 2; v.apply(j, pose, x, 0, 0, f); v.teleport(); for (let k = 0; k < 50; k++) { v.apply(j, pose, x, 0, 0, f); v.simulate(1 / 60, a.wind * 0.4); } v.commit(0.016, 1); a.floor.uBlob.value[i * 2].set(x + f * j.anL[0], j.anL[2], 0.2, 0.9); a.floor.uBlob.value[i * 2 + 1].set(x + f * j.anR[0], j.anR[2], 0.2, 0.9); a.floor.uBlob.value[4 + i].set(x, 0, 0.55, 0.45); }
  const [x, y, z, ly] = (q.get('cam') ?? '0,1.35,6.6,1.12').split(',').map(Number); e.camera.position.set(x, y, z); e.camera.lookAt(x * 0.8, ly, 0); const T = +(q.get('t') ?? 4); e.fx.focus = z; for (let i = 0; i < 3; i++) { st.update(T + i * 0.016, 0.016, 0); e.render(0.016); }
  (window as any).__ready = true; (window as any).__info = { ...e.info, tex: e.gl.info.memory.textures, geo: e.gl.info.memory.geometries }; console.log(JSON.stringify((window as any).__info));
})().catch((x) => { console.error(x); (window as any).__ready = true; });
