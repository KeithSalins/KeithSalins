import type { PoseSpec } from '../anim/rigpose';

/** One tick of player intent, packed so replays, AI and netplay-style tests all share the same path. */
export const BTN = { U: 1, D: 2, L: 4, R: 8, LP: 16, HP: 32, LK: 64, HK: 128, BL: 256, SP: 512, UL: 1024, EX: 2048 } as const;
export type Btn = keyof typeof BTN;

export type Limb = 'haL' | 'haR' | 'anL' | 'anR' | 'knR' | 'elL' | 'head' | 'shL' | 'hands' | 'body';
export type React = 'light' | 'heavy' | 'low' | 'launch' | 'knock' | 'spin' | 'trip' | 'crumple' | 'slam';
export type Weight = 'light' | 'heavy' | 'special' | 'ultimate';
export type Level = 'mid' | 'low' | 'over';

export interface HitDef {
  limb: Limb; dmg: number;
  /** frame offset inside the active window, and how long this hit stays live */
  at?: number; dur?: number;
  r?: number; hs?: number; bs?: number; push?: number; level?: Level; react?: React; vx?: number; vy?: number;
  /** juggle points consumed when it connects on an airborne opponent */
  jug?: number; w?: Weight; fx?: string;
  /** unblockable grab: runs this throw on connect */
  grab?: ThrowId;
}
export type ThrowId = 'slam' | 'hip' | 'shove' | 'suplex' | 'swing';

export interface ProjDef {
  kind: string; x?: number; y?: number; vx?: number; vy?: number; g?: number; r?: number; h?: number; life?: number;
  dmg: number; hs?: number; bs?: number; push?: number; react?: React; lvx?: number; lvy?: number; level?: Level;
  hits?: number; gap?: number; hp?: number;
  /** stays in place and waits for a victim */
  trap?: boolean; arm?: number;
  /** appears at the opponent's position */
  target?: boolean; delay?: number;
  ground?: boolean; bounce?: number; home?: number; boom?: number; back?: number;
  /** visual colour */
  col?: number; scale?: number; count?: number; spread?: number; every?: number;
}
export type Ev =
  | { f: number; k: 'proj'; p: ProjDef } | { f: number; k: 'vel'; vx?: number; vy?: number } | { f: number; k: 'fx'; id: string; x?: number; y?: number; s?: number }
  | { f: number; k: 'sfx'; id: string } | { f: number; k: 'line'; text: string } | { f: number; k: 'tele'; dx: number; behind?: boolean }
  | { f: number; k: 'buff'; id: BuffId; t: number } | { f: number; k: 'heal'; hp: number } | { f: number; k: 'drain'; m: number };
export type BuffId = 'power' | 'speed' | 'armor' | 'regen' | 'meter';

export type MoveKind = 'light' | 'heavy' | 'special' | 'ultimate' | 'throw' | 'counter' | 'taunt';
export interface Move {
  id: string; name: string; clip: string; s: number; a: number; r: number; kind: MoveKind;
  hits: HitDef[]; ev?: Ev[]; air?: boolean; low?: boolean;
  armor?: [number, number, number]; inv?: [number, number]; projInv?: [number, number];
  /** counter stance window; on success the follow move comes out */
  parry?: [number, number]; follow?: Move; prop?: string; aura?: number; land?: number; desc?: string;
  /** travels until it lands (dives) */ untilLand?: boolean; trail?: number;
  ex?: Partial<Move>; tags?: string[];
}

/** One beat of a cinematic ultimate. Frames are sim ticks. */
export interface Beat {
  d: number; a?: string; ap?: [number, number]; v?: string; vp?: [number, number]; dx?: number; vy?: number; ay?: number; cam: string;
  dmg?: number; hit?: 'heavy' | 'light' | 'huge'; at?: number; fx?: string; prop?: string; line?: string; slow?: number; turn?: boolean; adx?: number;
}
export interface Ultimate { name: string; desc: string; line: string; start: Move; beats: Beat[]; col: number }

export type Archetype = 'Martial Artist' | 'Heavyweight' | 'Grappler' | 'Strategist' | 'Duelist' | 'Conqueror' | 'Commander' | 'Trickster';
export interface FighterDef {
  id: string; name: string; first: string; last: string; title: string; style: Archetype; blurb: string;
  era: 'modern' | 'legend' | 'secret'; unlock?: number;
  col: number; col2: number;
  stats: { str: number; spd: number; def: number; dif: number };
  power: number; guard: number; walk: number; back: number; dash: number; jump: number; weight: number;
  stance: PoseSpec; idle: { rate: number; bounce: number; breath: number; sway: number };
  normals: { lp: string; hp: string; lk: string; hk: string; throwF: ThrowId; throwB: ThrowId };
  specials: Move[]; ult: Ultimate;
  zones: [number, number, number][]; paletteNames: string[];
  /** What the announcer calls them when the last name alone reads wrong. */
  call?: string; win: string; intro: string; lose: string; quotes: { intro: string; win: string; lose: string };
}

export type SimEvent =
  | { k: 'hit'; x: number; y: number; dir: number; w: Weight; att: number; dmg: number; block: boolean; counter?: boolean; fx?: string; react?: React; col: number; launch?: boolean }
  | { k: 'armor'; x: number; y: number; who: number } | { k: 'clash'; x: number; y: number }
  | { k: 'swing'; who: number; w: MoveKind; clip: string } | { k: 'fx'; id: string; x: number; y: number; dir: number; s: number; who: number; col: number }
  | { k: 'sfx'; id: string; x?: number } | { k: 'step'; who: number; x: number; s: number } | { k: 'jump'; who: number; x: number } | { k: 'land'; who: number; x: number; s: number }
  | { k: 'dash'; who: number; x: number; dir: number } | { k: 'fall'; who: number; x: number; s: number } | { k: 'move'; who: number; id: string; name: string; kind: MoveKind; ex: boolean; col: number }
  | { k: 'super'; who: number; name: string; line: string; col: number } | { k: 'cine'; who: number; on: boolean } | { k: 'beat'; who: number; i: number; cam: string; fx?: string; line?: string }
  | { k: 'parry'; who: number; x: number; y: number } | { k: 'tech'; x: number; y: number } | { k: 'dizzy'; who: number } | { k: 'proj'; id: number } | { k: 'boom'; x: number; y: number; kind: string; r: number; col: number }
  | { k: 'combo'; who: number; n: number; dmg: number; done: boolean } | { k: 'note'; who: number; text: string } | { k: 'line'; who: number; text: string }
  | { k: 'ko'; who: number; x: number; y: number } | { k: 'announce'; text: string; sub?: string; id: string } | { k: 'round'; n: number } | { k: 'roundEnd'; winner: number; how: string } | { k: 'matchEnd'; winner: number };
