import { DIFFS } from '../../ai/cpu';
import type { App } from '../../app';
import { BTN_LIST, BTN_NAME, PAD_NAME, keyLabel } from '../../input/input';
import * as flow from '../../modes/flow';
import type { Dummy } from '../../modes/match';
import { DEFAULT_BINDS } from '../../progression/save';
import type { Quality } from '../../render/engine';
import { css, h, on } from '../dom';
import { Item, List, Screen, logo } from '../widgets';

export const DIFF_NAME = { easy: 'Easy', normal: 'Normal', hard: 'Hard', legendary: 'Legendary' } as const;
export const cyc = <T>(l: readonly T[], v: T, d: number): T => l[(l.indexOf(v) + d + l.length) % l.length];
export const foot = (rows: [string, string, (() => void)?][], mid = false) => h(`div.foot${mid ? '.mid' : ''}`, rows.map(([k, t, f]) => h('button', { onclick: f, tabIndex: -1 }, h('kbd', k), t)));

export function title(app: App): Screen {
  const go = () => { app.cue.ok(); app.sound.say('title'); flow.menu(app, true); }; const el = h('div', { onclick: go }, h('div.shade.full', { style: { opacity: 0.45 } }), h('div.safe', h('div', { style: { position: 'absolute', left: 0, right: 0, top: '19rem' } }, logo()), h('div.press', matchMedia('(pointer: coarse)').matches ? 'TAP TO START' : 'PRESS ANY KEY'), h('div.fine', 'A work of satire. Every living figure here is a fictional caricature. No politicians were harmed; several were embarrassed.')));
  let done = false; const once = () => { if (!done) { done = true; go(); } }; const key = (e: KeyboardEvent) => { if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.length !== 0 && !/^F\d/.test(e.key)) once(); }; el.onclick = once; addEventListener('keydown', key); return { el, nav: once, leave: () => removeEventListener('keydown', key) };
}
export function mainMenu(app: App): Screen {
  const d = app.prog.data, nx = app.prog.next, hint = h('div.hint'); const best = d.survival[0];
  const items: Item[] = [
    { label: 'Arcade', hint: 'Eight opponents, each harder than the last. A legend waits at the end.', act: () => flow.arcade(app) }, { label: 'Versus', hint: 'One match. Pick the fighters, the arena and who holds the other controller.', act: () => app.push(versus) }, { label: 'Training', hint: 'Endless health, input history, frame data and an opponent that does what it is told.', act: () => flow.training(app) },
    { label: 'Survival', hint: best ? `One health bar against everyone. Your record: ${best.wins} ${best.wins === 1 ? 'win' : 'wins'}.` : 'One health bar against everyone. You recover a little between fights.', act: () => flow.survival(app) }, { label: 'Character Collection', note: d.fresh.length ? `${d.fresh.length} new` : '', hint: 'Every fighter you have earned, and what the rest will cost you.', act: () => flow.collection(app) }, { label: 'Move List', hint: 'Every special, ultimate and shared technique.', act: () => app.push(flow.moveScreen()) }, { label: 'Settings', hint: 'Graphics, sound, controls and match rules.', act: () => app.push(settings) },
  ]; const list = new List(items, app.cue, { onMove: (i) => { hint.textContent = items[i].hint!; } });
  const st = h('div.stat', d.matches ? [h('b.metal', `${d.wins}`), `${d.wins === 1 ? 'win' : 'wins'}, ${d.losses} ${d.losses === 1 ? 'loss' : 'losses'}`, d.streak > 1 ? h('div', `Streak of ${d.streak}`) : null] : null, nx ? h('div.next', `Next unlock at ${nx.unlock} wins`, h('div.meter', h('i', { style: { width: Math.min(100, (d.wins / nx.unlock!) * 100) + '%' } }))) : null);
  return { el: h('div', h('div.shade'), h('div.safe', h('div.main', logo(true), list.el), hint, st, foot([['Enter', 'Select'], ['F11', 'Full screen', () => fullscreen()]]))), nav: (n) => { list.nav(n); } };
}
export function fullscreen() { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.().then(() => (screen.orientation as any)?.lock?.('landscape')).catch(() => {}); }
export function versus(app: App): Screen {
  const list = new List([{ label: 'Player vs CPU', act: () => flow.versusCpu(app) }, { label: 'Local Multiplayer', act: () => flow.versusLocal(app) }, { label: 'Back', act: () => app.pop() }], app.cue, { onBack: () => app.pop() });
  const pads = app.input.pads().length; return { el: h('div', h('div.shade'), h('div.safe', h('div.main', logo(true), list.el), h('div.hint', pads > 1 ? 'Two controllers found: one each.' : pads ? 'One controller found: it drives player two, the keyboard drives player one.' : 'Local play works on one keyboard. Player one has WASD, player two the arrows. Controllers work too.'))), nav: (n) => { list.nav(n); } };
}
export function settings(app: App): Screen {
  const S = app.prog.data.settings, body = h('div'), tabsEl = h('div.tabs'), TAB = ['Graphics', 'Sound', 'Controls', 'Match'] as const; let tab = 0, list: List | null = null, grid: HTMLElement[][] = [], gi = 0, gj = 0; const back = () => { app.input.capture = null; app.prog.save(); app.pop(); }; const ch = () => { app.apply(); app.prog.soon(); };
  const bool = (label: string, k: 'autoRes' | 'reflections' | 'bars' | 'fps' | 'subtitles'): Item => ({ label, value: () => (S[k] ? 'On' : 'Off'), step: () => { S[k] = !S[k]; ch(); } }), vol = (label: string, k: 'master' | 'music' | 'sfx' | 'voice', max = 1): Item => ({ label, slider: { get: () => S[k] / max, set: (v) => { S[k] = v * max; ch(); if (k === 'voice') { /* preview on release only */ } } } });
  const sets: Item[][] = [
    [{ label: 'Quality', value: () => ({ low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' })[S.quality], step: (d) => { S.quality = cyc<Quality>(['low', 'medium', 'high', 'ultra'], S.quality, d); ch(); } }, bool('Adaptive resolution', 'autoRes'), bool('Floor reflections', 'reflections'), { label: 'Camera shake', slider: { get: () => S.shake, set: (v) => { S.shake = v; ch(); } } }, bool('Cinematic bars', 'bars'), bool('Show frame rate', 'fps'), { label: 'Full screen', value: () => (document.fullscreenElement ? 'On' : 'Off'), step: () => { fullscreen(); setTimeout(() => list?.refresh(), 300); } }],
    [vol('Overall volume', 'master'), vol('Music', 'music'), vol('Effects', 'sfx'), vol('Announcer', 'voice'), { label: 'Test announcer', act: () => app.sound.say('fight') }, bool('Subtitles', 'subtitles')], [],
    [{ label: 'Round time', value: () => (S.time >= 999 ? 'No limit' : `${S.time} seconds`), step: (d) => { S.time = cyc([60, 90, 120, 999], S.time, d); ch(); } }, { label: 'Rounds to win', value: () => String(S.rounds), step: (d) => { S.rounds = cyc([1, 2, 3], S.rounds, d); ch(); } }, { label: 'CPU difficulty', value: () => DIFF_NAME[S.difficulty], step: (d) => { S.difficulty = cyc(DIFFS, S.difficulty, d); ch(); } }, { label: 'Touch controls', value: () => ({ auto: 'Automatic', on: 'Always', off: 'Never' })[S.touch], step: (d) => { S.touch = cyc(['auto', 'on', 'off'] as const, S.touch, d); ch(); } }, { label: 'Erase progress', act: () => app.push(confirmReset) }],
  ];
  const sel = (i: number, j: number) => { gi = (i + grid.length) % grid.length; gj = Math.min(Math.max(j, 0), grid[gi].length - 1); grid.forEach((r, a) => r.forEach((c, b) => on(c, 'on', a === gi && b === gj))); };
  const controls = () => {
    const B = app.prog.data.binds; const lab = (p: number, b: (typeof BTN_LIST)[number]) => (B[p as 0 | 1][b] ?? []).filter(Boolean).map(keyLabel).join('  or  ') || 'Not set'; grid = []; const rows = BTN_LIST.map((b, r) => { const cells = [0, 1].map((p) => h('button.kb', { onclick: () => { sel(r, p); grab(p as 0 | 1, b, cells[p]); } }, lab(p, b))); grid.push(cells); return h('tr', h('td', BTN_NAME[b]), h('td', cells[0]), h('td', cells[1]), h('td', { style: { color: 'var(--mute)' } }, PAD_NAME[b])); });
    const reset = h('button.kb', { onclick: () => { app.prog.data.binds = DEFAULT_BINDS(); app.input.rebind(); app.prog.save(); app.cue.ok(); draw(); } }, 'Restore defaults'); grid.push([reset]);
    const grab = (p: 0 | 1, b: (typeof BTN_LIST)[number], cell: HTMLElement) => { app.cue.ok(); cell.textContent = 'Press a key'; on(cell, 'cap', true); app.input.capture = (code) => { if (code !== 'Escape' && code !== 'Enter') { for (const q of [0, 1] as const) for (const k of BTN_LIST) B[q][k] = (B[q][k] ?? []).filter((c) => c !== code); B[p][b] = [code]; app.input.rebind(); app.prog.save(); } const i = gi, j = gj; draw(); sel(i, j); }; };
    return h('div.scroll', { style: { height: '62rem' } }, h('table.keys', h('tr', h('th', 'Action'), h('th', 'Player 1'), h('th', 'Player 2'), h('th', 'Controller')), rows), h('div', { style: { padding: '1.4rem 1rem', display: 'flex', gap: '2rem', 'align-items': 'center' } }, reset, h('span', { style: { color: 'var(--mute)' } }, 'Choosing a key already in use moves it to the new action.')));
  };
  const draw = () => { tabsEl.replaceChildren(...TAB.map((t, i) => h(`button.tab${i === tab ? '.on' : ''}`, { tabIndex: -1, onclick: () => { tab = i; app.cue.move(); draw(); } }, t))); app.input.capture = null; if (tab === 2) { list = null; body.replaceChildren(controls()); sel(0, 0); } else { list = new List(sets[tab], app.cue, { set: true, onBack: back }); body.replaceChildren(list.el); } };
  draw(); return { el: h('div', h('div.shade.full'), h('div.safe', h('div.head', h('h2.metal', 'Settings'), tabsEl), h('div', { style: { position: 'absolute', left: '26rem', right: '26rem', top: '18rem' } }, body), foot([['Esc', 'Back', back], ['Q / E', 'Switch tab']]))),
    nav: (n) => { if (n.key === 'prev' || n.key === 'next') { tab = (tab + (n.key === 'next' ? 1 : 3)) % 4; app.cue.move(); draw(); return; } if (n.key === 'back') { app.cue.back(); back(); return; } if (list) { list.nav(n); return; } if (n.key === 'ok') grid[gi][gj].click(); else if (n.key === 'up') sel(gi - 1, gj); else if (n.key === 'down') sel(gi + 1, gj); else if (n.key === 'left') sel(gi, gj - 1); else if (n.key === 'right') sel(gi, gj + 1); grid[gi]?.[gj]?.scrollIntoView({ block: 'nearest' }); }, leave: () => { app.input.capture = null; } };
}
function confirmReset(app: App): Screen {
  const list = new List([{ label: 'Keep my progress', act: () => app.pop() }, { label: 'Erase everything', act: () => { app.prog.reset(); app.toast('Progress erased'); app.pop(); } }], app.cue, { onBack: () => app.pop() });
  return { el: h('div', h('div.shade.full'), h('div.safe', h('div.panel', { style: { left: '50rem', right: '50rem', top: '28rem', padding: '4rem' } }, h('h2.cz.metal', { style: { 'font-size': '4rem' } }, 'Erase progress?'), h('p', { style: { margin: '1.4rem 0 2rem', color: 'var(--mute)' } }, 'Wins, unlocks and records are deleted from this browser. Settings and controls stay.'), list.el))), nav: (n) => { list.nav(n); } };
}
export function pause(o: { resume: () => void; restart: () => void; quit: () => void; select?: () => void }) {
  return (app: App): Screen => {
    const m = app.match, tr = m.cfg.mode === 'training', D: Dummy[] = ['stand', 'crouch', 'jump', 'block', 'fight'], set = () => m.applyTraining(); const yes = (v: boolean) => (v ? 'On' : 'Off');
    const items: Item[] = [{ label: 'Resume', act: o.resume }, ...(tr ? [{ label: 'Opponent', value: () => ({ stand: 'Stands', crouch: 'Crouches', jump: 'Jumps', block: 'Blocks', fight: 'Fights back' })[m.dummy], step: (d: number) => { m.dummy = cyc(D, m.dummy, d); set(); } }, { label: 'Endless health', value: () => yes(m.infHp), step: () => { m.infHp = !m.infHp; set(); } }, { label: 'Endless energy', value: () => yes(m.infEn), step: () => { m.infEn = !m.infEn; set(); } }, { label: 'Inputs and frame data', value: () => yes(m.showData), step: () => { m.showData = !m.showData; } }, { label: 'Reset positions', act: () => { m.resetPositions(); o.resume(); } }] : []), { label: 'Move List', act: () => app.push(flow.moveScreen(m.cfg.defs[0].id)) }, { label: 'Settings', act: () => app.push(settings) }, ...(tr || m.cfg.mode === 'survival' ? [] : [{ label: 'Restart match', act: o.restart }]), ...(o.select ? [{ label: 'Change fighters', act: o.select }] : []), { label: 'Quit to menu', act: o.quit }];
    const list = new List(items, app.cue, { set: tr, onBack: o.resume }); return { el: h('div', h('div.shade.full', { style: { opacity: 0.82 } }), h('div.safe', h('div', { style: { position: 'absolute', left: '50rem', width: '60rem', top: tr ? '13rem' : '20rem' } }, h('h2.cz.metal', { style: { 'font-size': '6rem', 'margin-bottom': '2.4rem' } }, 'Paused'), list.el))), nav: (n) => { list.nav(n); } };
  };
}
void css;
