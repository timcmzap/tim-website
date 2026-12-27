"""Writes the soundtrack: python3 film/score.py physical|money out.wav
Everything is synthesised here, so there is no licence to clear. 120 bpm, so
every cut in the films (all on half seconds) lands on a beat."""
import sys, wave
import numpy as np
SR = 44100; N = 60 * SR; rng = np.random.default_rng(4); which, path = sys.argv[1:3]
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
if which == 'physical':
    chords = [(38, [57, 62, 64, 69]), (35, [57, 62, 66, 69]), (43, [59, 62, 66, 69]), (45, [57, 62, 64, 69])]; cuts = [5, 8, 10.5, 13, 15.5, 22.5, 29.5, 37, 43, 46, 48.5, 51, 55]; start = 5
else:
    chords = [(40, [55, 59, 62, 66]), (36, [55, 59, 64, 67]), (43, [55, 59, 62, 69]), (38, [57, 62, 64, 69])]; cuts = [6, 13, 20, 26, 31, 35.5, 41.5, 48.5, 53]; start = 6
bus = {k: np.zeros((N + 4 * SR, 2)) for k in ('pad', 'pluck', 'low', 'air')}
def add(b, t, x, pan=0.0):
    i = int(t * SR); a = (pan + 1) * np.pi / 4; bus[b][i:i + len(x), 0] += x[:N + 4 * SR - i] * np.cos(a); bus[b][i:i + len(x), 1] += x[:N + 4 * SR - i] * np.sin(a)
def band(x, lo, hi):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(F / (1 + (f / hi) ** 4) * (1 - 1 / (1 + (f / max(lo, 1)) ** 4)), len(x))
for c in range(15):
    root, notes = chords[c % 4]; T0 = c * 4; L = int(5.4 * SR); t = np.arange(L) / SR; env = np.clip(t / 1.0, 0, 1) ** 1.5 * np.clip((5.4 - t) / 1.4, 0, 1) ** 1.5
    for j, n in enumerate(notes):
        for d, pan in ((-0.05, -0.6), (0.05, 0.6)):
            f = hz(n + d); x = sum(np.sin(2 * np.pi * f * h * t + rng.uniform(0, 6)) / h ** 1.6 for h in range(1, 7)); add('pad', T0, x * env * 0.034, pan * (0.5 + j * 0.15))
    if T0 + 4 > start:
        for b in range(8):
            tb = T0 + b * 0.5
            if tb < start or tb >= 57.5: continue
            t2 = np.arange(int(0.42 * SR)) / SR; e = np.clip(t2 / 0.012, 0, 1) * np.exp(-t2 * 5.5); w = (1.0 if b % 4 == 0 else 0.55)
            add('low', tb, (np.sin(2 * np.pi * hz(root) * t2) + 0.35 * np.sin(2 * np.pi * hz(root + 12) * t2)) * e * 0.17 * w)
            k = np.sin(2 * np.pi * (48 * t2 + 5.5 * (1 - np.exp(-t2 * 30)))) * np.exp(-t2 * 13); add('low', tb, k * (0.20 if b % 2 == 0 else 0.0))
            h = band(rng.standard_normal(int(0.07 * SR)), 6000, 13000) * np.exp(-np.arange(int(0.07 * SR)) / SR * 70); add('air', tb + 0.25, h * 0.055, 0.25)
        seq = [0, 2, 1, 3, 2, 3, 1, 2]
        for s in range(16):
            ts = T0 + s * 0.25
            if ts < start or ts >= 57.5 or (s % 8) in (3, 6): continue
            n = notes[seq[s % 8]] + 12; t3 = np.arange(int(1.1 * SR)) / SR; f = hz(n)
            x = (np.sin(2 * np.pi * f * t3) + 0.28 * np.sin(4 * np.pi * f * t3) * np.exp(-t3 * 9) + 0.1 * np.sin(6 * np.pi * f * t3) * np.exp(-t3 * 16)) * np.exp(-t3 * 5.5) * np.clip(t3 / 0.004, 0, 1)
            add('pluck', ts, x * 0.09 * (1.15 if s % 4 == 0 else 0.8), np.sin(s * 1.7) * 0.5)
for c in cuts:  # a breath into each cut
    t = np.arange(int(0.7 * SR)) / SR; add('air', c - 0.7, band(rng.standard_normal(len(t)), 500, 3800) * (t / 0.7) ** 3 * 0.075)
    t = np.arange(int(1.4 * SR)) / SR; add('low', c, np.sin(2 * np.pi * (42 * t + 3 * (1 - np.exp(-t * 14)))) * np.exp(-t * 3.4) * 0.16)
if which == 'physical':  # open sea under the first two shots
    t = np.arange(int(9 * SR)) / SR
    for pan in (-0.8, 0.8): add('air', 0, band(rng.standard_normal(len(t)), 120, 1100) * (0.6 + 0.4 * np.sin(2 * np.pi * t / 5 + pan)) * np.clip(t / 0.5, 0, 1) * np.clip((9 - t) / 2.5, 0, 1) * 0.10, pan)
dl = int(0.375 * SR); p = bus['pluck']
p[dl:] += 0.34 * p[:-dl, ::-1].copy()
dry = bus['pad'] + bus['pluck'] + bus['low'] + bus['air']; send = bus['pad'] * 0.5 + bus['pluck'] * 0.8 + bus['air'] * 0.25
L = int(2.4 * SR); tt = np.arange(L) / SR; M = len(dry) + L; wet = np.zeros_like(dry)
for ch in (0, 1): ir = band(rng.standard_normal(L), 200, 5200) * np.exp(-tt * 2.7) * np.clip(tt / 0.012, 0, 1); ir /= np.sqrt((ir ** 2).sum()); wet[:, ch] = np.fft.irfft(np.fft.rfft(send[:, ch], M) * np.fft.rfft(ir, M), M)[:len(dry)]
mix = (dry + wet * 0.55)[:N]; tN = np.arange(N) / SR; mix *= (np.clip(tN / 0.25, 0, 1) * np.clip((60 - tN) / 2.6, 0, 1) ** 1.3)[:, None]
mix *= 10 ** (-17.5 / 20) / np.sqrt((mix ** 2).mean()); mix = np.tanh(mix / 0.9) * 0.9; pk = np.abs(mix).max(); mix *= min(1, 0.84 / pk)
w = wave.open(path, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes()); w.close()
r = [20 * np.log10(np.sqrt((mix[int(a * SR):int((a + 5) * SR)] ** 2).mean()) + 1e-9) for a in range(0, 60, 5)]
F = np.abs(np.fft.rfft(mix.mean(1))) ** 2; f = np.fft.rfftfreq(N, 1 / SR); bands = [(20, 120), (120, 500), (500, 2000), (2000, 6000), (6000, 16000)]
print(which, 'peak %.2f' % np.abs(mix).max(), 'dB per 5 s', np.round(r, 1), 'share by band', [round(float(F[(f >= a) & (f < b)].sum() / F.sum()), 3) for a, b in bands])
