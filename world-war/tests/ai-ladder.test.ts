import { expect, it } from 'vitest';
import { FIGHTERS } from '../src/data/fighters';
import type { Difficulty } from '../src/ai/cpu';
import { play } from './play';
it('difficulty ladder holds', () => { const L: Difficulty[] = ['easy', 'normal', 'hard', 'legendary']; for (let k = 0; k < 3; k++) { let win = 0; const N = 16; for (let i = 0; i < N; i++) { const r = play((i * 5) % 26, (i * 11 + 3) % 26, L[k + 1], L[k], i + 40); if (r.w.winner === 0) win++; } console.log(L[k + 1], 'beats', L[k], win / N); expect(win / N).toBeGreaterThan(0.5); } }, 60000);
