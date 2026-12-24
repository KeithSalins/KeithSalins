import { Cpu, Difficulty, cpuPower } from '../ai/cpu';
import { BTN, FighterDef, SimEvent } from '../combat/types';
import type { MatchOpts } from '../combat/world';
import { ARENAS } from '../data/fighters';
import { evictFighters, loadFighter } from '../render/fighterView';
import { fightAudio } from '../audio/fightAudio';
import type { App } from '../app';
import { keyLabel, PAD_NAME } from '../input/input';

export type Mode = 'arcade' | 'cpu' | 'local' | 'training' | 'survival';
export interface MatchCfg { mode: Mode; defs: [FighterDef, FighterDef]; pals: [number, number]; cpu: Difficulty; arena: string; opts?: MatchOpts; music?: string; labels?: [string, string]; boss?: boolean }
export interface MatchResult { winner: number; hits: [number, number]; combo: [number, number]; dmg: [number, number]; specials: [number, number]; blocks: [number, number]; perfect: boolean; ult: boolean; hp: number; seconds: number; wins: [number, number] }
export type Dummy = 'stand' | 'crouch' | 'jump' | 'block' | 'fight';

/** One match from loading card to final bell: wires input, CPU, audio and HUD to the fight scene. */
export class Match {
  cfg!: MatchCfg; running = false; paused = false; over = false; private cpus: (Cpu | null)[] = [null, null]; private ultHit = false; private perfect = false; private maxCombo: [number, number] = [0, 0]; private ticks = 0; dummy: Dummy = 'stand'; infHp = true; infEn = true; showData = true; onEnd: ((r: MatchResult) => void) | null = null; private endT = -1; private lastMove = { name: '', s: 0, a: 0, r: 0, dmg: 0, adv: '' };
  constructor(private app: App) {}
  get world() { return this.app.fight.world; }
  async load(cfg: MatchCfg, progress: (k: number) => void) {
    this.cfg = cfg; let n = 0; const step = <T>(p: Promise<T>) => p.then((x) => { progress(++n / 3); return x; }); evictFighters(cfg.defs.map((d) => d.id)); await Promise.all([step(this.app.stage.load(cfg.arena)), step(loadFighter(cfg.defs[0].id)), step(loadFighter(cfg.defs[1].id))]);
  }
  /** Fresh world with the same fighters. Assets are already cached, so rematches are immediate. */
  async begin(first = true) {
    const c = this.cfg, S = this.app.prog.data.settings, tr = c.mode === 'training', pw: [number, number] = [1, c.mode === 'local' || tr ? 1 : cpuPower(c.cpu) * (c.boss ? 1.1 : 1)];
    await this.app.fight.start(c.defs, c.pals, { rounds: c.mode === 'survival' ? 1 : S.rounds, time: S.time, training: tr, seed: (Math.random() * 1e9) | 0, power: pw, skipIntro: !first && !tr, ...c.opts });
    const w = this.world; this.cpus = [null, c.mode === 'local' ? null : new Cpu(w, 1, tr ? 'normal' : c.cpu, (Math.random() * 1e6) | 0)]; if (tr) { this.applyTraining(); }
    this.ultHit = this.perfect = this.over = this.paused = false; this.maxCombo = [0, 0]; this.ticks = 0; this.endT = -1; this.app.fight.paused = false; this.app.fight.onEvent = (e) => this.event(e); this.app.hud.begin(c.defs, { training: tr, rounds: w.rounds, labels: c.labels ?? [c.defs[0].title, c.defs[1].title] }); this.app.hud.wins(w); this.app.input.fighting = true; this.app.input.solo = c.mode !== 'local'; this.app.input.clear(); this.running = true;
    const A = ARENAS.findIndex((a) => a.id === c.arena); this.app.sound.music(c.music ?? (A % 2 ? 'm_fight2' : 'm_fight1')); this.app.sound.ambience(this.app.stage.arena?.ambience ?? '');
  }
  applyTraining() { const w = this.world; if (!w) return; for (const f of w.f) { f.training.infHp = this.infHp; f.training.infMeter = this.infEn; if (this.infHp) f.hp = 1000; } const c = this.cpus[1]; if (c) c.mode = this.dummy; }
  resetPositions() { const w = this.world, m = w.f.map((f) => f.meter); w.resetRound(); w.phase = 'fight'; w.f.forEach((f, i) => { f.meter = m[i]; }); this.app.fight.dir.cut(); }
  stop() { this.running = false; this.app.input.fighting = false; this.app.input.clear(); this.app.fight.onEvent = null; this.app.fight.stop(); this.app.hud.show(false); }
  pause(v: boolean) { this.paused = v; this.app.fight.paused = v; this.app.input.fighting = !v; this.app.input.clear(); }
  private event(e: SimEvent) {
    const w = this.world, a = this.app.stage.arena; this.app.hud.event(e, w); fightAudio(this.app.sound, w, a?.footstep ?? 'stone', a?.id === 'colosseum' || a?.id === 'summit', e);
    switch (e.k) {
      case 'hit': if (!e.block) this.ultHit = e.att === 0 && e.w === 'ultimate'; if (this.cfg.mode === 'training' && e.att === 0) { const m = w.f[0].move; this.lastMove.dmg = e.dmg; if (m) { const v = w.f[1], left = m.s + m.a + m.r - w.f[0].t, adv = Math.round((v.state === 'hit' || v.state === 'block' ? v.dur - v.t : 0) - left); this.lastMove.adv = v.state === 'airhit' ? 'launch' : (adv > 0 ? '+' : '') + adv; } } this.app.rumble(1 - e.att, e.w); break;
      case 'beat': this.ultHit = e.who === 0; break; case 'combo': this.maxCombo[e.who] = Math.max(this.maxCombo[e.who], e.n); break; case 'swing': if (e.who === 0) { const m = w.f[0].move; if (m) this.lastMove = { name: m.name, s: m.s, a: m.a, r: m.r, dmg: 0, adv: '' }; } break;
      case 'roundEnd': if (e.winner === 0 && e.how === 'perfect') this.perfect = true; break; case 'matchEnd': this.endT = 0.35; break;
    }
  }
  private name = (b: number) => { const k = Object.keys(BTN).find((x) => (BTN as any)[x] === b) as keyof typeof BTN; return this.app.input.last === 'pad' ? PAD_NAME[k] : keyLabel(this.app.prog.data.binds[0][k][0] ?? ''); };
  update(dt: number) {
    if (!this.running) return; const f = this.app.fight; this.app.prog.data.playTime += this.paused ? 0 : dt;
    f.update(dt, () => { const m = this.app.input.read(); this.ticks++; if (this.cfg.mode === 'training' && this.showData) this.app.hud.input(m[0], this.name); return [this.app.auto ? this.app.auto.tick() : m[0], this.cpus[1] ? this.cpus[1].tick() : m[1]]; });
    this.app.hud.show(!this.over && f.world.phase !== 'intro'); if (!this.paused) this.app.hud.update(f.world, dt); if (this.cfg.mode === 'training') { this.app.hud.tr.style.display = this.app.hud.data.style.display = this.showData ? '' : 'none'; const l = this.lastMove, w = f.world; this.app.hud.frames([['Move', l.name || 'none'], ['Start-up', String(l.s)], ['Active', String(l.a)], ['Recovery', String(l.r)], ['Damage', String(l.dmg)], ['Advantage', l.adv || '0'], ['Combo', `${w.f[0].comboN} hits, ${w.f[0].comboDmg}`], ['Distance', w.dist.toFixed(2) + ' m'], ['Dummy', this.dummy]]); }
    if (this.endT > 0 && (this.endT -= dt) <= 0) { this.over = true; this.app.input.fighting = false; const w = f.world, s = w.f; this.onEnd?.({ winner: w.winner, hits: [s[0].stats.hits, s[1].stats.hits], combo: this.maxCombo, dmg: [s[0].stats.dmg, s[1].stats.dmg], specials: [s[0].stats.specials, s[1].stats.specials], blocks: [s[0].stats.blocks, s[1].stats.blocks], perfect: this.perfect, ult: this.ultHit, hp: Math.max(0, s[0].hp), seconds: Math.round(this.ticks / 60), wins: [...w.wins] as [number, number] }); }
  }
}
