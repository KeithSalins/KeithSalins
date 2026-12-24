import '@fontsource/cinzel/latin-600.css';
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/cinzel/latin-900.css';
import '@fontsource/oswald/latin-400.css';
import '@fontsource/oswald/latin-500.css';
import '@fontsource/oswald/latin-600.css';
import './ui/style.css';
import { App } from './app';
import { boot } from './modes/flow';

const fail = (t: string) => { const e = document.getElementById('boot')!; e.textContent = t; e.style.display = 'flex'; };
async function start() {
  const canvas = document.getElementById('view') as HTMLCanvasElement; if (!document.createElement('canvas').getContext('webgl2')) return fail('This game needs WebGL 2. Turn on hardware acceleration or try a current version of Chrome, Edge, Firefox or Safari.');
  const app = new App(canvas, document.getElementById('ui')!); if (import.meta.env.DEV) (window as any).app = app;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('The graphics driver reset. Reload the page to continue; your progress is saved.'); });
  await boot(app); document.getElementById('boot')!.remove(); let last = performance.now(); let dead = 0;
  const loop = (now: number) => { requestAnimationFrame(loop); if ((app as any).manual) return; const dt = Math.min(0.1, Math.max(0.0001, (now - last) / 1000)); last = now; try { app.frame(dt, now); dead = 0; } catch (e) { if (dead++ < 3) console.error(e); } }; requestAnimationFrame(loop);
}
start().catch((e) => { console.error(e); fail('The game could not start. Reload the page to try again.'); });
