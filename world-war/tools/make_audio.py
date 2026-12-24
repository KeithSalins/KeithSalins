"""Original sound for World War, synthesised from scratch. Usage: python3 make_audio.py ../public/assets/audio [sfx|music|amb|voice ...]
Announcer lines use flite's freely licensed `rms` voice, pitched down, doubled and given a hall."""
import os, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt
SR = 44100; OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
def T(d): return np.arange(int(d * SR)) / SR
def rng(s): return np.random.default_rng(abs(hash(str(s))) % 2**32 if not isinstance(s, int) else s)
def noise(d, s=0): return rng(s).standard_normal(int(d * SR))
def filt(x, lo=None, hi=None, o=2):
    if lo and hi: s = butter(o, [lo, min(hi, SR * .49)], 'bandpass', fs=SR, output='sos')
    elif lo: s = butter(o, lo, 'highpass', fs=SR, output='sos')
    else: s = butter(o, min(hi, SR * .49), 'lowpass', fs=SR, output='sos')
    return sosfilt(s, x)
def dec(d, k, a=.001): t = T(d); return np.minimum(1, t / a) * np.exp(-t * k)
def sweep(d, f0, f1, k): t = T(d); f = f1 + (f0 - f1) * np.exp(-t * k); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def sat(x, k=2): return np.tanh(x * k) / np.tanh(k)
def mix(*parts, d=None):
    n = max(int(o * SR) + len(p) for o, p in parts); y = np.zeros(n if d is None else int(d * SR))
    for o, p in parts: i = int(o * SR); e = min(len(y), i + len(p)); y[i:e] += p[:e - i]
    return y
def hall(d, k, s=5, lo=200, hi=6000):
    return np.stack([filt(noise(d, s + c) * np.exp(-T(d) * k), lo, hi) for c in (0, 1)])
def rev(x, wet=.25, d=1.6, k=3.2, hi=6000):
    m = x if x.ndim == 2 else np.stack([x, x]); h = hall(d, k, hi=hi); h /= np.sqrt((h ** 2).sum(1, keepdims=True)); w = np.stack([fftconvolve(m[c], h[c]) for c in (0, 1)]); n = w.shape[1]; o = np.zeros((2, n)); o[:, :m.shape[1]] = m; return o + w * wet
def save(name, x, peak=.89, br='96k'):
    x = np.atleast_2d(x); x = x / (np.abs(x).max() + 1e-9) * peak; f = 128
    if not name.startswith(('m_', 'a_')): x = x.copy(); x[:, -f:] *= np.linspace(1, 0, f)
    raw = (np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', str(x.shape[0]), '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, f'{OUT}/{name}.mp3'], input=raw, check=True)

# ------------------------------------------------------------------ impacts
def punch(v, heavy):
    d = .42 if heavy else .24; r = rng(v + 7); p = r.uniform(.9, 1.12)
    body = sweep(d, (190 if heavy else 260) * p, (48 if heavy else 82) * p, 34 if heavy else 48) * dec(d, 13 if heavy else 26)
    smack = filt(noise(d, v), 900 * p, 5200 * p) * dec(d, 60 if heavy else 85); knuckle = filt(noise(d, v + 50), 260, 900) * dec(d, 34, .002)
    x = body * (1.5 if heavy else .8) + smack * .55 + knuckle * .7
    if heavy: x = mix((0, x), (.006, filt(noise(d, v + 9), 90, 420) * dec(d, 17) * .8), (.018, filt(noise(.1, v + 3), 2500, 9000) * dec(.1, 70) * .25))
    return sat(x, 2.4)
def kick(v, heavy):
    d = .46 if heavy else .28; r = rng(v + 17); p = r.uniform(.9, 1.1)
    return sat(mix((0, sweep(d, 150 * p, 42 * p, 26) * dec(d, 12 if heavy else 22) * 1.4), (0, filt(noise(d, v + 3), 380, 2400) * dec(d, 42) * .9), (.012, filt(noise(d, v + 4), 1800, 7000) * dec(d, 75) * .35)), 2.2)
def block(v): d = .3; return sat(filt(noise(d, v), 300, 1500) * dec(d, 38) + sweep(d, 420, 140, 40) * dec(d, 30) * .8 + sum(np.sin(2 * np.pi * f * (1 + v * .03) * T(d)) * dec(d, 26) * .12 for f in (1240, 1873, 2650)), 1.8)
def whoosh(v, heavy):
    d = .34 if heavy else .2; t = T(d); e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** (2.2 if heavy else 3); n = noise(d, v + 30); lo = filt(n, 300, 900) * e; hi = filt(n, 900, 2600 + 300 * v) * e ** 1.6
    return lo * (1.0 if heavy else .4) + hi
def ring(d, fs, k, s=0): r = rng(s); return sum(np.sin(2 * np.pi * f * T(d) + r.uniform(0, 6)) * dec(d, k * (1 + i * .35)) / (1 + i * .5) for i, f in enumerate(fs))
def boom(d=1.6, f=95, v=0): return sat(sweep(d, f * 1.8, 30, 9) * dec(d, 3.4) * 1.6 + filt(noise(d, v), None, 700) * dec(d, 5, .004) * 1.6 + filt(noise(d, v + 1), 900, 5000) * dec(d, 13) * .4, 2.2)
def riserfx(d, f0, f1): t = T(d); f = f0 * (f1 / f0) ** (t / d); ph = 2 * np.pi * np.cumsum(f) / SR; return (np.sin(ph) + .5 * np.sin(ph * 2.01) + .3 * np.sin(ph * 3.02)) * (t / d) ** 1.6 + filt(noise(d, 3), 600, 6000) * (t / d) ** 2.4 * .8
def cheer(d, seed, shape):
    y = np.zeros(int(d * SR)); r = rng(seed); t = T(d)
    for i in range(38):
        f = r.uniform(170, 520); vib = 1 + .03 * np.sin(2 * np.pi * r.uniform(3, 7) * t + r.uniform(0, 6)) + .06 * np.interp(t, np.linspace(0, d, 9), r.standard_normal(9)); ph = 2 * np.pi * np.cumsum(f * vib) / SR; v = sum(np.sin(ph * n) / n for n in range(1, 9))
        a = np.interp(t, np.linspace(0, d, 12), np.clip(r.uniform(-.4, 1, 12), 0, 1)); y += filt(v * a, r.uniform(500, 800), r.uniform(1100, 2400)) * r.uniform(.4, 1)
    y = y / np.abs(y).max() + filt(noise(d, seed + 1), 500, 3800) * .16; return y * shape(t / d)
def sfx():
    S = {}
    for v in range(3): S[f'punch_l{v}'] = punch(v, 0); S[f'punch_h{v}'] = punch(v, 1); S[f'kick_l{v}'] = kick(v, 0); S[f'kick_h{v}'] = kick(v, 1); S[f'block{v}'] = block(v); S[f'whoosh_l{v}'] = whoosh(v, 0); S[f'whoosh_h{v}'] = whoosh(v, 1)
    for v in range(3):
        S[f'step_stone{v}'] = filt(noise(.12, v), 180, 1500) * dec(.12, 55) + sweep(.12, 160, 70, 60) * dec(.12, 45) * .8
        S[f'step_wet{v}'] = mix((0, filt(noise(.2, v), 200, 1300) * dec(.2, 45)), (.015, filt(noise(.2, v + 8), 1800, 7000) * dec(.2, 24, .01) * .5))
        S[f'step_sand{v}'] = filt(noise(.18, v + 20), 700, 4200) * dec(.18, 26, .012); g = noise(.22, v + 40); S[f'step_snow{v}'] = filt(g * (np.abs(filt(g, None, 90)) > .035), 500, 3000) * dec(.22, 17, .02)
        S[f'step_mud{v}'] = filt(noise(.2, v + 60), 120, 900) * dec(.2, 24, .01) + sweep(.2, 210, 500, 12) * dec(.2, 40) * .2
    S['jump'] = whoosh(1, 0) * .8 + 0; S['land'] = kick(5, 0); S['dash'] = whoosh(4, 1); S['fall'] = mix((0, kick(8, 1)), (.02, filt(noise(.4, 81), 100, 1200) * dec(.4, 14)))
    S['grab'] = mix((0, filt(noise(.16, 70), 400, 3000) * dec(.16, 30, .01)), (.03, kick(3, 0) * .6)); S['armor'] = sat(ring(.6, (310, 517, 811, 1290, 1777), 9) + punch(1, 1).copy()[:int(.6 * SR)].__add__(0) if False else mix((0, ring(.6, (310, 517, 811, 1290), 9)), (0, punch(1, 1))), 1.6)
    S['parry'] = rev(mix((0, ring(1.1, (1180, 1766, 2640, 3520, 5290), 5)), (0, filt(noise(.1, 6), 3000, 11000) * dec(.1, 60))), .3)
    S['clash'] = rev(sat(ring(.9, (620, 977, 1543, 2219, 3391, 4800), 6, 4) + filt(noise(.9, 5), 2000, 9000) * dec(.9, 45), 1.5), .25); S['tech'] = mix((0, block(2)), (.02, whoosh(2, 0) * .6))
    t = T(.7); S['charge'] = riserfx(.55, 140, 760) * .7; S['special'] = mix((0, whoosh(5, 1)), (.02, sweep(.5, 640, 120, 8) * dec(.5, 8, .01) * .7)); S['ex'] = rev(mix((0, riserfx(.22, 400, 1500) * .5), (.2, ring(.7, (880, 1320, 1760), 6)), (.2, boom(.7, 120))), .25)
    S['super'] = rev(mix((0, riserfx(.62, 90, 1100)), (.0, ring(1.2, (220, 331, 443, 661), 2.4) * .5), (.62, boom(1.7, 130) * 1.4), (.62, filt(noise(1, 11), 3000, 12000) * dec(1, 7) * .3)), .35, 2.4, 2)
    S['boom'] = rev(boom(), .25); S['bigboom'] = rev(mix((0, boom(2.4, 80)), (.03, filt(noise(2, 2), 60, 260) * dec(2, 2.4, .02) * 1.2)), .35, 2.6, 1.7)
    b = rng(4); z = sum(mix((b.uniform(0, .3), filt(noise(.08, i), 1800, 9000) * dec(.08, 60)), d=.5) for i in range(16)); S['zap'] = sat(z + np.sign(np.sin(2 * np.pi * (95 + 40 * np.sin(2 * np.pi * 31 * T(.5))) * T(.5))) * dec(.5, 8) * .35, 1.8)
    S['ice'] = rev(sum(mix((b.uniform(0, .18), ring(.5, (b.uniform(1800, 5200), b.uniform(3000, 7000)), 11)), d=.8) for _ in range(12)) + mix((0, filt(noise(.3, 9), 2500, 9000) * dec(.3, 22)), d=.8), .3)
    S['fire'] = filt(noise(.9, 14), 120, 1600) * dec(.9, 4.5, .04) * (1 + .5 * filt(noise(.9, 15), None, 30) * 12); S['metal'] = rev(ring(.9, (417, 689, 1130, 1871, 2903), 6, 8) + filt(noise(.9, 5), 1500, 6000) * dec(.9, 60), .2)
    S['paper'] = sum(mix((i * .035, filt(noise(.1, i + 90), 2200, 9000) * dec(.1, 34, .012)), d=.45) for i in range(7)); S['coin'] = rev(mix((0, ring(.5, (1975, 3950, 5920), 9)), (.07, ring(.7, (2637, 5274, 7900), 7))), .2); S['wind'] = whoosh(9, 1) + mix((0, filt(noise(.7, 77), 250, 1100) * np.sin(np.pi * T(.7) / .7) ** 2), d=.7)[:len(whoosh(9, 1))]
    S['splash'] = mix((0, filt(noise(.5, 21), 600, 5000) * dec(.5, 11, .008)), (.02, sweep(.3, 500, 1300, 9) * dec(.3, 20) * .2)); S['gallop'] = mix(*[(o + i * .33, kick(i % 3, 0) * (.8 if o else 1)) for i in range(3) for o in (0, .09, .18)]); S['saw'] = sat(np.sign(np.sin(2 * np.pi * 88 * T(.8) + 4 * np.sin(2 * np.pi * 27 * T(.8)))) * np.sin(np.pi * T(.8) / .8) * .5 + filt(noise(.8, 32), 1500, 6000) * np.sin(np.pi * T(.8) / .8) * .4, 1.5)
    S['bell'] = rev(ring(2.6, (196, 392, 470, 588, 784, 1176), 1.4), .3); S['dizzy'] = sum(mix((i * .12, ring(.3, (1568 * 2 ** ([0, 4, 7, 4, 0, 4][i] / 12),), 9)), d=1) for i in range(6)); S['warn'] = mix(*[(i * .16, ring(.14, (988, 1976), 12)) for i in range(2)]); S['power'] = rev(mix((0, riserfx(.4, 200, 900) * .6), (.36, ring(.8, (440, 660, 880, 1320), 4))), .25)
    S['ko'] = rev(mix((0, boom(2.6, 110) * 1.5), (0, punch(2, 1)), (.0, ring(2.4, (98, 147, 196), 1.5) * .8), (.05, filt(noise(2.2, 40), 200, 2000) * dec(2.2, 2.6) * .4)), .45, 3, 1.4)
    S['cheer'] = rev(cheer(3.0, 3, lambda k: np.minimum(1, k * 6) * (1 - k) ** .8), .3); S['gasp'] = rev(cheer(1.3, 9, lambda k: np.minimum(1, k * 9) * (1 - k) ** 1.6), .3); S['roar'] = rev(cheer(4.5, 21, lambda k: np.minimum(1, k * 4) * (1 - k) ** .6), .4)
    S['ui_move'] = mix((0, ring(.09, (1318, 2637), 42)), (0, filt(noise(.03, 1), 3000, 9000) * dec(.03, 140) * .4)); S['ui_ok'] = rev(mix((0, sweep(.4, 170, 52, 22) * dec(.4, 11) * 1.3), (0, ring(.7, (659, 988, 1318), 7) * .55), (0, filt(noise(.08, 2), 1500, 7000) * dec(.08, 60) * .4)), .22)
    S['ui_back'] = mix((0, ring(.22, (494, 740), 16)), (.05, ring(.25, (370, 554), 14))); S['ui_deny'] = sat(mix((0, ring(.12, (180, 187), 18)), (.1, ring(.2, (150, 157), 14))), 2); S['ui_type'] = filt(noise(.03, 3), 2500, 8000) * dec(.03, 150)
    S['select'] = rev(mix((0, boom(.9, 130)), (0, ring(1.6, (294, 440, 587, 880), 2.6) * .7), (0, whoosh(3, 1) * .6)), .35); S['unlock'] = rev(mix((0, riserfx(1.0, 80, 900) * .8), (1.0, boom(2, 110) * 1.4), *[(1.0 + i * .09, ring(2.2, (587 * 2 ** (s / 12), 1174 * 2 ** (s / 12)), 2) * .5) for i, s in enumerate((0, 4, 7, 12))]), .45, 3, 1.4)
    return S
# ------------------------------------------------------------------ ambience, all loopable
def loop(x, f=1.5): n = int(f * SR); x = np.atleast_2d(x); h, t = x[:, :n].copy(), x[:, -n:]; k = np.linspace(0, 1, n); y = x[:, :-n].copy(); y[:, :n] = h * np.sqrt(k) + t * np.sqrt(1 - k); return y
def slow(d, s, n=14, lo=.4): return np.interp(T(d), np.linspace(0, d, n), rng(s).uniform(lo, 1, n))
def amb():
    d = 21.5; A = {}; r = rng(8); st = lambda f: np.stack([f(0), f(100)])
    A['a_rain'] = loop(st(lambda s: filt(noise(d, s + 1), 900, 7000) * .5 * slow(d, s + 2, lo=.7) + filt(noise(d, s + 3), 120, 500) * .5 + sum(mix((r.uniform(0, d - 1), ring(.06, (r.uniform(1500, 4200),), 70) * r.uniform(.1, .7)), d=d) for _ in range(140))))
    cr = lambda s: sum(np.sin(2 * np.pi * f * T(d)) * (np.sin(2 * np.pi * p * T(d)) > .2) * (np.sin(2 * np.pi * .7 * T(d) + p) > 0) * .035 for f, p in ((4200 + s, 14), (4630 - s, 17), (3900, 12.3))); heli = lambda s: filt(noise(d, s + 6), 50, 260) * (.5 + .5 * np.sin(2 * np.pi * 10.5 * T(d))) ** 3 * np.sin(np.pi * T(d) / d) ** 2
    A['a_night'] = loop(st(lambda s: filt(noise(d, s + 5), 500, 4500) * .28 * slow(d, s, lo=.8) + filt(cr(s * .2), 2500, 9000) + heli(s) * 1.6)); A['a_wind'] = loop(st(lambda s: filt(noise(d, s + 7), 180, 620) * slow(d, s + 1, 11, .15) ** 2 * 1.4 + filt(noise(d, s + 8), 700, 1500) * slow(d, s + 2, 17, .05) ** 3 * .6))
    bell = mix(*[(o, ring(5, (f, f * 2.01, f * 2.9), 1.1) * .22) for o, f in ((2.5, 523), (9.4, 392), (15.2, 587))], d=d); A['a_court'] = loop(st(lambda s: filt(noise(d, s + 9), 300, 2600) * .3 * slow(d, s + 4, 13, .1) ** 2 + bell * .8 + sum(mix((r.uniform(0, d - 1), filt(noise(.3, i), 2500, 7000) * dec(.3, 16, .05) * .25), d=d) for i in range(18))))
    A['a_crowd'] = loop(st(lambda s: cheer(d, s + 31, lambda k: 1 + 0 * k) * slow(d, s + 5, 12, .5) + filt(noise(d, s + 32), 200, 900) * .12)); A['a_battle'] = loop(st(lambda s: filt(noise(d, s + 11), 60, 420) * .4 * slow(d, s + 6) + sum(mix((o, filt(boom(2.4, 60, i), None, 380) * a), d=d) for i, (o, a) in enumerate(((1.5, .8), (6.2, .4), (10.8, .9), (16.1, .5)))) + sum(mix((r.uniform(0, d - 1), filt(noise(.05, i), 1200, 5000) * dec(.05, 90) * r.uniform(.1, .5)), d=d) for i in range(120))))
    return A
# ------------------------------------------------------------------ music
def hz(n): return 440 * 2 ** ((n - 69) / 12)
def tone(n, d, kind, v=1.0, s=0):
    f = hz(n); rel = {'brass': .22, 'str': .35, 'spic': .08, 'choir': .6, 'bass': .08, 'low': .3}[kind]; t = T(d + rel); r = rng(n * 31 + s)
    if kind == 'spic': e = np.minimum(1, t / .006) * np.exp(-t * 11); br = 5
    else:
        a = {'brass': .05, 'str': .22, 'choir': .45, 'bass': .008, 'low': .03}[kind]; e = np.minimum(1, t / a) * np.where(t > d, np.exp(-(t - d) * 5 / rel), 1); br = {'brass': 7, 'str': 5, 'choir': 4, 'bass': 9, 'low': 8}[kind]
    y = np.zeros((2, len(t)))
    for q in range({'brass': 3, 'str': 5, 'spic': 4, 'choir': 6, 'bass': 2, 'low': 3}[kind]):
        det = 2 ** (r.uniform(-9, 9) / 1200); vib = 1 + (.0035 * np.sin(2 * np.pi * r.uniform(4.6, 5.8) * t + r.uniform(0, 6)) * np.minimum(1, t * 2) if kind in ('str', 'choir', 'brass') else 0); ph = 2 * np.pi * np.cumsum(f * det * vib * np.ones_like(t)) / SR + r.uniform(0, 6); w = np.zeros_like(t)
        for h in range(1, 22):
            if f * h > 9000: break
            g = 1 / h * np.exp(-h / br * (1.4 if kind != 'brass' else (2.2 - 1.5 * np.minimum(1, t / .09)) + .5 * np.minimum(1, t / max(d, .01))))
            if kind == 'choir': F = f * h; g = g * (.25 + 2.2 * np.exp(-((F - 640) / 160) ** 2) + 1.7 * np.exp(-((F - 1080) / 190) ** 2) + .8 * np.exp(-((F - 2500) / 300) ** 2))
            w += np.sin(ph * h) * g
        p = r.uniform(.25, .75); y[0] += w * (1 - p); y[1] += w * p
    y *= e * v
    return np.stack([sat(c, 1.6) for c in y]) if kind in ('bass', 'low') else y
def drum(k, v=1.0, s=0):
    if k == 'taiko': x = sweep(1.0, 135, 52, 18) * dec(1.0, 5.5) * 1.6 + filt(noise(1.0, s), 200, 1400) * dec(1.0, 34) * .6
    elif k == 'tom': x = sweep(.6, 220, 96, 20) * dec(.6, 9) + filt(noise(.6, s), 400, 2400) * dec(.6, 40) * .4
    elif k == 'kick': x = sat(sweep(.4, 170, 44, 38) * dec(.4, 11) * 1.5, 2)
    elif k == 'snare': x = filt(noise(.32, s), 900, 7000) * dec(.32, 17) * .8 + sweep(.32, 300, 180, 30) * dec(.32, 24)
    elif k == 'hat': x = filt(noise(.08, s), 7000) * dec(.08, 60) * .35
    elif k == 'anvil': x = ring(.9, (1210, 1893, 2741, 4100), 7, 3) * .35
    elif k == 'cym': x = filt(noise(2.6, s), 3500) * dec(2.6, 2.6) * .34
    elif k == 'swell': x = filt(noise(1.7, s), 2500) * (T(1.7) / 1.7) ** 3 * .45
    elif k == 'hit': x = boom(1.8, 90)
    return np.stack([x, x]) * v
class Song:
    def __init__(s, bpm, bars, tail=3): s.b = 60 / bpm; s.len = bars * 4 * s.b; s.bus = {k: np.zeros((2, int((s.len + tail) * SR))) for k in ('dry', 'wet')}; s.c = {}
    def add(s, beat, x, wet=.5):
        i = int(beat * s.b * SR); e = min(s.bus['dry'].shape[1], i + x.shape[1]); s.bus['dry'][:, i:e] += x[:, :e - i]; s.bus['wet'][:, i:e] += x[:, :e - i] * wet
    def n(s, beat, note, beats, kind, v=1.0, wet=.5):
        key = (note, round(beats, 3), kind); x = s.c.get(key)
        if x is None: x = s.c[key] = tone(note, beats * s.b * (.95 if kind != 'spic' else 1), kind)
        s.add(beat, x * v, wet)
    def d(s, beat, k, v=1.0, wet=.35): 
        x = s.c.get(k); x = drum(k) if x is None else x; s.c[k] = x; s.add(beat, x * v, wet)
    def out(s, loop=True, amt=.5):
        w = rev(s.bus['wet'], 1, 2.6, 1.9, 5200)[:, :s.bus['dry'].shape[1]] - s.bus['wet']; y = s.bus['dry'] + w * amt; n = int(s.len * SR)
        if loop: y[:, :y.shape[1] - n] += y[:, n:]; y = y[:, :n]
        y = np.stack([filt(c, 28) for c in y]); y /= np.percentile(np.abs(y), 99.7); return np.tanh(y * 1.05) * .8
def groove(S, bar, lv, fill=False):
    b = bar * 4
    for q, v in ((0, 1), (.75, .5), (1.5, .8), (2.5, .85), (3, .5), (3.5, .6)): S.d(b + q, 'taiko', v * .75)
    if lv > 0:
        for q in (0, 1.5, 2.5): S.d(b + q, 'kick', .8, .05)
        for q in (1, 3): S.d(b + q, 'snare', .7, .3)
    if lv > 1:
        for q in range(8): S.d(b + q / 2, 'hat', .9 if q % 2 else .5, .1)
    if fill:
        for i, q in enumerate((2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75)): S.d(b + q, 'tom', .4 + i * .08)
        S.d(b, 'swell', .8, .2)
def fight(root, bpm, prog, seed, mel, boss=False):
    S = Song(bpm, 32)
    for bar in range(32):
        b = bar * 4; off, minor = prog[(bar // 2) % len(prog)]; R = root + off; th = 3 if minor else 4; sec = bar // 8; lv = (1, 2, 0, 2)[sec]
        groove(S, bar, lv, bar % 8 == 7)
        if bar % 8 == 0: S.d(b, 'cym', .8); S.d(b, 'hit', .8)
        pat = [0, 0, 12, 0, 7, 0, th + 12, 12, 0, 0, 12, 0, 7, th, 7, 12]
        for i in range(16):
            v = .5 if i % 4 == 0 else .32
            if sec != 2 or i % 2 == 0: S.n(b + i / 4, R + 12 + pat[i], .25, 'spic', v, .35)
            if sec in (1, 3) and i % 2 == 0: S.n(b + i / 4, R - 12, .25, 'bass', .5, .05)
        if sec != 1 or True: S.n(b, R - 12, 4 if bar % 2 else 4, 'low', .28, .3)
        if bar % 2 == 0: [S.n(b, R + 12 + k, 8, 'choir' if sec >= 2 else 'str', .20 if sec >= 2 else .15, .8) for k in (0, 7, 12 + th)]
        if boss and bar % 2: S.d(b + 3, 'anvil', .8, .6)
        if sec in (1, 3):
            for q, l, k in mel[(bar % 8)]: S.n(b + q, root + 12 + k, l, 'brass', .42, .55); S.n(b + q, root + k, l, 'brass', .26, .5)
        elif sec == 2:
            for q, l, k in mel[(bar % 8)]:
                if l >= 1: S.n(b + q, root + 24 + k, l, 'str', .28, .8)
        else:
            for q in (0, 1.5, 2.5): S.n(b + q, R, .4, 'brass', .42, .4); S.n(b + q, R + 7, .4, 'brass', .3, .4)
    return S.out()
M1 = [[(0, 1.5, 12), (1.5, .5, 14), (2, 2, 15)], [(0, 1, 14), (1, 1, 12), (2, 2, 7)], [(0, 1.5, 8), (1.5, .5, 12), (2, 2, 15)], [(0, 3, 14)], [(0, 1.5, 12), (1.5, .5, 14), (2, 2, 19)], [(0, 1, 17), (1, 1, 15), (2, 2, 14)], [(0, 1, 15), (1, 1, 14), (2, 1, 12), (3, 1, 8)], [(0, 3, 7)]]
M2 = [[(0, .5, 7), (.5, .5, 12), (1, 3, 15)], [(0, 1, 14), (1, 1, 10), (2, 2, 12)], [(0, .5, 8), (.5, .5, 12), (1, 3, 17)], [(0, 2, 15), (2, 2, 14)], [(0, .5, 7), (.5, .5, 12), (1, 3, 19)], [(0, 1, 17), (1, 1, 15), (2, 2, 14)], [(0, 1.5, 12), (1.5, .5, 11), (2, 2, 14)], [(0, 3, 12)]]
def menu():
    S = Song(84, 24); P = [(0, 1), (-4, 0), (3, 0), (-2, 0), (0, 1), (5, 1), (-4, 0), (-5, 0)]
    for bar in range(24):
        b = bar * 4; o, m = P[(bar) % 8]; R = 50 + o; th = 3 if m else 4; sec = bar // 8
        for k in (0, 7, 12, 12 + th): S.n(b, R - 12 + k, 4, 'str', .22, .9)
        S.n(b, R - 24, 4, 'low', .3, .4); S.d(b, 'taiko', .8, .9); S.d(b + 2.5, 'taiko', .35, .9)
        if sec: 
            for i in range(8): S.n(b + i / 2, R + 12 + (0, 7, 12, 7, 12 + th, 12, 7, 12)[i], .5, 'spic', .26, .8)
            for q, l, k in M1[bar % 8]: S.n(b + q, 50 + 12 + k, l, 'brass' if sec == 2 else 'choir', .36 if sec == 2 else .3, .9)
        if sec == 2:
            for q in (0, 1.5, 3): S.d(b + q, 'taiko', .7, .7)
            if bar % 4 == 3: [S.d(b + 3 + i / 4, 'tom', .4 + .1 * i) for i in range(4)]
        if bar % 8 == 0: S.d(b, 'cym', .6, .8); S.d(b, 'hit', .6, .8)
        if bar % 8 == 7: S.d(b + 1.6, 'swell', .7, .5)
    return S.out(amt=.7)
def select():
    S = Song(112, 16); P = [(0, 1), (0, 1), (-4, 0), (-2, 0)]
    for bar in range(16):
        b = bar * 4; o, m = P[(bar // 2) % 4]; R = 48 + o; th = 3 if m else 4
        for i in range(8): S.n(b + i / 2, R - 12 + (12 if i in (3, 6) else 0), .5, 'bass', .5, .05); S.d(b + i / 2, 'hat', .8 if i % 2 else .4, .1)
        for q, v in ((0, .9), (1.5, .5), (2, .7), (3.25, .5)): S.d(b + q, 'taiko', v * .8)
        S.d(b + 1, 'snare', .4, .5); S.d(b + 3, 'snare', .4, .5)
        for i in range(16):
            if (i * 5 + bar) % 8 in (0, 3, 6): S.n(b + i / 4, R + 12 + (0, 7, 12, 12 + th)[(i + bar) % 4], .25, 'spic', .4, .7)
        if bar % 2 == 0: [S.n(b, R + k, 8, 'str', .16, .9) for k in (0, 7, 12 + th)]
        if bar >= 8 and bar % 2 == 0: S.n(b, R + 12, 1.5, 'brass', .3, .7); S.n(b + 1.5, R + 19, 5, 'brass', .3, .7)
        if bar % 8 == 0: S.d(b, 'cym', .6, .6)
    return S.out()
def victory():
    S = Song(100, 4, 4)
    for q, l, ns in ((0, .5, (50, 57, 62)), (.5, .5, (50, 57, 62)), (1, 2, (54, 57, 62, 66)), (3, 1, (55, 59, 62, 67)), (4, 1, (57, 61, 64, 69)), (5, 6, (50, 57, 62, 66, 74))):
        for n in ns: S.n(q, n, l, 'brass', .4, .8); S.n(q, n, l, 'str', .2, .8)
        S.d(q, 'taiko', 1, .7)
    S.d(5, 'cym', 1, .7); S.d(5, 'hit', 1, .7); return S.out(False)
MUSIC = {'m_menu': lambda: menu(), 'm_select': lambda: select(), 'm_fight1': lambda: fight(38, 138, [(0, 1), (-4, 0), (3, 0), (-2, 0)], 1, M1), 'm_fight2': lambda: fight(40, 146, [(0, 1), (0, 1), (-4, 0), (-5, 0)], 2, M2), 'm_boss': lambda: fight(36, 152, [(0, 1), (1, 0), (-4, 0), (-5, 0)], 3, M2, True), 'm_victory': victory}
# ------------------------------------------------------------------ announcer
LINES = {'round1': 'Round one!', 'round2': 'Round two!', 'round3': 'Round three!', 'final': 'Final round!', 'fight': 'Fight!', 'ko': 'Kay, oh!', 'time': "Time's up!", 'sudden': 'Sudden death!', 'perfect': 'Perfect!', 'win': 'Victory!', 'title': 'World war.', 'choose': 'Choose your champion.', 'unlock': 'A new challenger has arrived.', 'gameover': 'Game over.', 'double': 'Double kay oh!', 'champion': 'You are the champion of the world.', 'ready': 'Get ready.', 'combo': 'Unstoppable!'}
def voice(k):
    f = tempfile.mktemp('.wav'); subprocess.run(['flite', '-voice', 'rms', '--setf', 'duration_stretch=1.12', '--setf', 'int_f0_target_mean=92', '--setf', 'int_f0_target_stddev=26', '-t', LINES[k], '-o', f], check=True)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ar', str(SR), '-ac', '1', '-f', 's16le', '-'], capture_output=True, check=True).stdout; os.unlink(f); x = np.frombuffer(raw, '<i2') / 32768; nz = np.where(np.abs(x) > .01)[0]; x = x[max(0, nz[0] - 200):nz[-1] + 1500]
    def shift(x, r): i = np.arange(0, len(x) - 1, r); return np.interp(i, np.arange(len(x)), x)
    a = shift(x, .84); b = shift(x, .80); c = shift(x, .42 * 2 * .985); y = mix((0, a), (.011, b * .6), (.019, c * .5)); sub = filt(np.abs(y), 60, 150) * 1.6; y = filt(y, 90, 8500); y = y + filt(y, 2200, 5200) * .7 + sub; e = np.sqrt(filt(y ** 2, None, 12).clip(1e-5)); y = sat(y / (e ** .6 + .02) * .5, 2.0)
    return rev(y, .2, 1.8, 3.0, 5000)
def job(a):
    kind, k = a
    if kind == 'sfx':
        for n, x in sfx().items(): save(n, x, .85, '80k')
    elif kind == 'amb':
        for n, x in amb().items(): save(n, x, .5, '96k')
    elif kind == 'music': save(k, MUSIC[k](), .8, '128k')
    else: save('v_' + k, voice(k), .92, '80k')
    return kind, k
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); want = sys.argv[2:] or ['sfx', 'amb', 'music', 'voice']; J = [(w, '') for w in want if w in ('sfx', 'amb')] + [('music', m) for m in MUSIC if 'music' in want or m in want] + [('voice', v) for v in LINES if 'voice' in want]
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(job, J): print(*r, flush=True)
