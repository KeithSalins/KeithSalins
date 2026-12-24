import { expect, it } from 'vitest';
import { FIGHTERS } from '../src/data/fighters';
import type { Difficulty } from '../src/ai/cpu';
import { play } from './play';
it('roster balance', () => { const wins = FIGHTERS.map(() => 0), n = FIGHTERS.map(() => 0); for (let i = 0; i < 26; i++) for (let k = 1; k < 26; k += 3) { const j = (i + k) % 26, r = play(i, j, 'hard', 'hard', i * 31 + k); n[i]++; n[j]++; wins[r.w.winner === 0 ? i : j]++; } console.log(FIGHTERS.map((f, i) => `${f.id}:${Math.round((wins[i] / n[i]) * 100)}`).join(' ')); }, 60000);
