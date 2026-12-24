import type { Nav } from '../input/input';
import type { FighterDef } from '../combat/types';
import { ASSETS } from '../render/fighterView';
import { css, h, on } from './dom';

export interface Screen { el: HTMLElement; nav(n: Nav): void; tick?(dt: number): void; leave?(): void }
export interface Item { label: string; note?: string; off?: boolean; act?: () => void; value?: () => string; step?: (d: number) => void; slider?: { get: () => number; set: (v: number) => void }; hint?: string }
export const portrait = (id: string) => `${ASSETS}ui/portraits/${id}.webp`;
export interface Cues { move(): void; ok(): void; back(): void; deny(): void }

/** Vertical menu driven equally by keyboard, pad, mouse and touch. */
export class List {
  el = h('div.list'); i = 0; private rows: HTMLElement[] = [];
  constructor(public items: Item[], private cue: Cues, private opt: { set?: boolean; onMove?: (i: number) => void; onBack?: () => void } = {}) { this.build(); }
  build() {
    this.rows = this.items.map((it, i) => {
      const adj = (d: number) => (e: Event) => { e.stopPropagation(); this.focus(i); it.step?.(d); this.cue.move(); this.refresh(); };
      let val: HTMLElement | null = null; if (it.slider) { const b = h('div.bar', {}, h('i'), h('u')), drag = (e: PointerEvent) => { const r = b.getBoundingClientRect(); it.slider!.set(Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 20) / 20); this.refresh(); }; b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); this.focus(i); drag(e); b.onpointermove = drag; }; b.onpointerup = () => { b.onpointermove = null; this.cue.move(); }; val = h('div.val', b, h('b', { style: { 'min-width': '6rem' } })); } else if (it.step) val = h('div.val', h('button', { onclick: adj(-1), 'aria-label': 'Previous' }, '◀'), h('b'), h('button', { onclick: adj(1), 'aria-label': 'Next' }, '▶')); else if (it.value) val = h('div.val', h('b'));
      const r = h(`button.item${this.opt.set ? '.set' : ''}${it.off ? '.off' : ''}`, { onpointerenter: (e: PointerEvent) => { if (e.pointerType === 'mouse') this.focus(i); }, onclick: () => { this.focus(i, true); this.fire(); } }, it.label, it.note ? h('small', it.note) : null, val); r.tabIndex = -1; return r;
    });
    this.el.replaceChildren(...this.rows); this.i = Math.min(this.i, this.items.length - 1); this.focus(this.i, true); this.refresh();
  }
  refresh() { this.items.forEach((it, i) => { const b = this.rows[i].querySelector('.val b'); if (it.slider) { const v = it.slider.get(); (this.rows[i].querySelector('.bar i') as HTMLElement).style.width = v * 100 + '%'; (this.rows[i].querySelector('.bar u') as HTMLElement).style.left = v * 100 + '%'; if (b) b.textContent = Math.round(v * 100) + '%'; } else if (b && it.value) b.textContent = it.value(); }); }
  focus(i: number, quiet = false) { if (i === this.i && !quiet) return; this.i = i; this.rows.forEach((r, k) => on(r, 'on', k === i)); this.rows[i]?.scrollIntoView?.({ block: 'nearest' }); if (!quiet) this.cue.move(); this.opt.onMove?.(i); }
  fire() { const it = this.items[this.i]; if (it.off) return this.cue.deny(); if (it.act) { this.cue.ok(); it.act(); } else if (it.step) { it.step(1); this.cue.move(); this.refresh(); } }
  nav(n: Nav): boolean {
    const L = this.items.length; if (n.key === 'up' || n.key === 'down') { let k = this.i; for (let q = 0; q < L; q++) { k = (k + (n.key === 'up' ? L - 1 : 1)) % L; if (!this.items[k].off || true) break; } this.focus(k); return true; }
    if (n.key === 'left' || n.key === 'right') { const it = this.items[this.i], d = n.key === 'left' ? -1 : 1; if (it.slider) { it.slider.set(Math.round(Math.min(1, Math.max(0, it.slider.get() + d * 0.05)) * 20) / 20); this.refresh(); this.cue.move(); return true; } if (it.step) { it.step(d); this.refresh(); this.cue.move(); return true; } return false; }
    if (n.key === 'ok') { this.fire(); return true; } if (n.key === 'back' && this.opt.onBack) { this.cue.back(); this.opt.onBack(); return true; } return false;
  }
}
export function cell(f: FighterDef | null, o: { locked?: boolean; fresh?: boolean; onclick?: (e: Event) => void; onpointerenter?: (e: PointerEvent) => void } = {}) {
  const b = h(`button.cell${o.locked ? '.lock' : ''}${f ? '' : '.rnd'}`, { onclick: o.onclick, onpointerenter: o.onpointerenter, title: f ? (o.locked ? `Locked: ${f.unlock} wins` : f.name) : 'Random' }, f ? h('img', { src: portrait(f.id), alt: '', draggable: false }) : '?', o.locked ? h('div.lk', `${f!.unlock} WINS`) : null, o.fresh ? h('div.new', 'NEW') : null, h('div.tag.t0', 'P1'), h('div.tag.t1', 'P2')); b.tabIndex = -1; return b;
}
export function rates(f: FighterDef) { const row = (n: string, v: number) => [h('span', n), h('div.pips', Array.from({ length: 10 }, (_, i) => h(i < v ? 'i.f' : 'i')))]; return h('div.rate', row('STRENGTH', f.stats.str), row('SPEED', f.stats.spd), row('DEFENSE', f.stats.def), row('DIFFICULTY', f.stats.dif)); }
/** Shrink a one-line name until it fits. */
export function fit(e: HTMLElement, max: number) { requestAnimationFrame(() => { css(e, 'transform', 'none'); const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), w = e.scrollWidth / rem; if (w > max) css(e, 'transform', `scaleX(${max / w})`); }); }
export function logo(sm = false) {
  const t = h(`div.logo${sm ? '.sm' : ''}`); const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '-100 -100 200 200'); s.setAttribute('class', 'ring'); let p = ''; for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.283, r = i % 4 ? 90 : 86; p += `M${Math.cos(a) * r} ${Math.sin(a) * r}L${Math.cos(a) * 95} ${Math.sin(a) * 95}`; }
  s.innerHTML = `<defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c4"/><stop offset=".5" stop-color="#b98a3e"/><stop offset="1" stop-color="#5a3514"/></linearGradient></defs><g fill="none" stroke="url(#lg)"><circle r="97" stroke-width="2"/><circle r="80" stroke-width="1.4"/><path d="${p}" stroke-width="1.6"/><g stroke-width="1" opacity=".75"><ellipse rx="27" ry="80"/><ellipse rx="56" ry="80"/><path d="M0-80V80M-80 0H80M-69-40H69M-69 40H69"/></g></g><path d="M-14-80L6-38L-10-14L16 12L-2 38L10 80" fill="none" stroke="#c5202a" stroke-width="3.4"/>`; t.append(s);
  t.append(h('h1.metal', sm ? ['WORLD', h('br'), 'WAR'] : 'WORLD WAR'), h('div.sub', h('i'), 'The Ultimate Political Showdown', h('i'))); return t;
}
