import * as THREE from 'three';
import type { Engine } from './engine';
import { defaultGrade } from './engine';
import type { Arena } from '../arenas/kit';
import { evictSurfaces } from './surfaces';

const LOAD: Record<string, () => Promise<(e: Engine) => Promise<Arena>>> = {
  summit: () => import('../arenas/summit').then((m) => m.summit),
  palace: () => import('../arenas/palace').then((m) => m.palace),
  forbidden: () => import('../arenas/forbidden').then((m) => m.forbidden),
  frozen: () => import('../arenas/frozen').then((m) => m.frozen),
  colosseum: () => import('../arenas/colosseum').then((m) => m.colosseum),
  battlefield: () => import('../arenas/battlefield').then((m) => m.battlefield),
  vault: () => import('../arenas/vault').then((m) => m.vault),
};
/** Loads one arena at a time and releases the last one completely. */
export class Stage {
  arena: Arena | null = null; private want = '';
  constructor(readonly eng: Engine) {}
  async load(id: string): Promise<Arena> {
    if (this.arena?.id === id) return this.arena; this.want = id; const mk = await (LOAD[id] ?? LOAD.summit)(); this.clear(); const env = this.eng.scene.environment; const a = await mk(this.eng); if (this.want !== id && this.arena) { a.dispose(); return this.arena; }
    if (env && env !== this.eng.scene.environment) (env.userData.target ?? env).dispose(); this.arena = a; this.eng.scene.add(a.group); this.eng.grade = { ...defaultGrade(), ...a.grade }; evictSurfaces(a.surfaces); return a;
  }
  clear() { this.arena?.dispose(); this.arena = null; this.eng.noReflect.length = 0; }
  update(t: number, dt: number, camX: number) { const a = this.arena; if (!a) return; a.floor.tR.value = this.eng.refl.texture; a.floor.uM.value.copy(this.eng.reflMatrix); a.floor.uRefl.value = this.eng.reflecting ? 1 : 0; a.update(t, dt, camX); }
}
