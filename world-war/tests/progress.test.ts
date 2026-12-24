import { describe, expect, it } from 'vitest';
import { FIGHTERS } from '../src/data/fighters';
import { Progress } from '../src/progression/save';
import { LADDER, bracket } from '../src/modes/flow';

const mem = (init = '') => { const m = new Map<string, string>(init ? [['world-war.save', init]] : []); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const win = (p: Progress, ranked = true, won = true) => p.record({ me: 'don', won, ranked, combo: 4 });
describe('progression', () => {
  it('unlocks each legend at exactly its win target, in order', () => {
    const p = new Progress(mem()), got: [string, number][] = []; for (let i = 1; i <= 50; i++) for (const id of win(p)) got.push([id, i]);
    expect(got).toEqual([['churchill', 3], ['caesar', 5], ['cleo', 8], ['napoleon', 12], ['alexander', 16], ['genghis', 20], ['joan', 25], ['lincoln', 30], ['adolf', 40], ['establishment', 50]]); expect(p.next).toBeNull();
  });
  it('starts with sixteen modern fighters open', () => { const p = new Progress(mem()); expect(FIGHTERS.filter((f) => p.isUnlocked(f.id)).length).toBe(16); });
  it('survives a reload', () => { const s = mem(), p = new Progress(s); for (let i = 0; i < 3; i++) win(p); p.data.settings.quality = 'low'; p.data.binds[0].LP = ['KeyZ']; p.arcadeClear('don', 'hard'); p.survivalRun({ fighter: 'don', wins: 4, score: 10, diff: 'normal', at: 1 }); p.save(); const q = new Progress(s); expect(q.isUnlocked('churchill')).toBe(true); expect(q.data.wins).toBe(3); expect(q.data.settings.quality).toBe('low'); expect(q.data.binds[0].LP).toEqual(['KeyZ']); expect(q.data.arcade.don).toEqual({ clears: 1, best: 'hard' }); expect(q.data.survival[0].wins).toBe(4); });
  it('ignores two-player and training results, resets the streak on a loss', () => { const p = new Progress(mem()); win(p, false); expect(p.data.wins).toBe(0); expect(p.data.matches).toBe(1); win(p); win(p); expect(p.data.streak).toBe(2); win(p, true, false); expect(p.data.streak).toBe(0); expect(p.data.bestStreak).toBe(2); });
  it('loads damaged saves and works without storage', () => { for (const bad of ['{', '[]', '{"wins":"x","settings":null,"binds":[1]}', 'null']) { const p = new Progress(mem(bad)); expect(p.data.wins).toBe(0); expect(p.data.binds[1].U).toEqual(['ArrowUp']); expect(p.data.settings.time).toBe(90); } const p = new Progress({ getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => {} }); win(p); expect(p.data.wins).toBe(1); });
});
describe('arcade', () => {
  it('is seven rivals and a legend, never yourself, getting harder', () => { const O = ['easy', 'normal', 'hard', 'legendary']; for (const f of FIGHTERS) { const b = bracket(f, FIGHTERS.find((x) => x.id === 'cleo')!); expect(b.length).toBe(8); expect(new Set(b).size).toBe(8); expect(b.includes(f)).toBe(false); expect(b[7].era).not.toBe('modern'); } for (const l of Object.values(LADDER)) { expect(l.length).toBe(8); l.forEach((d, i) => { if (i) expect(O.indexOf(d)).toBeGreaterThanOrEqual(O.indexOf(l[i - 1])); }); } });
});
