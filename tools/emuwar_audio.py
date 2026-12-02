# Sound for "The Great Emu War": an original comic military march (fife, tuba oom-pah, field snare) arranged to the
# picture, synthesized SFX on the story's events (whip pans, machine-gun bursts, hammer, truck, emu booms, letters,
# stamps), ducked under the narration. Uses the vendor's DSP + instrument library (numpy/scipy, no samples).
# usage: .venv\Scripts\python tools/emuwar_audio.py   -> public/shorts/emuwar/mix.wav
import json
import os
import sys

import numpy as np
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "vendor", "claude-animated-shorts", "templates", "audio"))
from dsp import SR, ns, tt, rng, lp, hp, bp, st, place, pan, fades, phase, modal, colored, dbg, read_wav, write_wav, integrated, norm_to, true_peak  # noqa: E402
import instruments as I  # noqa: E402
import sfx_gen as G  # noqa: E402

FPS, TOTAL = 30, 1778
DUR = TOTAL / FPS
N = ns(DUR)
OUT = os.path.join(ROOT, "public", "shorts", "emuwar")
fr = lambda f: f / FPS

# ---- picture events (mirrors src/videos/emuwar/story.ts) ----
SHOT = {1: 0, 2: 92, 3: 150, 4: 345, 5: 410, 6: 578, 7: 697, 8: 790, 9: 888, 10: 1035, 11: 1209, 12: 1404, 13: 1460, 14: 1675, 15: 1735}
WHIPS = [345, 888, 1035, 1735]
TRAVELS = [(74, 96), (398, 418), (568, 588), (689, 707), (780, 798), (1199, 1219)]  # camera flights (story.ts)
FIRE0, FIRE1 = 22.0, 23.15
HAMMER_T = [27.08, 28.9]
STAMP_T = [56.5, 56.82, 57.16]
LETTER_T = [50.58, 52.52, 54.2]
CHASE_T0, CHASE_FIRE = 29.6, 32.7
SCATTER_T0 = 24.1
s = lambda i: fr(SHOT[i])


# ================================================================ music
F = I.m2f
BEAT = 0.5  # 120 bpm, 2 s bars
THEME = [(0, 72, 1), (1, 69, 1), (2, 65, 1), (3, 69, 1), (4, 72, 1.5), (5.5, 74, 0.5), (6, 72, 2),
         (8, 70, 1), (9, 67, 1), (10, 64, 1), (11, 67, 1), (12, 70, 1.5), (13.5, 72, 0.5), (14, 70, 2),
         (16, 69, 1), (17, 72, 1), (18, 77, 1), (19, 76, 1), (20, 74, 1), (21, 72, 1), (22, 70, 1), (23, 67, 1),
         (24, 65, 1), (25, 67, 0.5), (25.5, 69, 0.5), (26, 70, 1), (27, 67, 1), (28, 65, 3)]
CHORDS = ["F", "F", "C7", "C7", "F", "C7", "C7", "F"]  # one per bar
ROOT_ = {"F": (41, 48), "C7": (36, 43), "Bb": (46, 41), "Dm": (38, 45)}  # tuba root, fifth (midi)
TRIAD = {"F": (65, 69, 72), "C7": (64, 67, 70), "Bb": (65, 70, 74), "Dm": (65, 69, 74)}


class Band:
    def __init__(self):
        self.tr = {k: np.zeros((2, N)) for k in ("fife", "tuba", "pah", "snare", "perc", "pad")}
        self.r = rng(1932)

    def add(self, k, x, t, p=0.0, g=1.0):
        if t >= DUR:
            return
        place(self.tr[k], pan(x, p) if np.ndim(x) == 1 else x, t, g)

    def march(self, t0, t1, vel=0.7, melody=True, snare=True, tuba=True, transpose=0, start_bar=0, busy=False):
        """the theme from t0 (bar-aligned to t0), cut at t1"""
        bar = start_bar
        t = t0
        r = self.r
        while t < t1 - 0.05:
            b8 = bar % 8
            ch = CHORDS[b8]
            for beat in range(4):
                tb = t + beat * BEAT
                if tb >= t1:
                    break
                if tuba and beat in (0, 2):
                    root, fifth = ROOT_[ch]
                    self.add("tuba", I.brass(F((root if beat == 0 else fifth) + transpose), 0.32, vel * 0.9, r, "tuba"), tb, -0.1)
                if tuba and beat in (1, 3):
                    for j, m in enumerate(TRIAD[ch]):
                        self.add("pah", I.brass(F(m - 12 + transpose), 0.14, vel * 0.45, r, "stab"), tb, 0.25 * (j - 1))
                if snare:
                    self.add("snare", I.snare(vel * (0.75 if beat in (1, 3) else 0.45), r), tb, 0.15)
                    if busy or beat == 3:
                        self.add("snare", I.snare(vel * 0.35, r), tb + BEAT / 2, 0.15)
            if melody:
                for (o, m, d) in THEME:
                    if b8 * 4 <= o < b8 * 4 + 4:
                        tn = t + (o - b8 * 4) * BEAT
                        if tn < t1:
                            self.add("fife", I.fife(F(m + transpose), min(d * BEAT * 0.92, t1 - tn), vel, r), tn, 0.05)
            t += 4 * BEAT
            bar += 1

    def roll(self, t0, t1, v0, v1):
        for (tm, v) in I.snare_roll(t0, t1, v0, v1, self.r):
            self.add("snare", I.snare(v, self.r, buzz=True), tm, 0.15)

    def stab(self, t, chord="F", vel=0.8, dur=0.25):
        for j, m in enumerate(TRIAD[chord]):
            self.add("pah", I.brass(F(m), dur, vel, self.r, "stab"), t, 0.3 * (j - 1))
        self.add("tuba", I.brass(F(ROOT_[chord][0]), dur, vel, self.r, "tuba"), t)

    def pad(self, t, chord, dur, vel=0.4):
        self.add("pad", I.pad([F(m - 12) for m in TRIAD[chord]], dur, vel, self.r), t)


def score():
    b = Band()
    r = b.r
    # 1: heroic opening: roll -> stab on "1932" -> march, cut dead before "And lost."
    b.roll(0.0, 0.6, 0.2, 0.8)
    b.stab(0.62, "F", 0.9)
    b.add("perc", I.cymbal(0.7, r), 0.62)
    b.march(0.62, 3.95, 0.75)
    # 2: "lost": sad two-note trombone (wah-waaah)
    b.add("tuba", I.brass(F(58), 0.32, 0.7, r, "horn", scoop=-40), 4.2)
    b.add("tuba", I.brass(F(57), 0.55, 0.7, r, "horn", scoop=-40, fall=-3.0), 4.55)
    # 3: the flock reveal on the flash: timpani + cymbal, then the march (sneaky: no snare for 2 bars)
    b.add("perc", I.timpani(F(41), 0.9, r), s(3))
    b.add("perc", I.cymbal(0.8, r), s(3))
    b.march(s(3) + 0.3, s(3) + 4.3, 0.55, snare=False)
    b.march(s(3) + 4.3, s(6) - 2.9, 0.65, start_bar=2)
    # 6: tension before firing: timpani pulse + snare roll crescendo; silence under the guns
    for k in range(int((FIRE0 - (s(6) - 0.2)) / 0.5)):
        b.add("perc", I.timpani(F(36), 0.35 + 0.08 * k, r, 1.0), s(6) - 0.2 + k * 0.5)
    b.roll(s(6) + 1.0, FIRE0 - 0.02, 0.15, 0.9)
    # 7: the scatter: double-time march, transposed up (they run)
    b.march(s(7) + 0.1, s(8) - 0.1, 0.6, transpose=5, busy=True)
    # 8-9: bolting and chasing: march with busy snare
    b.march(s(8), s(10) - 0.15, 0.7, busy=True, start_bar=4)
    # 10: deflated: slow tuba walk-down + soft pad
    b.pad(s(10), "Dm", 3.0, 0.35)
    for k, m in enumerate([45, 43, 41, 40, 38]):
        b.add("tuba", I.brass(F(m - 12), 0.9, 0.55, r, "soft"), s(10) + 0.2 + k * 1.0)
    b.pad(s(10) + 3.2, "C7", 2.6, 0.3)
    # 11: the quote: pad under, brass swell into "face any army"
    b.pad(s(11), "F", 3.2, 0.3)
    b.pad(s(11) + 3.2, "Bb", 3.0, 0.32)
    b.roll(fr(1310), fr(1344), 0.1, 0.6)
    b.stab(fr(1344), "F", 0.85, 0.5)
    b.add("perc", I.cymbal(0.6, r), fr(1344))
    # 12: golden: slow fife "retreat" phrase
    for (o, m, d) in [(0, 72, 0.6), (0.6, 69, 0.6), (1.2, 65, 1.3)]:
        b.add("fife", I.fife(F(m), d, 0.55, r), s(12) + 0.1 + o)
    b.pad(s(12), "F", 1.9, 0.3)
    # 13-14: the letters: quiet march back, stabs on the stamps, button at the end
    b.march(s(13) + 0.1, STAMP_T[0] - 0.05, 0.45, snare=True)
    for t in STAMP_T:
        b.stab(t, "C7" if t < STAMP_T[-1] else "F", 0.85, 0.18)
    b.add("perc", I.cymbal(0.5, r), STAMP_T[-1])
    # 15: the emu wins: one low "bwomp"
    b.add("tuba", I.brass(F(29), 0.8, 0.8, r, "tuba", scoop=-60), s(15) + 0.25)
    gains = {"fife": 0.0, "tuba": -1.0, "pah": -6.0, "snare": -5.0, "perc": -3.0, "pad": -4.0}
    out = np.zeros((2, N))
    for k, x in b.tr.items():
        out += x * dbg(gains[k])
    return out


# ================================================================ sfx
def mx(*xs):
    """sum mono signals of different lengths"""
    n = max(len(x) for x in xs)
    y = np.zeros(n)
    for x in xs:
        y[:len(x)] += x
    return y


def gunshot(r, big=1.0):
    t = tt(0.3)
    nz = r.standard_normal(len(t))
    crack = bp(nz, 900, 7000, 2) * np.exp(-t / 0.010) * 1.3
    body = lp(nz, 380, 2) * np.exp(-t / 0.05) * 2.2
    thump = np.sin(phase(75 * (1 + 0.6 * np.exp(-t / 0.01)))) * np.exp(-t / 0.06) * 1.4
    mech = G.clink(r, r.uniform(2200, 2800), 0.06) * 0.25
    y = mx(crack, body, thump)
    G._place_mono(y, mech, 0.03)
    return fades(y * big, 0.0, 0.05)


def burst(buf, t0, t1, rate, r, gain=1.0, p=0.0):
    t = t0
    while t < t1:
        place(buf, pan(gunshot(r, r.uniform(0.85, 1.05)), p), t, gain)
        t += 1 / rate * r.uniform(0.92, 1.08)


def engine(dur, r, f0=34.0, rev=None):
    n = ns(dur)
    t = np.arange(n) / SR
    f = f0 * (1 + 0.06 * np.sin(2 * np.pi * 0.7 * t)) * (1 if rev is None else rev(t))
    ph = phase(f)
    y = sum(np.sin(k * ph + k) / k ** 0.9 for k in range(1, 14))
    y = lp(y * (1 + 0.5 * np.sin(ph / 2)), 700, 2)
    rat = G.rattle(dur, r, 18, None, heavy=True) * 0.25
    return fades(mx(y * 0.5, rat), 0.15, 0.4)


def emu_boom(r, n_pulses=3):
    """emus 'drum': low hollow throat booms"""
    y = np.zeros(ns(0.3 * n_pulses + 0.6))
    for k in range(n_pulses):
        t = tt(0.45)
        f = r.uniform(62, 74)
        b = np.sin(phase(f * (1 - 0.12 * t / 0.45))) * np.sin(np.pi * np.clip(t / 0.45, 0, 1)) ** 1.5
        b += 0.3 * np.sin(phase(2 * f)) * np.exp(-t / 0.12)
        G._place_mono(y, lp(b, 400) * r.uniform(0.7, 1.0), k * 0.3)
    return y


def feet(dur, r, density, heavy=0.6):
    """a running flock: random soft thumps + dirt scuffs"""
    y = np.zeros(ns(dur))
    for tm in np.sort(r.uniform(0, dur, int(density * dur))):
        t = tt(0.12)
        th = np.sin(phase(r.uniform(70, 110))) * np.exp(-t / 0.025) * heavy
        sc = bp(r.standard_normal(len(t)), 500, 3500, 1) * np.exp(-t / 0.03) * 0.3
        G._place_mono(y, (th + sc) * r.uniform(0.4, 1.0), tm)
    return fades(y, 0.2, 0.3)


def ricochet(r):
    t = tt(0.8)
    f = 3200 * np.exp(-t / 0.35) + 900
    y = mx(np.sin(phase(f)) * np.exp(-t / 0.25) * 0.6, modal(0.8, [(2900, 0.4, 0.15), (4300, 0.25, 0.1)], r))
    hit = bp(r.standard_normal(len(t)), 1500, 8000, 1) * np.exp(-t / 0.004)
    return fades(mx(y, hit), 0.0, 0.1)


def stamp(r):
    t = tt(0.5)
    thud = np.sin(phase(95 * (1 + 0.4 * np.exp(-t / 0.008)))) * np.exp(-t / 0.05) * 1.6
    wood = modal(0.5, [(190, 0.8, 0.06), (420, 0.6, 0.04), (880, 0.3, 0.02)], r)
    slap = bp(r.standard_normal(len(t)), 600, 5000, 1) * np.exp(-t / 0.006)
    return fades(mx(thud, wood, slap), 0.0, 0.08)


def telegraph(dur, r):
    y = np.zeros(ns(dur))
    t = 0.0
    while t < dur - 0.2:
        on = r.choice([0.07, 0.07, 0.21])
        for edge in (0, on):
            c = hp(r.standard_normal(ns(0.03)), 1500) * np.exp(-np.arange(ns(0.03)) / SR / 0.003)
            c = mx(c, modal(0.03, [(r.uniform(2600, 3000), 0.5, 0.008)], r))
            G._place_mono(y, c * (1.0 if edge == 0 else 0.6), t + edge)
        t += on + r.choice([0.07, 0.07, 0.21])
    return y


def sfx():
    r = rng(1932)
    out = {}

    def ev(name, x, t, lufs, p=0.0):
        x = norm_to(st(pan(x, p) if np.ndim(x) == 1 else x), lufs)
        out.setdefault(name, np.zeros((2, N)))
        place(out[name], x, t)

    # transitions: soft, low, airy - a breath of wind under the move, not a hiss on top of the voice
    for w in WHIPS:
        ev("whoosh", lp(G.whoosh(0.5, r, peak=0.2, f_lo=250, f_hi=1300, tail=0.16, air=0.03), 2500), fr(w) - 0.22, -29, r.uniform(-0.3, 0.3))
    for (f0, f1) in TRAVELS:
        d = fr(f1 - f0) + 0.3
        ev("whoosh", lp(G.whoosh(d, r, peak=d * 0.5, f_lo=200, f_hi=1000, width=1.0, tail=d * 0.3, air=0.02), 2000), fr(f0) - 0.1, -30, r.uniform(-0.3, 0.3))
    ev("hit", mx(G.wood_crack(r) * 0.3, I.timpani(F(36), 0.8, r, 1.5)), s(3), -17)
    ev("tele", telegraph(s(5) - s(4) - 0.4, r), s(4) + 0.2, -24)
    # inventory: a thunk on each item as it is named
    for f, kind in [(433, "boot"), (467, "boot"), (501, "metal"), (534, "crate")]:
        x = G.boot(r, 1.2) if kind == "boot" else mx(G.clink(r, 1400, 0.4), G.rattle(0.3, r, 30, None, True)) if kind == "metal" else stamp(r)
        ev("item", x, fr(f), -22)
    # day one: the guns
    gb = np.zeros((2, N))
    burst(gb, FIRE0, FIRE1, 9.2, r, 1.0, 0.1)
    out["guns"] = norm_to(gb, -14)
    # scatter: the flock bolts (feet + booms)
    ev("feet", feet(s(8) - SCATTER_T0 + 0.3, r, 70), SCATTER_T0, -25)
    ev("boom", emu_boom(r, 3), SCATTER_T0 - 0.6, -22)
    # hammer
    for t in HAMMER_T:
        ev("hammer", G.hammer_hit(r, 1.2), t, -17)
    # truck: idles in 8, chases in 9 (revving), drives away in 12
    ev("engine", engine(s(9) - fr(842) + 0.4, r, 26), fr(842), -27)
    ev("engine", engine(s(10) - s(9) + 0.3, r, 36, lambda t: 1 + 0.15 * np.sin(t * 2.1)), s(9) - 0.1, -22)
    ev("feet", feet(s(10) - s(9), r, 30, 0.8), s(9), -26)
    cb = np.zeros((2, N))
    burst(cb, CHASE_FIRE, s(10) - 0.2, 7.0, r, 1.0, -0.2)
    out["guns2"] = norm_to(cb, -17)
    ev("bump", stamp(r), 33.62, -20)
    ev("engine", engine(s(13) - s(12) + 0.2, r, 30, lambda t: 1 - 0.1 * t) * np.exp(-tt(s(13) - s(12) + 0.2) / 1.2), s(12), -25)
    # board flip to "10 bullets per emu"
    ev("item", mx(G.whoosh(0.3, r, peak=0.08, f_lo=1200, f_hi=5000, tail=0.08), G.clink(r, 1800, 0.2) * 0.3), fr(1141) - 0.05, -22)
    # "bulletproof": a ricochet off the emu
    ev("ric", ricochet(r), fr(1274), -19, 0.3)
    ev("boom", emu_boom(r, 2), fr(1290), -24)
    # letters slide in; stamps slam
    for t in LETTER_T:
        ev("paper", G.whoosh(0.35, r, peak=0.12, f_lo=2000, f_hi=7000, tail=0.1, air=0.4), t - 0.12, -25, -0.3)
    for t in STAMP_T:
        ev("stamp", stamp(r), t, -15)
    # ambience: breeze everywhere, birds in daylight shots, crickets at golden hour
    amb = np.zeros((2, N))
    place(amb, G.breeze(DUR, r, 1.0), 0, 1.0)
    out["breeze"] = norm_to(amb, -38, "integrated")
    ev("birds", G.bird_chirps(s(4), r, 0.4), 0, -34)
    ev("birds", G.bird_chirps(s(12) - s(5), r, 0.3), s(5), -36)
    ev("crickets", G.crickets(s(13) - s(12), r), s(12), -33)
    ev("boom", emu_boom(r, 2), s(15) + 0.9, -23)
    return out


# ================================================================ mix
def speech_env(words, n):
    on = np.zeros(n)
    for w in words:
        a, b = ns(w["start"] - 0.06), ns(w["end"] + 0.12)
        on[max(0, a):min(n, b)] = 1
    on = ndimage.maximum_filter1d(on, ns(0.25))
    k = ns(0.08)
    return np.convolve(on, np.ones(k) / k, "same")


def limiter(x, ceil_db=-1.2):
    c = dbg(ceil_db)
    pk = np.abs(x).max(0)
    g = np.minimum(1, c / np.maximum(pk, 1e-9))
    w = ns(0.004)
    g = -ndimage.maximum_filter1d(-g, w * 2 + 1)  # hold the min gain around each peak (look-ahead)
    g = ndimage.uniform_filter1d(g, w)
    return x * g[None, :]


def main():
    v, sr = read_wav(os.path.join(OUT, "voice.wav"))
    assert sr in (24000, 48000), sr
    if sr != SR:
        from scipy import signal
        v = signal.resample_poly(v, SR, sr, axis=-1)
    v = st(v)
    voice = np.zeros((2, N))
    voice[:, :min(N, v.shape[1])] = v[:, :N]
    voice = norm_to(voice, -16.0, "integrated")
    words = json.load(open(os.path.join(OUT, "words.json"), encoding="utf8"))
    words = words["words"] if isinstance(words, dict) else words
    env = speech_env(words, N)

    print("music...", flush=True)
    cache = os.path.join(ROOT, ".tmp", "emuwar_music.npy")
    if os.path.exists(cache) and "--music" not in sys.argv:
        raw = np.load(cache)
    else:
        raw = score()
        os.makedirs(os.path.dirname(cache), exist_ok=True)
        np.save(cache, raw)
    music = norm_to(raw, -16.0 - 6.0, "integrated")
    music *= dbg(-5.0 * env)[None, :]  # duck under speech
    print("sfx...", flush=True)
    fx = sfx()
    sfx_sum = sum(fx.values())
    sfx_sum *= dbg(-3.0 * env)[None, :]
    mix = voice + music + sfx_sum
    mix = norm_to(mix, -15.0, "integrated")
    mix = limiter(mix)
    write_wav(os.path.join(OUT, "mix.wav"), mix)
    for name, x in (("music", music), ("sfx", sfx_sum)):
        write_wav(os.path.join(OUT, f"stem_{name}.wav"), x)
    print(f"mix: {integrated(mix):.1f} LUFS, true peak {true_peak(mix):.1f} dBTP, {N / SR:.2f} s")


if __name__ == "__main__":
    main()
