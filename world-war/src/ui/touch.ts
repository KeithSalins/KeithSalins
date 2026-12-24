import { BTN } from '../combat/types';
import type { Input } from '../input/input';
import { h, on } from './dom';

/** On-screen stick and buttons. Every finger is tracked separately, so moving and attacking together works. */
export class Touch {
  el = h('div.touch');
  constructor(input: Input, pause: () => void) {
    const knob = h('i'), st = h('div.stick', knob); let id = -1, dir = 0; const DIRS = BTN.U | BTN.D | BTN.L | BTN.R; const move = (e: PointerEvent) => { const r = st.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } knob.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`; let m = 0; if (l > 0.3) { if (x > 0.38) m |= BTN.R; if (x < -0.38) m |= BTN.L; if (y < -0.5) m |= BTN.U; if (y > 0.45) m |= BTN.D; } if (m !== dir) { input.release(DIRS); if (m) input.press(m); dir = m; } };
    st.onpointerdown = (e) => { e.preventDefault(); id = e.pointerId; st.setPointerCapture(id); move(e); }; st.onpointermove = (e) => { if (e.pointerId === id) move(e); }; st.onpointerup = st.onpointercancel = (e) => { if (e.pointerId !== id) return; id = -1; dir = 0; input.release(DIRS); knob.style.transform = ''; };
    const B: [string, number, number, number, string?][] = [['LP', BTN.LP, 35, 27], ['HP', BTN.HP, 20, 33], ['LK', BTN.LK, 32, 9], ['HK', BTN.HK, 16, 15], ['BLOCK', BTN.BL, 50, 14], ['SP', BTN.SP, 6, 44, 'sp'], ['EX', BTN.EX, 23, 51, 'sp'], ['ULT', BTN.UL, 6, 62, 'sp']];
    for (const [t, b, r, y, c] of B) { const e = h(`div.tb${c ? '.' + c : ''}`, { style: { right: `calc(${r}vh + env(safe-area-inset-right))`, bottom: y + 'vh', ...(t === 'BLOCK' ? { 'font-size': '2.6vh' } : {}) } }, t); e.onpointerdown = (q) => { q.preventDefault(); e.setPointerCapture(q.pointerId); input.press(b); on(e, 'd', true); }; e.onpointerup = e.onpointercancel = () => { input.release(b); on(e, 'd', false); }; this.el.append(e); }
    this.el.append(st, h('div.tp', { onpointerdown: (e: Event) => { e.preventDefault(); pause(); } }, h('i'), h('i')));
  }
  show(v: boolean) { on(this.el, 'on', v); }
}
