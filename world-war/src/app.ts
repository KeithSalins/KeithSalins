import type { Cpu } from './ai/cpu';
import { Sound } from './audio/audio';
import type { Weight } from './combat/types';
import { damp } from './core/math';
import { BY_ID } from './data/fighters';
import { Input, Nav } from './input/input';
import { Match } from './modes/match';
import { Progress } from './progression/save';
import { Engine } from './render/engine';
import { Stage } from './render/stage';
import { FightScene } from './scene/fightScene';
import { Showcase, Spot } from './scene/showcase';
import { h, on } from './ui/dom';
import { Hud } from './ui/hud';
import { Touch } from './ui/touch';
import type { Cues, Screen } from './ui/widgets';

type Make = (app: App) => Screen;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Owns every long-lived system and decides which screen has the floor. Modes and screens never talk to each other directly. */
export class App {
  readonly eng: Engine; readonly stage: Stage; readonly fight: FightScene; readonly show: Showcase; readonly input: Input; readonly sound: Sound; readonly prog = new Progress(); readonly hud = new Hud(); readonly match: Match; readonly touch: Touch;
  private stack: Screen[] = []; private wipe = h('div.wipe.on'); private host = h('div.layer'); private toastEl = h('div.toast'); private fps = h('div.fps'); private hold = 0; private busy = false; private fpsT = 0; private fpsN = 0; shift = 0; private sh = 0; auto: Cpu | null = null; scenery = '';
  readonly cue: Cues = { move: () => this.sound.play('ui_move', { v: 0.5 }), ok: () => this.sound.play('ui_ok', { v: 0.8 }), back: () => this.sound.play('ui_back', { v: 0.7 }), deny: () => this.sound.play('ui_deny', { v: 0.6 }) };
  constructor(canvas: HTMLCanvasElement, private ui: HTMLElement) {
    this.eng = new Engine(canvas); this.stage = new Stage(this.eng); this.fight = new FightScene(this.eng, this.stage); this.fight.stop(); this.show = new Showcase(this.eng, this.stage); this.sound = new Sound(() => this.prog.data.settings); this.input = new Input(() => this.prog.data.binds); this.match = new Match(this); this.touch = new Touch(this.input, () => this.pauseRequest?.());
    ui.append(this.hud.el, this.touch.el, this.host, this.wipe, this.toastEl, this.fps, h('div.rotate', 'Turn your phone sideways to fight')); this.input.onNav = (n) => this.nav(n); this.input.onAny = () => this.sound.unlock(); this.input.onPads = () => this.toast(this.input.pads().length ? 'Controller connected' : 'Controller disconnected'); window.addEventListener('pointerdown', (e) => { this.sound.unlock(); if (e.pointerType === 'touch') this.input.last = 'touch'; }, true);
    document.addEventListener('visibilitychange', () => { this.sound.suspend(document.hidden); if (document.hidden) this.pauseRequest?.(); }); const fit = () => this.eng.resize(innerWidth, innerHeight); window.addEventListener('resize', fit); fit(); this.apply();
  }
  pauseRequest: (() => void) | null = null;
  get top(): Screen | undefined { return this.stack[this.stack.length - 1]; }
  /** Push settings into the systems that use them. */
  apply() { const s = this.prog.data.settings; if (this.eng.quality !== s.quality) this.eng.setQuality(s.quality); this.eng.autoRes = s.autoRes; this.eng.reflectOn = s.reflections; this.fight.dir.shakeScale = s.shake * (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1); this.hud.subtitles = s.subtitles; this.sound.levels(); this.fps.style.display = s.fps ? '' : 'none'; }
  private nav(n: Nav) { if (this.busy) return; if (this.input.fighting) { if (n.key === 'start') this.pauseRequest?.(); return; } this.top?.nav(n.key === 'start' ? { ...n, key: 'ok' } : n); }
  /** Overlay a screen on top of the current one. */
  push(make: Make) { const s = make(this); s.el.classList.add('screen'); if (this.stack.length) { s.el.classList.add('top'); on(this.top!.el, 'in', false); } this.stack.push(s); this.host.append(s.el); requestAnimationFrame(() => requestAnimationFrame(() => { if (this.top === s) s.el.classList.add('in'); })); return s; }
  pop() { const s = this.stack.pop(); if (s) this.drop(s); this.top?.el.classList.add('in'); }
  private drop(s: Screen) { s.leave?.(); s.el.classList.remove('in'); setTimeout(() => s.el.remove(), 300); }
  /** Remove every screen, leaving the fight visible. */
  clear() { while (this.stack.length) this.drop(this.stack.pop()!); }
  replace(make: Make) { this.clear(); return this.push(make); }
  /** Cover the picture, run `work` (loading, scene changes), then uncover. Input is ignored meanwhile. */
  async cut(work: () => Promise<void> | void) {
    this.busy = true; on(this.wipe, 'on', true); await wait(240); try { await work(); } catch (e) { console.error(e); this.toast('Something failed to load. Check your connection and try again.'); } this.busy = false; this.render(0.016); await wait(30); on(this.wipe, 'on', false);
  }
  /** Change screen together with the 3D backdrop behind it. */
  go(make: Make, scene?: { stage: string; spots: Spot[]; cam: Partial<Showcase['cam']>; then?: () => void }) {
    if (!scene) { this.replace(make); return Promise.resolve(); }
    return this.cut(async () => { this.pauseRequest = null; if (this.match.running) this.match.stop(); this.shift = 0; this.show.close(); await this.stage.load(scene.stage); this.scenery = scene.stage; this.show.open(scene.spots, scene.cam); this.replace(make); scene.then?.(); });
  }
  /** Freeze rendering while a full-screen card covers it, so loading gets the whole main thread. */
  suspend(v: boolean) { this.hold = v ? 1 : 0; }
  toast(t: string) { this.toastEl.textContent = t; on(this.toastEl, 'on', true); setTimeout(() => on(this.toastEl, 'on', false), 2600); }
  rumble(who: number, w: Weight) { const g = this.input.pads()[who] ?? (who === 0 ? this.input.pads()[0] : undefined); const k = { light: 0.2, heavy: 0.5, special: 0.7, ultimate: 1 }[w]; void (g as any)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 60 + k * 140, strongMagnitude: k, weakMagnitude: k * 0.6 })?.catch?.(() => {}); }
  lastP1() { const id = this.prog.data.last.p1; return this.prog.isUnlocked(id) ? BY_ID[id] : BY_ID.don; }
  /** One display frame: input, logic, picture. */
  frame(dt: number, now: number) {
    this.input.poll(now); this.top?.tick?.(dt); if (this.busy || this.hold) return; this.update(dt); this.render(dt); this.eng.adapt(now); this.fpsN++; if (now - this.fpsT > 500) { if (this.prog.data.settings.fps) this.fps.textContent = `${Math.round((this.fpsN * 1000) / (now - this.fpsT))} fps  ${this.eng.gl.info.render.calls} calls  ${(this.eng.gl.info.render.triangles / 1000) | 0}k tris  ${Math.round(this.eng.dyn * 100)}%`; this.fpsT = now; this.fpsN = 0; }
  }
  update(dt: number) {
    if (this.match.running) { this.match.update(dt); if (!this.prog.data.settings.bars) this.eng.fx.bars = 0; } else this.show.update(dt); const t = this.prog.data.settings.touch; this.touch.show(this.match.running && !this.match.paused && !this.match.over && (t === 'on' || (t === 'auto' && (this.input.last === 'touch' || matchMedia('(pointer: coarse)').matches))));
    this.sh = damp(this.sh, this.shift, 4, dt); const c = this.eng.camera; if (Math.abs(this.sh) > 0.002) c.setViewOffset(1000, 1000, -this.sh * 1000, 0, 1000, 1000); else if (c.view?.enabled) c.clearViewOffset();
  }
  render(dt: number) { if (this.stage.arena) this.eng.render(dt); }
}
