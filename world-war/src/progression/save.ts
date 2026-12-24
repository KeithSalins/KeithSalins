import type { Difficulty } from '../ai/cpu';
import type { Btn } from '../combat/types';
import { FIGHTERS } from '../data/fighters';
import type { Quality } from '../render/engine';

export type Binding = Record<Btn, string[]>;
export interface Settings {
  quality: Quality; autoRes: boolean; shake: number; bars: boolean; fps: boolean; subtitles: boolean; reflections: boolean;
  master: number; music: number; sfx: number; voice: number;
  time: number; rounds: number; touch: 'auto' | 'on' | 'off'; difficulty: Difficulty;
}
export interface SurvivalRun { fighter: string; wins: number; score: number; diff: Difficulty; at: number }
export interface Save {
  v: number; matches: number; wins: number; losses: number; streak: number; bestStreak: number; maxCombo: number; perfects: number; ultFinishes: number; playTime: number;
  unlocked: string[]; fresh: string[]; used: Record<string, number>; won: Record<string, number>; starred: string[];
  arcade: Record<string, { clears: number; best: Difficulty }>; survival: SurvivalRun[]; palettes: Record<string, number>; last: { p1: string; p2: string; arena: string };
  settings: Settings; binds: [Binding, Binding];
}
/** P2 carries two layouts at once: the numpad and a letter cluster for keyboards without one. */
export const DEFAULT_BINDS = (): [Binding, Binding] => [
  { U: ['KeyW'], D: ['KeyS'], L: ['KeyA'], R: ['KeyD'], LP: ['KeyF'], HP: ['KeyG'], LK: ['KeyH'], HK: ['KeyJ'], BL: ['KeyR'], SP: ['KeyT'], UL: ['KeyY'], EX: ['KeyE'] },
  { U: ['ArrowUp'], D: ['ArrowDown'], L: ['ArrowLeft'], R: ['ArrowRight'], LP: ['Numpad1', 'KeyM'], HP: ['Numpad2', 'Comma'], LK: ['Numpad3', 'Period'], HK: ['Numpad4', 'Slash'], BL: ['Numpad5', 'KeyL'], SP: ['Numpad6', 'Semicolon'], UL: ['Numpad0', 'Quote'], EX: ['NumpadDecimal', 'KeyP'] },
];
const DEFAULTS = (): Save => ({
  v: 1, matches: 0, wins: 0, losses: 0, streak: 0, bestStreak: 0, maxCombo: 0, perfects: 0, ultFinishes: 0, playTime: 0, unlocked: [], fresh: [], used: {}, won: {}, starred: [], arcade: {}, survival: [], palettes: {}, last: { p1: 'don', p2: 'vlad', arena: 'summit' },
  settings: { quality: 'high', autoRes: true, shake: 1, bars: true, fps: false, subtitles: true, reflections: true, master: 0.9, music: 0.55, sfx: 0.85, voice: 0.9, time: 90, rounds: 2, touch: 'auto', difficulty: 'normal' }, binds: DEFAULT_BINDS(),
});
const KEY = 'world-war.save';
const ORDER: Difficulty[] = ['easy', 'normal', 'hard', 'legendary'];
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
/** Fill a stored save from defaults, ignoring anything with the wrong type, so old or damaged saves still load. */
export function merge<T>(d: T, s: unknown): T {
  if (Array.isArray(d)) return (Array.isArray(s) ? s : d) as T; if (!obj(d)) return (typeof s === typeof d && !(typeof s === 'number' && !Number.isFinite(s)) ? s : d) as T; if (!obj(s)) return d;
  const o: any = { ...d }; for (const k in d) o[k] = merge((d as any)[k], s[k]); if (!Object.keys(d as object).length) Object.assign(o, s); return o;
}

/** Progress, settings and records. Everything lives in localStorage and survives a reload; play continues if storage is blocked. */
export class Progress {
  data: Save; private timer = 0; onSave: (() => void) | null = null;
  constructor(private store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = safeStorage()) {
    let raw: unknown = null; try { raw = JSON.parse(this.store?.getItem(KEY) ?? 'null'); } catch { /* damaged save: start clean */ } const d = DEFAULTS(); this.data = merge(d, raw); const b = this.data.binds; this.data.binds = [merge(d.binds[0], b?.[0]), merge(d.binds[1], b?.[1])]; this.sync(false);
  }
  save() { try { this.store?.setItem(KEY, JSON.stringify(this.data)); } catch { /* quota or privacy mode */ } this.onSave?.(); }
  /** Debounced write for sliders. */
  soon() { clearTimeout(this.timer); this.timer = setTimeout(() => this.save(), 250) as unknown as number; }
  reset() { const s = this.data.settings, b = this.data.binds; this.data = DEFAULTS(); this.data.settings = s; this.data.binds = b; this.save(); }
  isUnlocked(id: string) { const f = FIGHTERS.find((x) => x.id === id); return !!f && (!f.unlock || this.data.unlocked.includes(id)); }
  get next() { return FIGHTERS.filter((f) => f.unlock && !this.data.unlocked.includes(f.id)).sort((a, b) => a.unlock! - b.unlock!)[0] ?? null; }
  /** Unlock everyone whose win target has been reached. Returns the newly unlocked ids in order. */
  private sync(announce = true) { const got = FIGHTERS.filter((f) => f.unlock && this.data.wins >= f.unlock && !this.data.unlocked.includes(f.id)).sort((a, b) => a.unlock! - b.unlock!).map((f) => f.id); this.data.unlocked.push(...got); if (announce) this.data.fresh.push(...got); return got; }
  /** Record a finished match. `ranked` is false for two-player and training sessions, which count as played but never towards wins. */
  record(r: { me: string; won: boolean; ranked: boolean; combo: number; perfect?: boolean; ult?: boolean }): string[] {
    const d = this.data; d.matches++; d.used[r.me] = (d.used[r.me] ?? 0) + 1; d.maxCombo = Math.max(d.maxCombo, r.combo); let got: string[] = [];
    if (r.ranked) { if (r.won) { d.wins++; d.streak++; d.bestStreak = Math.max(d.bestStreak, d.streak); d.won[r.me] = (d.won[r.me] ?? 0) + 1; if (r.perfect) d.perfects++; if (r.ult) d.ultFinishes++; got = this.sync(); } else { d.losses++; d.streak = 0; } } this.save(); return got;
  }
  arcadeClear(id: string, diff: Difficulty) { const a = this.data.arcade[id] ?? { clears: 0, best: diff }; a.clears++; if (ORDER.indexOf(diff) > ORDER.indexOf(a.best)) a.best = diff; this.data.arcade[id] = a; this.save(); }
  survivalRun(r: SurvivalRun) { const l = this.data.survival; const best = !l.length || r.wins > l[0].wins || (r.wins === l[0].wins && r.score > l[0].score); l.push(r); l.sort((a, b) => b.wins - a.wins || b.score - a.score); l.length = Math.min(8, l.length); this.save(); return best && r.wins > 0; }
  favourite() { return Object.entries(this.data.used).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; }
  seen(id: string) { const i = this.data.fresh.indexOf(id); if (i >= 0) { this.data.fresh.splice(i, 1); this.save(); } }
}
function safeStorage(): Storage | null { try { const s = globalThis.localStorage; s.setItem('ww.t', '1'); s.removeItem('ww.t'); return s; } catch { return null; } }
