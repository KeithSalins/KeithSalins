/** Dev harness: deterministic fight stepped from Playwright. window.go(ticks, inputs?) then screenshot. */
import { Engine, Quality } from '../render/engine';
import { Stage } from '../render/stage';
import { FightScene } from '../scene/fightScene';
import { BY_ID } from '../data/fighters';
import { Cpu, Difficulty } from '../ai/cpu';
import { BTN } from '../combat/types';
const q = new URLSearchParams(location.search), c = document.getElementById('c') as HTMLCanvasElement, e = new Engine(c), st = new Stage(e); e.autoRes = false; e.setQuality((q.get('q') ?? 'high') as Quality); e.resize(innerWidth, innerHeight); const W = window as any;
(async () => {
  await st.load(q.get('arena') ?? 'summit'); const s = new FightScene(e, st); const ids = (q.get('ids') ?? 'don,vlad').split(','); await s.start([BY_ID[ids[0]], BY_ID[ids[1]]], [+(q.get('p0') ?? 0), +(q.get('p1') ?? 0)], { seed: +(q.get('seed') ?? 7), skipIntro: !q.has('intro'), training: q.has('training'), meter: [300, 300] });
  const d = (q.get('d') ?? 'hard') as Difficulty, cpu = [new Cpu(s.world, 0, d, 5), new Cpu(s.world, 1, d, 9)]; let script: number[][] | null = null, k = 0; W.world = s.world; W.scene = s; W.eng = e; W.BTN = BTN;
  /** script: [[ticks, p0mask, p1mask], ...] overrides the CPUs */
  W.go = (n: number, scr?: number[][]) => { if (scr) { script = scr; k = 0; } for (let i = 0; i < n; i++) { s.update(1 / 60, () => { if (!script) return [cpu[0].tick(), cpu[1].tick()]; let t = k++; for (const r of script) { if (t < r[0]) return [r[1], r[2] ?? 0]; t -= r[0]; } return [0, 0]; }); } e.render(1 / 60); const f = s.world.f; return `${s.world.phase} ${s.world.timer} ${f.map((x) => `${x.state}:${x.move?.name ?? ''}@${x.t} hp${Math.round(x.hp)}`).join(' | ')} calls ${e.info.calls} tris ${e.info.tris}`; };
  W.until = (pred: string, max = 4000, extra = 0) => { const p = new Function('w', 's', 'return ' + pred) as any; let i = 0; for (; i < max && !p(s.world, s); i++) s.update(1 / 60, () => [cpu[0].tick(), cpu[1].tick()]); return i + ' ' + W.go(extra); };
  W.go(1); W.__ready = true;
})().catch((x) => { console.error(x); W.__ready = true; });
