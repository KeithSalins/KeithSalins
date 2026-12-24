/** Mode logic: what leads to what. Screens only report choices; everything that follows is decided here. */
import { DIFFS, Difficulty } from '../ai/cpu';
import type { App } from '../app';
import type { FighterDef } from '../combat/types';
import { ARENAS, BY_ID, FIGHTERS } from '../data/fighters';
import { HP_MAX } from '../combat/fighter';
import { collection as collectionScreen, ladder, moves, results, unlock } from '../ui/screens/extras';
import { mainMenu, pause, title } from '../ui/screens/menus';
import { Pick, SELECT_CAM, SelectOpts, arenaSelect, select, vsCard } from '../ui/screens/select';
import type { Item } from '../ui/widgets';
import type { MatchCfg, MatchResult } from './match';

const V = async () => (await import('three')).Vector3;
const rnd = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];
const shuffle = <T>(l: T[]) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cam = async (c: [number[], number[], number]) => { const T = await V(); return { p: new T(...(c[0] as [number, number, number])), l: new T(...(c[1] as [number, number, number])), fov: c[2] }; };
const MENU_CAM: [number[], number[], number] = [[-1.5, 1.25, 5.6], [-1.15, 1.22, 0], 31];

export async function boot(app: App) { await app.go(title, { stage: 'summit', spots: menuSpots(), cam: await cam([[0, 1.2, 6.6], [0, 1.45, 0], 31]) }); app.sound.music('m_menu'); app.sound.ambience('rain'); }
const menuSpots = () => [{ x: -0.35, z: 0.1, face: 1 as const, yaw: -0.55 }, { x: 1.3, z: -0.4, face: -1 as const, yaw: 0.35 }];
function cast(app: App) { const a = app.lastP1(), l = FIGHTERS.filter((f) => f !== a && app.prog.isUnlocked(f.id)), fav = app.prog.data.starred.map((i) => BY_ID[i]).filter((f) => f && f !== a); const b = fav.length ? rnd(fav) : rnd(l); void app.show.set(0, a, app.prog.data.palettes[a.id] ?? 0); void app.show.set(1, b, 0); }
export async function menu(app: App, fromTitle = false) {
  app.sound.music('m_menu'); app.sound.ambience('rain'); if (fromTitle && app.scenery === 'summit') { const c = await cam(MENU_CAM); app.show.cam.p.copy(c.p); app.show.cam.l.copy(c.l); app.show.cam.fov = c.fov; app.replace(mainMenu); cast(app); return; }
  await app.go(mainMenu, { stage: 'summit', spots: menuSpots(), cam: await cam(MENU_CAM), then: () => cast(app) });
}
async function pick(app: App, o: SelectOpts) { app.sound.music('m_select'); app.sound.ambience(''); await app.go(select(o), { stage: 'vault', spots: [{ x: -2.0, face: 1, yaw: -0.55 }, { x: 2.0, face: -1, yaw: 0.55 }], cam: await cam(SELECT_CAM) }); }
export const moveScreen = (id?: string) => moves(id);
export async function collection(app: App) { app.sound.music('m_select'); app.sound.ambience(''); await app.go(collectionScreen({ back: () => void menu(app) }), { stage: 'vault', spots: [{ x: -2.35, face: 1, yaw: -0.95 }], cam: await cam([[-2.72, 1.12, 5.8], [-2.72, 0.98, 0], 27]) }); }

/** Card, load, fight. */
async function start(app: App, cfg: MatchCfg, sub: string, o: { end: (r: MatchResult) => void; quit?: () => void; select?: () => void }) {
  const card = vsCard(cfg.defs[0], cfg.defs[1], cfg.arena, sub); app.sound.music(''); await app.cut(() => { app.pauseRequest = null; if (app.match.running) app.match.stop(); app.show.close(); app.shift = 0; app.replace(card.scr); app.suspend(true); }); app.sound.play('boom', { v: 0.5 });
  const min = new Promise((r) => setTimeout(r, 1900)); let ok = true; try { await app.match.load(cfg, card.set); app.scenery = ''; } catch (e) { console.error(e); ok = false; } await min; if (!ok) { app.suspend(false); app.toast('The arena could not be loaded. Check your connection and try again.'); return void menu(app); }
  await app.cut(async () => { app.suspend(false); await app.match.begin(true); app.clear(); arm(app, cfg, o); app.update(0.001); app.render(0.016); });
}
function arm(app: App, cfg: MatchCfg, o: { end: (r: MatchResult) => void; quit?: () => void; select?: () => void }) {
  app.match.onEnd = o.end; const quit = o.quit ?? (() => void menu(app)); const resume = () => { app.clear(); app.match.pause(false); app.pauseRequest = ask; }; const restart = () => app.cut(async () => { app.clear(); app.shift = 0; await app.match.begin(false); arm(app, cfg, o); });
  const ask = () => { if (!app.match.running || app.match.over) return; app.pauseRequest = null; app.match.pause(true); app.cue.ok(); app.push(pause({ resume, restart: () => void restart(), quit, select: o.select })); }; app.pauseRequest = ask;
}
async function rematch(app: App, cfg: MatchCfg, o: Parameters<typeof arm>[2]) { await app.cut(async () => { app.clear(); app.shift = 0; await app.match.begin(false); arm(app, cfg, o); }); }
/** Book the result, then show it beside the winner. Newly earned fighters are revealed when the player moves on. */
function finish(app: App, cfg: MatchCfg, r: MatchResult, o: { head: string; sub?: string; items: (after: (f: () => void) => () => void) => Item[]; countdown?: () => void }) {
  app.pauseRequest = null; const got = app.prog.record({ me: cfg.defs[0].id, won: r.winner === 0, ranked: cfg.mode !== 'local' && cfg.mode !== 'training', combo: r.combo[0], perfect: r.perfect, ult: r.ult }); app.hud.show(false); app.shift = 0.17; app.sound.music(r.winner === 0 || cfg.mode === 'local' ? 'm_victory' : 'm_select');
  const after = (f: () => void) => () => { if (got.length) void reveal(app, got.splice(0), f); else f(); }; app.push(results(cfg, r, { ...o, items: o.items(after) }));
}
async function reveal(app: App, ids: string[], then: () => void): Promise<void> {
  const id = ids.shift(); if (!id) return then(); const f = BY_ID[id]; app.sound.music(''); await app.go(unlock(f, () => void reveal(app, ids, then)), { stage: 'vault', spots: [{ x: -2.35, face: 1, yaw: -0.9 }], cam: await cam([[-2.35, 1.5, 7.4], [-2.35, 1.0, 0], 30]), then: () => { app.sound.play('charge'); void app.show.set(0, f, 0, { locked: true }); } });
}

export function versusCpu(app: App) {
  void pick(app, { title: 'Player vs CPU', sub: 'Choose your fighter, then your opponent', sides: 'cpu', back: () => void menu(app), done: ([a, b]) => app.replace(arenaSelect({ back: () => versusCpu(app), done: (arena) => cpuMatch(app, a, b!, arena) })) });
}
function cpuMatch(app: App, a: Pick, b: Pick, arena: string) {
  const cfg: MatchCfg = { mode: 'cpu', defs: [a.def, b.def], pals: [a.pal, b.pal], cpu: app.prog.data.settings.difficulty, arena, labels: ['Player 1', 'CPU'] }; const o = { select: () => versusCpu(app), end: (r: MatchResult) => finish(app, cfg, r, { head: r.winner === 0 ? 'Victory' : 'Defeat', sub: r.perfect && r.winner === 0 ? 'Perfect round' : undefined, items: (after) => [{ label: 'Rematch', act: after(() => (app.match.running ? void rematch(app, cfg, o) : void start(app, cfg, 'Rematch', o))) }, { label: 'Change fighters', act: after(() => versusCpu(app)) }, { label: 'Main menu', act: after(() => void menu(app)) }] }) }; void start(app, cfg, 'Versus', o);
}
export function versusLocal(app: App) {
  app.input.solo = false; const bye = () => { app.input.solo = true; void menu(app); }; void pick(app, { title: 'Local Multiplayer', sub: 'Both players choose at once', sides: 'local', back: bye, done: ([a, b]) => app.replace(arenaSelect({ back: () => versusLocal(app), done: (arena) => {
    const cfg: MatchCfg = { mode: 'local', defs: [a.def, b!.def], pals: [a.pal, b!.pal], cpu: 'normal', arena, labels: ['Player 1', 'Player 2'] }; const o = { select: () => versusLocal(app), quit: bye, end: (r: MatchResult) => finish(app, cfg, r, { head: `Player ${r.winner + 1} wins`, items: () => [{ label: 'Rematch', act: () => void rematch(app, cfg, o) }, { label: 'Change fighters', act: () => versusLocal(app) }, { label: 'Main menu', act: bye }] }) }; void start(app, cfg, 'Local versus', o);
  } })) });
}
export function training(app: App) {
  void pick(app, { title: 'Training', sub: 'Choose your fighter, then a sparring partner', sides: 'dummy', back: () => void menu(app), done: ([a, b]) => app.replace(arenaSelect({ back: () => training(app), done: (arena) => { const cfg: MatchCfg = { mode: 'training', defs: [a.def, b!.def], pals: [a.pal, b!.pal], cpu: 'normal', arena, labels: ['Player 1', 'Training partner'] }; void start(app, cfg, 'Training', { select: () => training(app), end: () => void menu(app) }); } })) });
}
/** Eight steps up from the chosen difficulty. */
export const LADDER: Record<Difficulty, Difficulty[]> = { easy: ['easy', 'easy', 'easy', 'easy', 'normal', 'normal', 'normal', 'hard'], normal: ['easy', 'easy', 'normal', 'normal', 'normal', 'hard', 'hard', 'hard'], hard: ['normal', 'normal', 'hard', 'hard', 'hard', 'legendary', 'legendary', 'legendary'], legendary: ['hard', 'hard', 'legendary', 'legendary', 'legendary', 'legendary', 'legendary', 'legendary'] };
/** Seven modern rivals and a boss from the past: the next legend you have not earned yet, or any of them once you have. */
export function bracket(me: FighterDef, next: FighterDef | null): FighterDef[] { const old = FIGHTERS.filter((f) => f.era === 'legend' && f !== me), boss = next && next !== me && next.era !== 'modern' ? next : rnd(old); return [...shuffle(FIGHTERS.filter((f) => f.era === 'modern' && f !== me)).slice(0, 7).sort((a, b) => a.stats.dif - b.stats.dif), boss]; }
export function arcade(app: App) {
  const next = app.prog.next, rival = next ?? BY_ID.caesar; void pick(app, { title: 'Arcade', sub: 'Eight matches. No recounts.', sides: 'solo', rival, rivalText: 'Your final opponent', back: () => void menu(app), done: ([p]) => {
    const foes = bracket(p.def, rival), halls = shuffle(ARENAS.map((a) => a.id)), diff = app.prog.data.settings.difficulty, sum = { n: 0 };
    const rung = (at: number) => { app.sound.music('m_select'); app.replace(ladder(p.def, foes, at, { back: () => void menu(app), go: () => fight(at) })); }; const back = async (at: number) => { await app.go(() => ({ el: document.createElement('div'), nav: () => {} }), { stage: 'vault', spots: [{ x: -2, face: 1 }], cam: await cam(SELECT_CAM) }); rung(at); };
    const fight = (at: number) => {
      const boss = at === 7, foe = foes[at], cfg: MatchCfg = { mode: 'arcade', defs: [p.def, foe], pals: [p.pal, foe === p.def ? 1 : 0], cpu: LADDER[diff][at], boss, arena: boss ? (['caesar', 'cleo', 'alexander'].includes(foe.id) ? 'colosseum' : 'battlefield') : halls[at % 6], music: boss ? 'm_boss' : undefined, labels: ['Player 1', boss ? 'Final boss' : `Opponent ${at + 1} of 8`] };
      const o = { end: (r: MatchResult) => { sum.n += r.seconds; const won = r.winner === 0, clear = won && boss; if (clear) { app.prog.arcadeClear(p.def.id, diff); app.sound.say('champion'); } let gone = false; const give = () => { if (!gone) { gone = true; app.sound.say('gameover'); void menu(app); } };
        finish(app, cfg, r, { head: clear ? 'Champion' : won ? 'Victory' : 'Continue?', sub: clear ? `Arcade cleared in ${Math.floor(sum.n / 60)} min ${sum.n % 60} s` : won ? `${7 - at} to go` : undefined, countdown: won ? undefined : give, items: (after) => (clear ? [{ label: 'Take the crown', act: after(() => void menu(app)) }, { label: 'Run it again', act: after(() => arcade(app)) }] : won ? [{ label: 'Next opponent', act: after(() => void back(at + 1)) }, { label: 'Main menu', act: after(() => void menu(app)) }] : [{ label: 'Continue', act: () => { if (!gone) { gone = true; void rematch(app, cfg, o); } } }, { label: 'Give up', act: give }]) }); } }; void start(app, cfg, boss ? 'Final battle' : `Match ${at + 1} of 8`, o);
    }; rung(0);
  } });
}
/** Share of full health returned between survival fights. */
export const REGEN = 0.18;
export function survival(app: App) {
  const best = app.prog.data.survival[0]; void pick(app, { title: 'Survival', sub: best ? `Record: ${best.wins} wins with ${BY_ID[best.fighter]?.name ?? 'someone'}` : 'One health bar. Endless opposition.', sides: 'solo', back: () => void menu(app), done: ([p]) => {
    const base = DIFFS.indexOf(app.prog.data.settings.difficulty); let line: FighterDef[] = [], n = 0, score = 0, hall = ''; const nextFoe = () => { if (!line.length) line = shuffle(FIGHTERS.filter((f) => f !== p.def && f.id !== 'establishment')); return line.pop()!; };
    const fight = (hp: number, meter: number) => {
      if (n % 3 === 0 || !hall) hall = rnd(ARENAS.filter((a) => a.id !== hall)).id; const diff = DIFFS[Math.min(3, Math.max(0, base - 1) + Math.floor(n / 4))], foe = nextFoe(), cfg: MatchCfg = { mode: 'survival', defs: [p.def, foe], pals: [p.pal, 0], cpu: diff, arena: hall, labels: [`Survival, ${n} ${n === 1 ? 'win' : 'wins'}`, `Challenger ${n + 1}`], opts: { hp: [hp, HP_MAX], meter: [meter, 0], survival: true } };
      void start(app, cfg, `Challenger ${n + 1}`, { end: (r) => {
        score += r.dmg[0]; if (r.winner === 0) { n++; score += Math.round(r.hp / 2); const heal = Math.min(HP_MAX, Math.round(r.hp + HP_MAX * REGEN)), m = Math.min(300, app.match.world.f[0].meter); finish(app, cfg, r, { head: `${n} ${n === 1 ? 'win' : 'wins'}`, sub: `Health ${Math.round(r.hp / 10)}% to ${Math.round(heal / 10)}%. Score ${score}.`, items: (after) => [{ label: 'Next challenger', act: after(() => fight(heal, m)) }, { label: 'Stop here', act: after(() => { app.prog.survivalRun({ fighter: p.def.id, wins: n, score, diff: app.prog.data.settings.difficulty, at: Date.now() }); void menu(app); }) }] }); }
        else { const rec = app.prog.survivalRun({ fighter: p.def.id, wins: n, score, diff: app.prog.data.settings.difficulty, at: Date.now() }); app.sound.say('gameover'); finish(app, cfg, r, { head: rec ? 'New record' : 'Run over', sub: `${n} ${n === 1 ? 'win' : 'wins'}, score ${score}.`, items: (after) => [{ label: 'Try again', act: after(() => { n = 0; score = 0; line = []; fight(HP_MAX, 0); }) }, { label: 'Change fighter', act: after(() => survival(app)) }, { label: 'Main menu', act: after(() => void menu(app)) }] }); }
      } });
    }; fight(HP_MAX, 0);
  } });
}
