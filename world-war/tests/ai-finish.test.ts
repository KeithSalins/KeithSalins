import { expect, it } from 'vitest';
import { FIGHTERS } from '../src/data/fighters';
import type { Difficulty } from '../src/ai/cpu';
import { play } from './play';
it('every fighter can finish a match', () => { const t0 = performance.now(); let ticks = 0, over = 0, maxJ = 0; for (let i = 0; i < 26; i++) { const r = play(i, (i + 7) % 26, 'hard', 'hard', i + 1); ticks += r.n; maxJ = Math.max(maxJ, r.maxJump); if (r.w.phase === 'over') over++; expect(r.w.f[0].stats.hits + r.w.f[1].stats.hits).toBeGreaterThan(10); if (i === 1) console.log(JSON.stringify(r.st)); } console.log('avg secs', ticks / 26 / 60, 'us/tick', ((performance.now() - t0) * 1000) / ticks, 'max pelvis move/frame', maxJ.toFixed(3)); expect(over).toBe(26); });
