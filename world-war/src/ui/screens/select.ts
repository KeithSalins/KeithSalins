import { DIFFS } from '../../ai/cpu';
import type { App } from '../../app';
import type { FighterDef } from '../../combat/types';
import { ARENAS, BY_ID, FIGHTERS, palette } from '../../data/fighters';
import type { Spot } from '../../scene/showcase';
import { ASSETS } from '../../render/fighterView';
import { bump, h, lin, on } from '../dom';
import { Screen, cell, fit, portrait, rates } from '../widgets';
import { DIFF_NAME, cyc, foot } from './menus';

const COLS = 9;
export const SELECT_SCENE: { stage: string; spots: Spot[]; cam: { fov: number } } = { stage: 'vault', spots: [{ x: -1.62, face: 1, yaw: -0.5 }, { x: 1.62, face: -1, yaw: 0.5 }], cam: { fov: 27 } };
export const SELECT_CAM: [[number, number, number], [number, number, number], number] = [[0, 1.15, 6.4], [0, 0.72, 0], 27];
export interface Pick { def: FighterDef; pal: number }
export interface SelectOpts { title: string; sub: string; sides: 'solo' | 'cpu' | 'dummy' | 'local'; rival?: FighterDef; rivalText?: string; done: (p: [Pick, Pick | null]) => void; back: () => void }

/** Character select. One grid, one or two cursors, live 3D previews on both sides. */
export function select(o: SelectOpts) {
  return (app: App): Screen => {
    const N = FIGHTERS.length, P = app.prog, d = P.data; const cur = [Math.max(0, FIGHTERS.findIndex((f) => f.id === app.lastP1().id)), Math.max(0, FIGHTERS.findIndex((f) => f.id === (P.isUnlocked(d.last.p2) ? d.last.p2 : 'vlad')))], pal = [d.palettes[FIGHTERS[cur[0]].id] ?? 0, 0], ready = [false, false], pick: (Pick | null)[] = [null, null]; let finished = false, spin = 0; const two = o.sides !== 'solo';
    const cells = [...FIGHTERS, null].map((f, i) => cell(f, { locked: !!f && !P.isUnlocked(f.id), fresh: !!f && d.fresh.includes(f.id), onclick: () => { const w = active(); if (w < 0) return; if (app.input.last === 'touch' && cur[w] !== i) { move(w, i); return; } move(w, i); confirm(w); }, onpointerenter: (e) => { const w = active(); if (e.pointerType === 'mouse' && w >= 0) move(w, i); } }));
    const side = (i: number) => { const e = h(`div.who.${i ? 'r' : 'l'}`); return e; }, who = [side(0), side(1)], diffB = h('button.btn.q', { tabIndex: -1, onclick: () => { d.settings.difficulty = cyc(DIFFS, d.settings.difficulty, 1); P.soon(); app.cue.move(); lab(); } }), lab = () => { diffB.textContent = `CPU: ${DIFF_NAME[d.settings.difficulty]}`; }; lab();
    const active = () => (finished ? -1 : !ready[0] ? 0 : two && !ready[1] ? 1 : -1), shown = (i: number) => i === 0 || two;
    const info = (i: number) => {
      const e = who[i], rival = i === 1 && !shown(1); if (rival && !o.rival) { e.replaceChildren(); return; } const f = rival ? o.rival! : FIGHTERS[cur[i]]; if (!f) { e.replaceChildren(h('div.ready', 'READY'), h('div.n2.metal', 'RANDOM'), h('div.ti', 'Let history decide')); return; } const open = P.isUnlocked(f.id), n2 = h('div.n2.metal', open || rival ? f.last : '???');
      e.replaceChildren(h(`div.ready${ready[i] ? '.on' : ''}`, 'READY'), rival ? h('div.ti', { style: { 'margin-bottom': '1rem' } }, h('em', o.rivalText ?? '')) : '', h('div.n1', open || rival ? f.first || '\u00a0' : 'LOCKED'), n2, h('div.ti', h('em', f.style), rival || !open ? '' : `  ${f.title}`), h('div.bl', open || rival ? f.blurb : `Win ${f.unlock} matches to unlock. You have ${d.wins}.`), open && !rival ? rates(f) : '', open && !rival ? h('div.pals', f.paletteNames.map((_, k) => { const c = palette(f, k); return h(`button.pal${k === pal[i] ? '.on' : ''}`, { tabIndex: -1, title: f.paletteNames[k], onclick: () => { if (!ready[i]) recolor(i, k); } }, h('i', { style: { background: lin(c[0]) } }), h('i', { style: { background: lin(c[2]) } })); }), h('span', { style: { margin: '0 .6rem' } }, f.paletteNames[pal[i]])) : ''); fit(n2, 36);
    };
    let t3: number[] = [0, 0]; const model = (i: number) => { clearTimeout(t3[i]); t3[i] = setTimeout(() => { if (finished && !ready[i]) return; if (i === 1 && !shown(1)) { void app.show.set(1, o.rival ?? null, 0, { locked: true }); return; } const f = FIGHTERS[cur[i]]; void app.show.set(i, f ?? null, pal[i], { locked: !!f && !P.isUnlocked(f.id) }); }, 140) as unknown as number; };
    const recolor = (i: number, k: number) => { const f = FIGHTERS[cur[i]]; if (!f) return; const n = f.paletteNames.length; pal[i] = (k + n) % n; app.cue.move(); info(i); void app.show.set(i, f, pal[i]); };
    const paint = () => cells.forEach((c, k) => { on(c, 'c0', cur[0] === k); on(c, 'c1', two && (o.sides === 'local' || ready[0]) && cur[1] === k); });
    const move = (i: number, k: number) => { if (ready[i] || k === cur[i]) return; cur[i] = k; const f = FIGHTERS[k]; pal[i] = f ? d.palettes[f.id] ?? 0 : 0; app.cue.move(); paint(); info(i); model(i); };
    const confirm = (i: number) => {
      if (ready[i]) return; let f = FIGHTERS[cur[i]]; if (!f) { const open = FIGHTERS.filter((x) => P.isUnlocked(x.id)); f = open[Math.floor(Math.random() * open.length)]; cur[i] = FIGHTERS.indexOf(f); pal[i] = Math.floor(Math.random() * f.paletteNames.length); paint(); } if (!P.isUnlocked(f.id)) { app.cue.deny(); bump(who[i], 'deny'); return; }
      ready[i] = true; app.sound.play('select', { v: 0.9 }); if (i === 1 && pick[0] && pick[0].def === f && pal[1] === pal[0]) pal[1] = (pal[1] + 1) % f.paletteNames.length; if (i === 0 && pick[1] && pick[1].def === f && pal[1] === pal[0]) pal[0] = (pal[0] + 1) % f.paletteNames.length; pick[i] = { def: f, pal: pal[i] }; if (i === 0 || o.sides === 'local') d.palettes[f.id] = pal[i]; if (i === 0) d.last.p1 = f.id; else d.last.p2 = f.id; P.seen(f.id); P.soon(); info(i);
      clearTimeout(t3[i]); void app.show.set(i, f, pal[i]).then(() => app.show.pose(i, f.win, 0)); if (i === 0 && two && !ready[1]) { paint(); info(1); model(1); }
      if (ready[0] && (!two || ready[1])) { finished = true; setTimeout(() => o.done([pick[0]!, pick[1]]), 1500); }
    };
    const undo = (i: number) => { ready[i] = false; pick[i] = null; app.cue.back(); app.show.pose(i, 'idle', 1); info(i); if (i === 0 && o.sides !== 'local') { paint(); info(1); model(1); } };
    const nav: Screen['nav'] = (n) => {
      if (finished) return; const w = o.sides === 'local' ? (n.who === 1 ? 1 : n.who === 0 ? 0 : active()) : active(); if (w < 0) return; const k = cur[w], T = N + 1, rows = Math.ceil(T / COLS);
      if (n.key === 'back') { if (o.sides === 'local' ? ready[w] : w === 1) { undo(o.sides === 'local' ? w : 0); return; } app.cue.back(); finished = true; o.back(); return; } if (ready[w]) return;
      if (n.key === 'ok') confirm(w); else if (n.key === 'alt' || n.key === 'next') recolor(w, pal[w] + 1); else if (n.key === 'prev') recolor(w, pal[w] - 1); else { const c = k % COLS, r = Math.floor(k / COLS); const q = n.key === 'left' ? r * COLS + ((c + COLS - 1) % COLS) : n.key === 'right' ? r * COLS + ((c + 1) % COLS) : n.key === 'up' ? ((r + rows - 1) % rows) * COLS + c : ((r + 1) % rows) * COLS + c; move(w, Math.min(q, T - 1)); }
    };
    const el = h('div', h('div.shade.sel'), h('div.safe', h('div.seltitle', h('div.metal', o.title), h('span', o.sub)), who, h('div.gochk', o.sides === 'dummy' || o.sides === 'local' ? null : diffB), h('div.grid', cells), foot(o.sides === 'local' ? [['WASD F', 'Player 1'], ['Arrows M', 'Player 2'], ['T / ;', 'Colours'], ['Esc', 'Back', () => nav({ key: 'back', who: -1, device: 'key', repeat: false })]] : [['Enter', 'Choose'], ['Q / E', 'Colours'], ['Esc', 'Back', () => nav({ key: 'back', who: -1, device: 'key', repeat: false })]], true)));
    paint(); info(0); info(1); setTimeout(() => { model(0); model(1); }); app.sound.say('choose'); return { el, nav, tick: (dt) => { spin += dt; }, leave: () => t3.forEach(clearTimeout) };
  };
}
export const thumb = (id: string) => `${ASSETS}ui/arenas/${id}.webp`;
export function arenaSelect(o: { done: (id: string) => void; back: () => void }) {
  return (app: App): Screen => {
    const n = ARENAS.length; let i = Math.max(0, ARENAS.findIndex((a) => a.id === app.prog.data.last.arena)), done = false; const els = ARENAS.map((a, k) => h('button.arena', { tabIndex: -1, onpointerenter: (e: PointerEvent) => { if (e.pointerType === 'mouse') to(k); }, onclick: () => { to(k); ok(); } }, h('img', { src: thumb(a.id), alt: '' }), h('div', h('b', a.name), h('span', a.place)))), blurb = h('div', { style: { 'text-align': 'center', color: 'var(--mute)', 'font-size': '2.2rem' } });
    const paint = () => { els.forEach((e, k) => on(e, 'on', k === i)); blurb.textContent = ARENAS[i].blurb; }, to = (k: number) => { if (k !== i && !done) { i = k; app.cue.move(); paint(); } }, ok = () => { if (done) return; done = true; app.sound.play('select', { v: 0.9 }); app.prog.data.last.arena = ARENAS[i].id; app.prog.soon(); o.done(ARENAS[i].id); }, back = () => { if (done) return; done = true; app.cue.back(); o.back(); }; paint();
    const rnd = () => { i = Math.floor(Math.random() * n); paint(); ok(); }; return { el: h('div', h('div.shade.full'), h('div.safe', h('div.head', h('h2.metal', 'Choose the arena')), h('div.arenas', els), h('div.opts', blurb), foot([['Enter', 'Choose'], ['E', 'Random', rnd], ['Esc', 'Back', back]]))), nav: (q) => { if (q.key === 'left') to((i + n - 1) % n); else if (q.key === 'right') to((i + 1) % n); else if (q.key === 'up' || q.key === 'down') to((i + 3) % n); else if (q.key === 'ok') ok(); else if (q.key === 'back') back(); else if (q.key === 'next' || q.key === 'alt') rnd(); } };
  };
}
/** The loading card doubles as the versus splash. */
export function vsCard(a: FighterDef, b: FighterDef, arena: string, sub: string) {
  const bar = h('u'), A = ARENAS.find((x) => x.id === arena); const nm = (f: FighterDef, c: string) => { const n = h('b.metal', f.last || f.first); const e = h(`div.nm.${c}`, h('span', f.last ? f.first : ''), n, h('span', f.title)); if (c === 'r') n.style.transformOrigin = '100% 50%'; else n.style.transformOrigin = '0 50%'; fit(n, 62); return e; };
  const scr = (): Screen => ({ el: h('div.solid', h('div.vs', h('img.bg', { src: thumb(arena), alt: '' }), h('div.half.l', h('img', { src: portrait(a.id), alt: '' })), h('div.half.r', h('img', { src: portrait(b.id), alt: '' })), h('div.safe', h('div.x.metal', 'VS'), nm(a, 'l'), nm(b, 'r')), h('div.load', `${sub.toUpperCase()}${A ? `  /  ${A.name}` : ''}`, h('i', bar)))), nav: () => {} }); return { scr, set: (k: number) => { bar.style.width = Math.round(k * 100) + '%'; } };
}
void BY_ID;
