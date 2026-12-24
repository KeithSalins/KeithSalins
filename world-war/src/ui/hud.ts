import type { World } from '../combat/world';
import { BTN, FighterDef, SimEvent } from '../combat/types';
import { HP_MAX } from '../combat/fighter';
import { damp } from '../core/math';
import { bump, css, h, hex, on } from './dom';
import { fit, portrait } from './widgets';

interface Side { hp: HTMLElement; now: HTMLElement; lag: HTMLElement; face: HTMLElement; pips: HTMLElement; sub: HTMLElement; segs: HTMLElement[]; en: HTMLElement; lab: HTMLElement; combo: HTMLElement; cn: HTMLElement; cd: HTMLElement; ct: HTMLElement; note: HTMLElement; buffs: HTMLElement; v: number; l: number; hold: number; m: number; cTimer: number; b: string }
const WORD = (n: number) => (n >= 15 ? 'LANDSLIDE' : n >= 11 ? 'SUPERMAJORITY' : n >= 8 ? 'MANDATE' : n >= 5 ? 'MAJORITY' : 'HITS');
/** In-fight overlay. Reads the world once per frame and only touches the DOM when a value has changed. */
export class Hud {
  el = h('div.hud.hide'); private s: [Side, Side]; private time = h('b', '90'); private clock: HTMLElement; private ann = h('div.ann'); private sup = h('div.sup'); private line = h('div.line'); private tLast = ''; subtitles = true; private annQ = 0; tr = h('div.tr'); private hist = h('div.hist'); data = h('div.data'); private histLast = -1; private histN = 0; training = false;
  constructor() {
    const mk = (i: number): Side => { const now = h('i.now'), lag = h('i.lag'), hp = h('div.hp', lag, now, h('div.sh')), face = h('div.face'), pips = h('div.pips2'), sub = h('div.sub'), segs = [0, 1, 2].map(() => h('div.seg', h('i'))), lab = h('div.lab'), en = h(`div.en.p${i}`, lab, segs), cn = h('b.metal', '0'), ct = h('span', 'HITS'), cd = h('p'), combo = h(`div.combo.p${i}`, cn, ct, cd), note = h(`div.note.p${i}`), buffs = h(`div.buffs.p${i}`); this.el.append(h(`div.plate.p${i}`, face, h('div.nm'), hp, pips, sub), en, combo, note, buffs); return { hp, now, lag, face, pips, sub, segs, en, lab, combo, cn, cd, ct, note, buffs, v: -1, l: 1, hold: 0, m: -1, cTimer: 0, b: '' }; };
    this.s = [mk(0), mk(1)]; this.clock = h('div.clock'); this.clock.innerHTML = '<svg viewBox="0 0 130 114"><path d="M65 3L122 36V78L65 111L8 78V36Z" fill="#0a0607d0" stroke="#c9a45c" stroke-width="1.6"/><path d="M65 11L115 40V74L65 103L15 74V40Z" fill="none" stroke="#c9a45c55"/></svg>'; this.clock.append(this.time); this.tr.append(this.hist); this.el.append(this.clock, this.ann, this.sup, this.line, this.tr, this.data);
  }
  begin(defs: [FighterDef, FighterDef], o: { training: boolean; rounds: number; labels: [string, string] }) {
    this.training = o.training; defs.forEach((d, i) => { const s = this.s[i]; s.face.replaceChildren(h('img', { src: portrait(d.id), alt: '' })); const nm = s.face.nextElementSibling as HTMLElement; nm.textContent = d.name; s.sub.textContent = o.labels[i]; s.pips.replaceChildren(...Array.from({ length: o.training ? 0 : o.rounds }, () => h('i'))); s.v = s.m = -1; s.l = 1; s.b = ''; s.combo.classList.remove('on'); s.note.classList.remove('go'); void fit; }); this.tLast = ''; on(this.clock, 'inf', o.training); for (const e of [this.ann, this.sup, this.line]) e.classList.remove('go'); this.tr.style.display = this.data.style.display = o.training ? '' : 'none'; this.hist.replaceChildren(); this.histLast = -1; this.el.classList.remove('hide');
  }
  show(v: boolean) { on(this.el, 'hide', !v); }
  event(e: SimEvent, w: World) {
    switch (e.k) {
      case 'hit': { const v = 1 - e.att; if (!e.block) { bump(this.s[v].face, 'hurt'); this.s[v].hold = 0.45; } if (e.counter) this.note(e.att, 'COUNTER HIT'); break; }
      case 'combo': { const s = this.s[e.who]; if (e.n >= 2) { s.cn.textContent = String(e.n); s.ct.textContent = WORD(e.n); s.cd.textContent = `${e.dmg} damage`; s.combo.classList.add('on'); if (!e.done) bump(s.combo, 'hit'); s.combo.classList.add('on'); s.cTimer = e.done ? 1.3 : 9; } break; }
      case 'note': this.note(e.who, e.text); break; case 'parry': this.note(e.who, 'COUNTER'); break; case 'armor': this.note(e.who, 'ARMOR'); break; case 'tech': this.note(0, 'THROW ESCAPE'); this.note(1, 'THROW ESCAPE'); break; case 'dizzy': this.note(1 - e.who, 'STUNNED'); break;
      case 'move': if (e.kind === 'special') this.note(e.who, (e.ex ? '★ ' : '') + e.name, hex(e.col)); break;
      case 'super': this.sup.replaceChildren(h('b.metal', e.name.toUpperCase()), h('span', e.line)); bump(this.sup, 'go'); break;
      case 'line': if (this.subtitles) { this.line.textContent = e.text; bump(this.line, 'go'); } break; case 'beat': if (e.line && this.subtitles) { this.line.textContent = e.line; bump(this.line, 'go'); } break;
      case 'announce': { const n = ++this.annQ; const ko = e.id === 'ko', d = ko ? 1.5 : e.id === 'fight' ? 0.75 : e.id === 'win' || e.id === 'perfect' ? 2.4 : 1.15; this.ann.replaceChildren(h('b.metal', e.text), e.sub ? h('span', e.sub) : ''); on(this.ann, 'ko', ko); on(this.ann, 'low', e.id === 'win' || e.id === 'perfect'); css(this.ann, '--d', d + 's'); bump(this.ann, 'go'); void n; break; }
      case 'roundEnd': this.wins(w); break;
    }
  }
  wins(w: World) { this.s.forEach((s, i) => [...s.pips.children].forEach((p, k) => on(p, 'w', k < w.wins[i]))); }
  note(i: number, t: string, col = '') { const n = this.s[i].note; n.textContent = t; n.style.color = col && `color-mix(in srgb, ${col} 45%, #fff3d2)`; bump(n, 'go'); }
  update(w: World, dt: number) {
    w.f.forEach((f, i) => {
      const s = this.s[i], v = Math.max(0, f.hp / HP_MAX); if (v !== s.v) { if (v > s.l) s.l = v; s.v = v; css(s.now, 'transform', `scaleX(${v})`); on(s.hp, 'low', v < 0.25 && v > 0); } if (s.hold > 0) s.hold -= dt; else if (s.l > v) { s.l = Math.max(v, damp(s.l, v - 0.02, 4.5, dt)); css(s.lag, 'transform', `scaleX(${s.l})`); } if (s.l === v) css(s.lag, 'transform', `scaleX(${v})`);
      if (f.meter !== s.m) { s.m = f.meter; s.segs.forEach((g, k) => { const q = Math.max(0, Math.min(1, f.meter / 100 - k)); css(g.firstElementChild as HTMLElement, 'transform', `scaleX(${q})`); on(g, 'f', q >= 1); }); on(s.en, 'max', f.meter >= 300); s.lab.textContent = f.meter >= 300 ? 'ULTIMATE READY' : ''; }
      if (s.cTimer > 0 && (s.cTimer -= dt) <= 0) s.combo.classList.remove('on'); const b = Object.keys(f.buffs).filter((k) => (f.buffs as any)[k] > 0).map((k) => ({ power: 'ATTACK +', speed: 'SPEED +', armor: 'ARMOR', regen: 'RECOVERY', meter: 'ENERGY +' })[k]).join('  '); if (b !== s.b) { s.b = b; s.buffs.textContent = b; }
    });
    const t = this.training || w.timer > 30000 ? '∞' : w.sudden ? '!' : String(Math.max(0, Math.ceil(w.timer / 60))); if (t !== this.tLast) { this.tLast = t; this.time.textContent = t; on(this.clock, 'hot', !this.training && w.timer <= 600); }
  }
  /** Training readouts: every change of input, how many frames it was held, and move data. */
  input(m: number, name: (b: number) => string) {
    if (m === this.histLast) { this.histN++; const f = this.hist.firstElementChild?.firstElementChild; if (f && this.histN < 1000) f.textContent = String(this.histN); return; } this.histLast = m; this.histN = 1; const dir = [[BTN.U, '↑'], [BTN.D, '↓'], [BTN.L, '←'], [BTN.R, '→']].filter(([b]) => m & (b as number)).map(([, s]) => s).join(''), act = [BTN.LP, BTN.HP, BTN.LK, BTN.HK, BTN.BL, BTN.SP, BTN.UL, BTN.EX].filter((b) => m & b).map(name).join(' + '); this.hist.prepend(h('div', h('i', '1'), h('b', dir || (act ? '' : '•')), h('b.a', act))); while (this.hist.children.length > 9) this.hist.lastElementChild!.remove();
  }
  frames(rows: [string, string][]) { const t = rows.map((r) => r.join('')).join(); if (this.data.dataset.t === t) return; this.data.dataset.t = t; this.data.replaceChildren(...rows.flatMap(([a, b]) => [h('span', a), h('b', b)])); }
}
