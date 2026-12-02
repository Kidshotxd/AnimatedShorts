# Sound for the painted-style proof (src/videos/painted/PaintedTest.tsx, 480 frames): an original quiet score (plucked
# zither-like strings on a pentatonic line over a warm drone), market ambience (breeze, far murmur), and soft SFX on
# the picture's events. Vendor DSP + instrument library, no samples.
# usage: .venv\Scripts\python tools/painted_audio.py  -> public/painted/mix.wav
import os
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "vendor", "claude-animated-shorts", "templates", "audio"))
from dsp import SR, ns, tt, rng, lp, hp, bp, st, place, pan, fades, modal, colored, write_wav, norm_to, true_peak  # noqa: E402
import instruments as I  # noqa: E402
import sfx_gen as G  # noqa: E402

FPS, TOTAL = 30, 480
DUR = TOTAL / FPS + 0.5
N = ns(DUR)
OUT = os.path.join(ROOT, "public", "painted")
fr = lambda f: f / FPS
SHOTS = [0, 135, 240, 315, 400]
r = rng(11)


def buf():
    return np.zeros((2, N))


# ---------------------------------------------------------------- score: D minor pentatonic (D F G A C)
music = buf()
F = I.m2f
drone = I.pad([F(38), F(45), F(50)], DUR - 1.2, vel=0.5, r=r, att=2.0, rel=1.2, warm=600)
place(music, drone, 0.0, 0.5)
# a sparse plucked line; it holds back in S2 (the laugh), returns on the close-up, resolves on the walk
LINE = [(0.4, 74, 0.9), (1.2, 72, 0.6), (1.9, 69, 0.7), (3.0, 67, 0.6), (3.6, 69, 0.8), (6.0, 74, 0.7), (6.6, 77, 0.6), (7.3, 74, 0.5),
        (8.2, 69, 0.7), (8.9, 67, 0.6), (10.6, 72, 0.6), (11.2, 69, 0.7), (12.1, 67, 0.6), (13.4, 62, 0.8), (14.1, 65, 0.6), (14.7, 67, 0.6), (15.3, 62, 0.9)]
for t0, m, v in LINE:
    p = pluck = I.pluck(F(m), vel=v, r=r, dur=2.2, bright=0.55, pos=0.13)
    place(music, pan(p, r.uniform(-0.3, 0.3)), t0)
    place(music, pan(I.pluck(F(m + 12), vel=v * 0.25, r=r, dur=1.2, bright=0.4), 0.2), t0 + 0.012)  # octave shimmer
for t0, m in [(0.0, 50), (6.0, 46), (10.6, 50), (13.4, 50)]:  # low string anchors
    place(music, I.pluck(F(m), vel=0.6, r=r, dur=3.0, bright=0.3, pos=0.2), t0)
# simple reverb tail (feedback delays) to give the plucks space
wet = np.zeros_like(music)
for d, g in [(0.083, 0.35), (0.131, 0.3), (0.197, 0.25), (0.293, 0.2), (0.41, 0.14)]:
    k = ns(d)
    wet[:, k:] += lp(music[:, :-k], 3000) * g
music = music + wet * 0.6

# ---------------------------------------------------------------- ambience
amb = buf()
place(amb, G.breeze(DUR, r, level=1.0, gust=0.15, bright=700), 0.0)
murmur = np.zeros(N)
for i in range(6):
    try:
        v = G.babble(DUR, r, base=r.uniform(100, 220), scale=1.0)
        murmur[: len(v)] += lp(v, 1800)[:N] * 0.3
    except TypeError:
        pass
place(amb, pan(murmur, 0.0), 0.0)
# the street falls quieter while everyone watches, then lifts again as he walks on
env = np.interp(np.arange(N) / SR, [0, 1.5, 4.5, 13.0, 15.0, DUR], [1.0, 0.7, 0.35, 0.35, 0.7, 0.8])
amb *= env[None, :]

# ---------------------------------------------------------------- SFX
sfx = buf()
for a in (SHOTS[1], SHOTS[4]):  # soft air on the focus dissolves
    place(sfx, lp(G.whoosh(0.7, r, peak=0.3, f_lo=200, f_hi=900, tail=0.2, air=0.03), 2000), fr(a) - 0.35, 0.25)
place(sfx, I.timpani(F(38), vel=0.5, r=r, dur=2.0), fr(158), 0.5)  # the point
# laugh: a few low voiced "ha" bursts (filtered noise + low buzz)
for i in range(5):
    t0 = fr(172) + i * 0.24 + r.uniform(-0.02, 0.02)
    tt0 = tt(0.17)
    burst = (lp(r.standard_normal(len(tt0)), 1400) * 0.5 + np.sin(2 * np.pi * (130 - i * 4) * tt0) * 0.6) * np.exp(-tt0 / 0.06) * (1 - np.exp(-tt0 / 0.01))
    place(sfx, pan(bp(burst, 150, 1800), -0.1), t0, 0.5 * (1 - i * 0.12))
# grip: cloth rustle on the approach, a soft leather creak on the wrap, a tiny metal tick of the guard on the squeeze
rust = bp(r.standard_normal(ns(0.5)), 900, 5000) * np.hanning(ns(0.5))
place(sfx, pan(rust, 0.3), fr(SHOTS[2] + 4), 0.12)
place(sfx, G.creak(0.35, r, rate0=60, rate1=95, scale=0.6), fr(SHOTS[2] + 18), 0.25)
place(sfx, G.clink(r, f0=3100, dur=0.25, bright=0.6), fr(SHOTS[2] + 41), 0.25)
# footsteps on the dirt (side walk 0.75 Hz -> a step every 0.667 s)
t = fr(SHOTS[4]) + 0.1
while t < DUR - 0.6:
    place(sfx, pan(G.stroll_step(r, scuff=0.6), r.uniform(-0.1, 0.1)), t, 0.35)
    t += 1 / 1.5

# ---------------------------------------------------------------- mix
mix = norm_to(music, -20.0, "integrated") + norm_to(amb, -33.0, "integrated") + norm_to(sfx, -24.0, "integrated")
mix = hp(mix, 30)
fade = np.ones(N); fade[-ns(0.6):] = np.linspace(1, 0, ns(0.6)); fade[: ns(0.15)] = np.linspace(0, 1, ns(0.15))
mix = norm_to(mix * fade[None, :], -16.0, "integrated")
pk = true_peak(mix)
if pk > -1.0:
    mix *= 10 ** ((-1.0 - pk) / 20)
os.makedirs(OUT, exist_ok=True)
write_wav(os.path.join(OUT, "mix.wav"), mix)
print("wrote", os.path.join(OUT, "mix.wav"), f"{N / SR:.1f}s peak {true_peak(mix):.1f} dBTP")
