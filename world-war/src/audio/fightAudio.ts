import type { World } from '../combat/world';
import type { SimEvent } from '../combat/types';
import type { Sound } from './audio';

/** What each named effect sounds like. Anything not listed falls back to a cast sound. */
const FX: Record<string, string> = { goldwave: 'boom', bluewave: 'power', roarwave: 'boom', lotus: 'bell', petals: 'wind', leaves: 'wind', paper: 'paper', confetti: 'paper', spot: 'power', lightpillar: 'power', steel: 'metal', shield: 'armor', blizzard: 'ice', ice: 'ice', rockets: 'whoosh_h1', flak: 'boom', cannons: 'bigboom', fireworks: 'boom', ink: 'splash', dragon: 'fire', pierce: 'metal', slashfx: 'metal', quake: 'bigboom', water: 'splash', flood: 'splash', glass: 'ice', rhombus: 'zap', smoke: 'wind', sand: 'wind', paint: 'splash', oil: 'splash', oilburst: 'fire', voidfx: 'zap', voidburst: 'bigboom', vanish: 'wind', appear: 'wind', legion: 'armor', legionwave: 'armor', horde: 'gallop', cavalry: 'gallop', sparks: 'metal', fire: 'fire' };
const PROJ: Record<string, string> = { coin: 'coin', ice: 'ice', cavalry: 'gallop', legion: 'armor', oil: 'splash', canvas: 'paper', redline: 'zap', drone: 'zap', vortex: 'zap', rhombus: 'zap', firewall: 'fire', wall: 'metal', tower: 'metal', cannonball: 'boom', rocket: 'fire', missile: 'fire', quake: 'bigboom' };

/** Turns simulation events into sound. */
export function fightAudio(s: Sound, w: World, step: string, crowd: boolean, e: SimEvent) {
  switch (e.k) {
    case 'hit': { if (e.block) { s.vary('block', 3, { x: e.x, v: e.w === 'light' ? 0.6 : 0.95 }); break; } const m = w.f[e.att]?.move, kick = !!m?.hits[0] && /^(an|kn)/.test(m.hits[0].limb); s.vary(`${kick ? 'kick' : 'punch'}_${e.w === 'light' ? 'l' : 'h'}`, 3, { x: e.x, v: e.w === 'light' ? 0.75 : 1 }); if (e.w === 'special') s.play('boom', { x: e.x, v: 0.35 }); if (e.w === 'ultimate') s.play('boom', { x: e.x, v: 0.7 }); if (e.counter) s.play('clash', { v: 0.5 }); if (crowd && e.w !== 'light' && Math.random() < 0.25) s.play('gasp', { v: 0.35, gap: 2 }); break; }
    case 'armor': s.play('armor', { x: e.x }); break; case 'clash': s.play('clash', { x: e.x }); break; case 'parry': s.play('parry', { x: e.x }); break; case 'tech': s.play('tech', { x: e.x }); break;
    case 'swing': s.vary(e.w === 'light' ? 'whoosh_l' : 'whoosh_h', 3, { x: w.f[e.who].x, v: e.w === 'light' ? 0.4 : 0.6 }); break;
    case 'step': s.vary(`step_${step}`, 3, { x: e.x, v: 0.5 * Math.min(1.4, e.s * 1.5), gap: 0.09 }); break; case 'jump': s.play('jump', { x: e.x, v: 0.55 }); s.vary(`step_${step}`, 3, { x: e.x, v: 0.5 }); break; case 'land': s.play('land', { x: e.x, v: 0.4 + 0.4 * e.s }); s.vary(`step_${step}`, 3, { x: e.x, v: 0.7, gap: 0 }); break;
    case 'dash': s.play('dash', { x: e.x, v: 0.5 }); break; case 'fall': s.play('fall', { x: e.x, v: 0.5 + 0.5 * Math.min(1, e.s) }); break;
    case 'move': if (e.kind === 'special') { s.play(e.ex ? 'ex' : 'special', { x: w.f[e.who].x, v: 0.65 }); } break;
    case 'fx': s.play(FX[e.id] ?? 'special', { x: e.x, v: 0.6, gap: 0.08 }); break; case 'proj': { const p = w.proj.find((q) => q.id === e.id); if (p) s.play(PROJ[p.d.kind] ?? 'whoosh_h2', { x: p.x, v: 0.5, gap: 0.08 }); break; }
    case 'boom': s.play(PROJ[e.kind] === 'ice' ? 'ice' : e.r > 0.6 ? 'bigboom' : 'boom', { x: e.x, v: 0.75, gap: 0.06 }); break;
    case 'super': s.play('super', { v: 1 }); break; case 'beat': if (e.fx) s.play(FX[e.fx] ?? 'boom', { v: 0.8, gap: 0.05 }); break; case 'dizzy': s.play('dizzy', { v: 0.7 }); break;
    case 'sfx': s.play(e.id, { x: e.x, v: 0.8 }); break; case 'note': s.play('power', { v: 0.6 }); break;
    case 'combo': if (e.done && e.n >= 8) s.say('combo'); if (crowd && e.done && e.n >= 5) s.play('cheer', { v: 0.5, gap: 2 }); break;
    case 'ko': s.play('ko', { v: 1 }); if (crowd) s.play('roar', { v: 0.7 }); break; case 'roundEnd': if (crowd) s.play('cheer', { v: 0.7 }); break;
    case 'announce': s.say(e.id === 'ko' && e.text.startsWith('DOUBLE') ? 'double' : e.id); break;
  }
}
