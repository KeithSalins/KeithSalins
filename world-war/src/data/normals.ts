import type { HitDef, Move, MoveKind } from '../combat/types';

/** Frame data lives per performance (clip). A fighter picks four and stat modifiers do the rest. */
const M = (clip: string, name: string, kind: MoveKind, s: number, a: number, r: number, hit: HitDef | HitDef[], x: Partial<Move> = {}): Move =>
  ({ id: clip, name, clip, kind, s, a, r, hits: Array.isArray(hit) ? hit : [hit], ...x });
const step = (f: number, vx: number) => [{ f, k: 'vel' as const, vx }];

export const NORMALS: Record<string, Move> = Object.fromEntries([
  M('jab', 'Jab', 'light', 5, 3, 9, { limb: 'haL', dmg: 32, hs: 15, bs: 11, push: 1.5 }),
  M('backfist', 'Backfist', 'light', 6, 3, 10, { limb: 'haL', dmg: 36, hs: 16, bs: 11, push: 1.7 }),
  M('palm', 'Straight Palm', 'light', 6, 3, 10, { limb: 'haL', dmg: 35, hs: 16, bs: 12, push: 1.9 }),
  M('chop', 'Hand Chop', 'light', 7, 3, 10, { limb: 'haL', dmg: 40, hs: 17, bs: 12, push: 1.6 }),
  M('cross', 'Cross', 'heavy', 10, 4, 17, { limb: 'haR', dmg: 72, hs: 21, bs: 15, push: 3.2, react: 'heavy', w: 'heavy' }, { ev: step(6, 1.6) }),
  M('haymaker', 'Haymaker', 'heavy', 14, 4, 21, { limb: 'haR', dmg: 92, hs: 24, bs: 17, push: 4.0, react: 'spin', w: 'heavy', vx: 2.6, vy: 3.2 }, { ev: step(9, 2.0) }),
  M('lunge', 'Lunge', 'heavy', 11, 4, 20, { limb: 'haL', dmg: 68, hs: 20, bs: 14, push: 2.8, react: 'heavy', w: 'heavy' }, { ev: step(6, 2.6) }),
  M('doublepalm', 'Twin Palm', 'heavy', 12, 4, 18, { limb: 'hands', dmg: 74, hs: 22, bs: 16, push: 5.2, react: 'heavy', w: 'heavy' }, { ev: step(8, 1.4) }),
  M('hammer', 'Hammer Fists', 'heavy', 16, 4, 20, { limb: 'hands', dmg: 94, hs: 25, bs: 18, push: 2.4, react: 'crumple', w: 'heavy', level: 'over' }, { ev: step(10, 1.6) }),
  M('spinfist', 'Spinning Backfist', 'heavy', 14, 5, 18, { limb: 'haR', dmg: 80, hs: 23, bs: 15, push: 3.6, react: 'spin', w: 'heavy', vx: 2.8, vy: 2.8 }, { ev: step(6, 1.8) }),
  M('headbutt', 'Headbutt', 'heavy', 11, 4, 19, { limb: 'head', r: 0.17, dmg: 80, hs: 24, bs: 15, push: 2.6, react: 'heavy', w: 'heavy' }, { ev: step(6, 2.8) }),
  M('snapkick', 'Front Kick', 'light', 7, 3, 11, { limb: 'anL', dmg: 38, hs: 16, bs: 12, push: 2.2 }),
  M('lowkick', 'Low Kick', 'light', 7, 3, 12, { limb: 'anR', dmg: 36, hs: 16, bs: 11, push: 1.6, react: 'low', level: 'low' }),
  M('roundhouse', 'Roundhouse', 'heavy', 12, 4, 20, { limb: 'anR', dmg: 84, hs: 23, bs: 16, push: 3.8, react: 'spin', w: 'heavy', vx: 3.0, vy: 3.0 }, { ev: step(6, 1.2) }),
  M('sidekick', 'Side Kick', 'heavy', 12, 5, 19, { limb: 'anL', dmg: 78, hs: 22, bs: 16, push: 5.0, react: 'heavy', w: 'heavy' }, { ev: step(7, 1.4) }),
  M('spinkick', 'Spinning Heel Kick', 'heavy', 15, 5, 19, { limb: 'anR', dmg: 90, hs: 25, bs: 16, push: 4.0, react: 'spin', w: 'heavy', vx: 3.4, vy: 3.0 }, { ev: step(7, 1.8) }),
  M('axekick', 'Axe Kick', 'heavy', 16, 5, 19, { limb: 'anR', dmg: 88, hs: 24, bs: 17, push: 2.0, react: 'crumple', w: 'heavy', level: 'over' }, { ev: step(10, 1.6) }),
  M('knee', 'Driving Knee', 'heavy', 10, 5, 17, { limb: 'knR', r: 0.16, dmg: 74, hs: 23, bs: 15, push: 2.8, react: 'heavy', w: 'heavy' }, { ev: step(5, 3.0) }),
  M('stomp', 'Boot Stomp', 'heavy', 13, 4, 20, { limb: 'anR', dmg: 80, hs: 22, bs: 17, push: 3.0, react: 'trip', w: 'heavy', level: 'low', vx: 1.4, vy: 2.0 }, { ev: step(8, 1.8) }),
  M('uppercut', 'Uppercut', 'heavy', 8, 6, 24, { limb: 'haR', dmg: 82, hs: 24, bs: 16, push: 1.6, react: 'launch', w: 'heavy', vx: 1.5, vy: 7.4 }, { inv: [0, 3], ev: step(4, 1.6) }),
  M('sweep', 'Sweep', 'heavy', 10, 4, 21, { limb: 'anR', dmg: 64, hs: 22, bs: 14, push: 2.2, react: 'trip', w: 'heavy', level: 'low', vx: 1.4, vy: 2.4 }, { low: true }),
  M('cjab', 'Low Jab', 'light', 5, 3, 9, { limb: 'haL', dmg: 28, hs: 14, bs: 10, push: 1.4 }, { low: true }),
  M('ckick', 'Shin Kick', 'light', 6, 3, 11, { limb: 'anL', dmg: 32, hs: 15, bs: 10, push: 1.6, react: 'low', level: 'low' }, { low: true }),
  M('jlight', 'Air Jab', 'light', 5, 9, 9, { limb: 'haL', dmg: 36, hs: 17, bs: 12, push: 1.6, level: 'over', r: 0.12 }, { air: true, land: 3 }),
  M('jpunch', 'Air Hammer', 'heavy', 9, 7, 12, { limb: 'haR', dmg: 72, hs: 22, bs: 16, push: 2.4, level: 'over', w: 'heavy', react: 'heavy', r: 0.14 }, { air: true, land: 5 }),
  M('jkick', 'Air Kick', 'heavy', 7, 9, 12, { limb: 'anR', dmg: 66, hs: 21, bs: 15, push: 3.0, level: 'over', w: 'heavy', react: 'heavy', r: 0.14 }, { air: true, land: 5 }),
  M('grab', 'Throw', 'throw', 5, 3, 22, { limb: 'hands', dmg: 110, grab: 'slam', r: 0.14 }),
  M('counterpose', 'Counter Stance', 'counter', 4, 14, 24, [], { parry: [4, 18] }),
].map((m) => [m.id, m]));
NORMALS.counterpose.follow = { ...NORMALS.palm, id: 'riposte', name: 'Riposte', clip: 'palmstrike', kind: 'counter', s: 5, a: 4, r: 18, inv: [0, 9], ev: step(1, 3.4), hits: [{ limb: 'haR', dmg: 96, hs: 26, bs: 16, push: 3, react: 'spin', w: 'special', vx: 3.2, vy: 3.6, r: 0.16 }] };

export const clipLimb: Record<string, HitDef['limb']> = Object.fromEntries(Object.values(NORMALS).filter((m) => m.hits[0]).map((m) => [m.clip, m.hits[0].limb]));
Object.assign(clipLimb, { palmstrike: 'haR', pitch: 'haR', command: 'haR', slam: 'haR', shoulder: 'shL', flipkick: 'anR', dive: 'hands', slash: 'haR', saw: 'haL', spin: 'hands', cast: 'hands', barrage: 'haR' });
