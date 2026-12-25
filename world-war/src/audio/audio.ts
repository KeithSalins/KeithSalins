import type { Settings } from '../progression/save';
import { ASSETS } from '../render/fighterView';
import { clamp } from '../core/math';

const LOOP: Record<string, number> = { m_menu: 24 * 4 * 60 / 84, m_select: 16 * 4 * 60 / 112, m_fight1: 32 * 4 * 60 / 138, m_fight2: 32 * 4 * 60 / 146, m_boss: 32 * 4 * 60 / 152 };
type Bus = 'music' | 'sfx' | 'voice' | 'amb';
/** Web Audio mixer. Files load on demand; if one is missing or audio is unavailable the game carries on and a synthesised stand-in is used. */
export class Sound {
  ctx: AudioContext | null = null; private bus!: Record<Bus | 'master', GainNode>; private buf = new Map<string, Promise<AudioBuffer | null>>(); private song: { id: string; src: AudioBufferSourceNode; g: GainNode } | null = null; private air: { id: string; src: AudioBufferSourceNode; g: GainNode } | null = null; private wantSong = ''; private wantAir = ''; private last = new Map<string, number>(); private voiceEnd = 0;
  constructor(private s: () => Settings) {}
  /** Browsers only allow sound after a gesture. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try { const C = globalThis.AudioContext ?? (globalThis as any).webkitAudioContext; if (!C) return; const c = (this.ctx = new C()), g = () => c.createGain(); this.bus = { master: g(), music: g(), sfx: g(), voice: g(), amb: g() }; const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.16; for (const k of ['music', 'sfx', 'voice', 'amb'] as Bus[]) this.bus[k].connect(this.bus.master); this.bus.master.connect(lim).connect(c.destination); this.levels(); const m = this.wantSong, a = this.wantAir; this.wantSong = this.wantAir = ''; if (m) this.music(m); if (a) this.ambience(a.slice(2)); this.preload(); } catch { this.ctx = null; }
  }
  levels() { if (!this.ctx) return; const s = this.s(), t = this.ctx.currentTime, set = (b: Bus | 'master', v: number) => this.bus[b].gain.setTargetAtTime(v * v, t, 0.04); set('master', s.master); set('music', s.music * 0.85); set('sfx', s.sfx); set('voice', s.voice); set('amb', s.sfx * 0.7); }
  private load(id: string): Promise<AudioBuffer | null> {
    let p = this.buf.get(id); if (!p) { p = fetch(`${ASSETS}audio/${id}.mp3`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((b) => this.ctx!.decodeAudioData(b)).catch(() => this.synth(id)); this.buf.set(id, p); } return p;
  }
  private preload() { for (const k of ['punch_l', 'punch_h', 'kick_l', 'kick_h', 'block', 'whoosh_l', 'whoosh_h']) for (let i = 0; i < 3; i++) void this.load(k + i); for (const k of ['ui_move', 'ui_ok', 'ui_back', 'ui_deny', 'jump', 'land', 'dash', 'fall', 'special', 'super', 'boom', 'ko', 'cheer', 'gasp', 'v_fight', 'v_round1', 'v_ko']) void this.load(k); }
  private synth(id: string): AudioBuffer | null {
    const c = this.ctx!; if (id.startsWith('m_') || id.startsWith('a_') || id.startsWith('v_')) return null; const n = Math.floor(c.sampleRate * 0.22), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), ui = id.startsWith('ui'), f = ui ? 900 : 95, k = ui ? 26 : 17; for (let i = 0; i < n; i++) { const t = i / c.sampleRate; d[i] = (Math.sin(6.283 * f * t * (1 - t)) * 0.6 + (Math.random() * 2 - 1) * (ui ? 0.03 : 0.4)) * Math.exp(-t * k); } return b;
  }
  /** Fire a one-shot. `x` is a stage position used for panning. */
  play(id: string, o: { v?: number; x?: number; r?: number; bus?: Bus; gap?: number } = {}) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const now = c.currentTime; if (now - (this.last.get(id) ?? -1) < (o.gap ?? 0.035)) return; this.last.set(id, now);
    void this.load(id).then((b) => { if (!b || c.currentTime - now > 0.35) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = o.r ?? 1; g.gain.value = o.v ?? 1; let n: AudioNode = s.connect(g); if (o.x && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.x / 6, -0.75, 0.75); n = n.connect(p); } n.connect(this.bus[o.bus ?? 'sfx']); s.start(); });
  }
  vary(id: string, n = 3, o: Parameters<Sound['play']>[1] = {}) { this.play(id + Math.floor(Math.random() * n), { ...o, r: (o.r ?? 1) * (0.94 + Math.random() * 0.12) }); }
  /** Announcer lines duck the music. */
  say(id: string) {
    const c = this.ctx; if (!c || c.state !== 'running') return; void this.load('v_' + id).then((b) => { if (!b) return; const s = c.createBufferSource(); s.buffer = b; s.connect(this.bus.voice); s.start(); const t = c.currentTime, v = this.s().music * 0.85, g = this.bus.music.gain; g.cancelScheduledValues(t); g.setTargetAtTime(v * v * 0.45, t, 0.06); this.voiceEnd = t + b.duration * 0.6; g.setTargetAtTime(v * v, this.voiceEnd, 0.35); });
  }
  private swap(cur: Sound['song'], id: string, bus: Bus, fade: number, done: (x: Sound['song']) => void, still: () => boolean, loop = true) {
    const c = this.ctx; if (!c) return; if (cur) { cur.g.gain.setTargetAtTime(0, c.currentTime, fade / 3); const o = cur; setTimeout(() => { try { o.src.stop(); } catch { /* already stopped */ } }, fade * 1500); done(null); } if (!id) return;
    void this.load(id).then((b) => { if (!b || !still()) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = loop; if (LOOP[id] && b.duration >= LOOP[id] - 0.05) { s.loopEnd = Math.min(b.duration, LOOP[id]); } g.gain.value = 0; g.gain.setTargetAtTime(1, c.currentTime, fade / 3); s.connect(g).connect(this.bus[bus]); s.start(); done({ id, src: s, g }); });
  }
  music(id: string, fade = 0.8) { if (this.wantSong === id) return; this.wantSong = id; if (this.ctx) this.swap(this.song, id, 'music', fade, (x) => { this.song = x; }, () => this.wantSong === id, id !== 'm_victory'); }
  ambience(id: string) { const k = id && `a_${id}`; if (this.wantAir === k) return; this.wantAir = k; if (this.ctx) this.swap(this.air, k, 'amb', 1.2, (x) => { this.air = x; }, () => this.wantAir === k); }
  suspend(on: boolean) { if (!this.ctx) return; if (on) void this.ctx.suspend(); else void this.ctx.resume(); }
  get playing() { return this.song?.id ?? ''; }
}
