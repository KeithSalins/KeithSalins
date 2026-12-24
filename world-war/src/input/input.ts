import { BTN, Btn } from '../combat/types';
import type { Binding } from '../progression/save';

export type NavKey = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'alt' | 'start' | 'prev' | 'next';
export interface Nav { key: NavKey; who: 0 | 1 | -1; device: 'key' | 'pad' | 'touch'; repeat: boolean }
export const BTN_LIST = Object.keys(BTN) as Btn[];
export const BTN_NAME: Record<Btn, string> = { U: 'Jump', D: 'Crouch', L: 'Left', R: 'Right', LP: 'Light punch', HP: 'Heavy punch', LK: 'Light kick', HK: 'Heavy kick', BL: 'Block', SP: 'Special', UL: 'Ultimate', EX: 'Enhanced special' };
/** Standard gamepad mapping: face buttons strike, shoulders guard and cast. */
const PAD: [number, Btn][] = [[2, 'LP'], [3, 'HP'], [0, 'LK'], [1, 'HK'], [4, 'BL'], [5, 'SP'], [7, 'UL'], [6, 'EX'], [12, 'U'], [13, 'D'], [14, 'L'], [15, 'R']];
export const PAD_NAME: Record<Btn, string> = { U: '↑', D: '↓', L: '←', R: '→', LP: 'X', HP: 'Y', LK: 'A', HK: 'B', BL: 'LB', SP: 'RB', UL: 'RT', EX: 'LT' };
export function keyLabel(c: string): string {
  const M: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backslash: '\\', Backquote: '`', NumpadDecimal: 'NUM .', NumpadAdd: 'NUM +', NumpadSubtract: 'NUM -', NumpadMultiply: 'NUM *', NumpadDivide: 'NUM /', NumpadEnter: 'NUM ↵', Space: 'SPACE', ShiftLeft: 'L SHIFT', ShiftRight: 'R SHIFT', ControlLeft: 'L CTRL', ControlRight: 'R CTRL', AltLeft: 'L ALT', AltRight: 'R ALT', Enter: 'ENTER', Backspace: 'BKSP', CapsLock: 'CAPS', Tab: 'TAB' };
  return M[c] ?? c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'NUM ').toUpperCase();
}

/**
 * Keyboard, gamepad and touch, folded into one bit mask per player. Presses are latched until the next simulation tick reads
 * them, so a tap shorter than one frame still registers.
 */
export class Input {
  private down = new Set<string>(); private latch = [0, 0]; private codes: Map<string, number>[] = [new Map(), new Map()]; touch = 0; private touchLatch = 0;
  onNav: ((n: Nav) => void) | null = null; onAny: (() => void) | null = null; capture: ((code: string) => void) | null = null; onPads: (() => void) | null = null;
  /** true while a fight is running: keys then feed the simulation and only pause is treated as navigation */
  fighting = false; textFocus = false; solo = true; last: 'key' | 'pad' | 'touch' = 'key';
  private padMem: { id: string; b: boolean[]; dir: string; t: number }[] = []; padOwner: number[] = [];
  constructor(private binds: () => [Binding, Binding], target: Window = window) {
    this.rebind();
    target.addEventListener('keydown', (e) => this.key(e, true)); target.addEventListener('keyup', (e) => this.key(e, false)); target.addEventListener('blur', () => this.clear()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });
    target.addEventListener('gamepadconnected', () => this.onPads?.()); target.addEventListener('gamepaddisconnected', () => this.onPads?.());
  }
  rebind() { this.binds().forEach((b, i) => { this.codes[i].clear(); for (const k of BTN_LIST) for (const c of b[k] ?? []) if (c) this.codes[i].set(c, (this.codes[i].get(c) ?? 0) | BTN[k]); }); }
  clear() { this.down.clear(); this.latch = [0, 0]; this.touch = this.touchLatch = 0; }
  private key(e: KeyboardEvent, on: boolean) {
    if (e.metaKey || (e.ctrlKey && !e.code.startsWith('Control')) || /^F\d+$/.test(e.code)) return;
    if (!on) { this.down.delete(e.code); return; }
    if (this.capture) { e.preventDefault(); const c = this.capture; this.capture = null; c(e.code); return; }
    const bound = this.codes.some((m) => m.has(e.code)); if (bound || ['Space', 'Enter', 'Tab', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    this.last = 'key'; if (!e.repeat) { this.down.add(e.code); this.codes.forEach((m, i) => { this.latch[i] |= m.get(e.code) ?? 0; }); this.onAny?.(); }
    if (this.fighting) { if (!e.repeat && (e.code === 'Escape' || e.code === 'Enter')) this.onNav?.({ key: 'start', who: -1, device: 'key', repeat: false }); return; }
    const n = this.navOf(e.code); if (n && !(e.repeat && ['ok', 'back', 'alt', 'start'].includes(n.key))) this.onNav?.({ ...n, device: 'key', repeat: e.repeat });
  }
  private navOf(c: string): { key: NavKey; who: 0 | 1 | -1 } | null {
    const G: Record<string, NavKey> = { Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'back', Backspace: 'back', Tab: 'alt', KeyQ: 'prev', KeyE: 'next', PageUp: 'prev', PageDown: 'next' };
    for (const i of [0, 1] as const) { const m = this.codes[i].get(c) ?? 0; if (!m) continue; const k: NavKey | null = m & BTN.U ? 'up' : m & BTN.D ? 'down' : m & BTN.L ? 'left' : m & BTN.R ? 'right' : m & (BTN.LP | BTN.LK) ? 'ok' : m & (BTN.HP | BTN.HK) ? 'back' : m & BTN.SP ? 'alt' : null; if (k) return { key: k, who: i }; }
    return G[c] ? { key: G[c], who: -1 } : null;
  }
  /** Which player a pad drives: explicit owner, or first pad to P1 in solo play. In local versus one pad goes to P2 so keyboard and pad can share. */
  private owner(order: number, count: number) { return this.solo ? 0 : count === 1 ? 1 : order; }
  private padMask(g: Gamepad) { let m = 0; for (const [b, k] of PAD) if (g.buttons[b]?.pressed || (g.buttons[b]?.value ?? 0) > 0.4) m |= BTN[k]; const [x = 0, y = 0] = g.axes; if (x < -0.45) m |= BTN.L; if (x > 0.45) m |= BTN.R; if (y < -0.55) m |= BTN.U; if (y > 0.5) m |= BTN.D; return m; }
  pads(): Gamepad[] { try { return [...(navigator.getGamepads?.() ?? [])].filter((g): g is Gamepad => !!g && g.connected); } catch { return []; } }
  /** Poll once per rendered frame for menu navigation and pause. */
  poll(now: number) {
    this.pads().forEach((g, i, l) => {
      const mem = (this.padMem[g.index] ??= { id: g.id, b: [], dir: '', t: 0 }), who = this.owner(i, l.length) as 0 | 1, hit = (b: number) => !!g.buttons[b]?.pressed && !mem.b[b], m = this.padMask(g), emit = (key: NavKey, repeat = false) => { this.last = 'pad'; this.onAny?.(); this.onNav?.({ key, who, device: 'pad', repeat }); };
      if (hit(9)) emit('start'); if (!this.fighting) { if (hit(0)) emit('ok'); if (hit(1)) emit('back'); if (hit(3) || hit(2)) emit('alt'); if (hit(4)) emit('prev'); if (hit(5)) emit('next');
        const d = m & BTN.U ? 'up' : m & BTN.D ? 'down' : m & BTN.L ? 'left' : m & BTN.R ? 'right' : ''; if (d !== mem.dir) { mem.dir = d; mem.t = now + 380; if (d) emit(d as NavKey); } else if (d && now > mem.t) { mem.t = now + 110; emit(d as NavKey, true); } } else if (g.buttons.some((b, k) => b.pressed && !mem.b[k])) this.last = 'pad';
      mem.b = g.buttons.map((b) => b.pressed);
    });
  }
  /** Sampled by the simulation at 60 Hz. */
  read(): [number, number] {
    const o: [number, number] = [0, 0]; for (const i of [0, 1]) { for (const c of this.down) o[i] |= this.codes[i].get(c) ?? 0; o[i] |= this.latch[i]; this.latch[i] = 0; }
    this.pads().forEach((g, i, l) => { const w = this.owner(i, l.length); if (w < 2) o[w] |= this.padMask(g); }); o[0] |= this.touch | this.touchLatch; this.touchLatch = 0; return o;
  }
  press(b: number) { this.touch |= b; this.touchLatch |= b; this.last = 'touch'; this.onAny?.(); }
  release(b: number) { this.touch &= ~b; }
}
