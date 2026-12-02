# Sound for "Scammed Soccer Team": a cheeky samba-flavoured score (surdo, shaker, agogo bells, plucked bass, brass stabs,
# wah-wahs on every failure) and synthesized SFX on the story's events (the stray ball, whistles, the stamp, the fall,
# toy-phone bleeps, offer pops, crowd beds and cheers, the scoreboard thud, the run, the fence, the brawl, the red-card
# whistle, the door slam, paper, cash) ducked well under the narration. Vendor DSP + instruments.
# usage: .venv\Scripts\python tools/scammedsoccer_audio.py [--music]   -> public/shorts/scammed-soccer-team/mix.wav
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

FPS, TOTAL = 30, 1815
DUR = TOTAL / FPS
N = ns(DUR)
OUT = os.path.join(ROOT, "public", "shorts", "scammed-soccer-team")
fr = lambda f: f / FPS

# ---- picture events (mirrors src/videos/scammedsoccer/story.ts) ----
SHOT = {1: 0, 2: 203, 3: 368, 4: 479, 5: 673, 6: 844, 7: 1324}
WHIPS = [203, 368, 479, 673, 844, 1324]
T_BALL = (0.6, 1.2)
T_ZERO, T_STAMP, T_CONTRACT = 6.02, 14.08, 14.6
T_RUNNER = (17.4, 19.3)
T_WAVE, T_HAM, T_FALL = 18.9, 20.48, 21.42
T_PHONE, T_OFFERS = 23.6, [25.6, 26.22, 26.84]
T_CASH, T_CHANT = 28.6, (28.9, 30.6)
T_WALL, T_FURIOUS, T_POINT, T_WARM = 31.94, 33.72, 34.8, 35.62
RUN = (37.15, 37.95)
JUMP1 = 38.55
FIGHT = (38.95, 41.05)
T_RED = 41.3
OUTWALK = (41.75, 44.2)
T_DOOR, OWNER_WALK = 45.42, (45.55, 46.75)
T_LIE, T_THIEF, T_MOVED, T_EXTEND, T_DOUBLE = 51.25, 53.3, 54.75, 56.45, 58.15
s = lambda i: fr(SHOT[i])
F = I.m2f


# ================================================================ music
class Band:
    def __init__(self):
        self.tr = {k: np.zeros((2, N)) for k in ("bass", "stab", "brush", "perc", "pad", "lead")}
        self.r = rng(1989)

    def add(self, k, x, t, p=0.0, g=1.0):
        if t >= DUR or t < 0:
            return
        place(self.tr[k], pan(x, p) if np.ndim(x) == 1 else x, t, g)

    def samba(self, t0, t1, vel=0.7, root=45, bpm=104, bells=True, lazy=False):
        """light samba groove: shaker 16ths, surdo on beat 2, agogo bells, a bouncing plucked bass"""
        b16 = 60 / bpm / 4
        bass = [0, None, None, 7, None, None, 0, None, 12, None, None, 7, None, 5, 7, None]
        agogo = {0: 1, 3: 0, 6: 0, 8: 1, 10: 0, 13: 0}
        k, t = 0, t0
        while t < t1 - 0.02:
            bar = k // 16
            rt = root + [0, 5, 7, 0][bar % 4]
            j = k % 16
            if not lazy or j % 2 == 0:
                self.add("brush", I.brush(vel * (0.35 if j % 4 else 0.55), self.r, 0.12), t, 0.3)
            if j == 8:
                self.add("perc", I.timpani(F(33), vel * 0.9, self.r, 0.6), t, -0.1)
            if j == 0:
                self.add("perc", I.timpani(F(33), vel * 0.4, self.r, 0.4), t, -0.1)
            m = bass[j]
            if m is not None:
                self.add("bass", I.pluck(F(rt - 12 + m), vel * 0.9, self.r, 0.3, 0.35), t, -0.15)
            if bells and j in agogo:
                self.add("lead", G.clink(self.r, 1900 if agogo[j] else 1500, 0.12, 0.6) * vel * 0.5, t, 0.25)
            t += b16
            k += 1

    def stab(self, t, notes=(57, 61, 64), vel=0.8, dur=0.25, kind="stab"):
        for j, m in enumerate(notes):
            self.add("stab", I.brass(F(m), dur, vel, self.r, kind), t, 0.3 * (j - 1))

    def pad(self, t, notes, dur, vel=0.4):
        self.add("pad", I.pad([F(m) for m in notes], dur, vel, self.r), t)

    def wahwah(self, t, top=58):
        self.add("bass", I.brass(F(top), 0.3, 0.7, self.r, "horn", scoop=-40), t)
        self.add("bass", I.brass(F(top - 1), 0.32, 0.7, self.r, "horn", scoop=-40), t + 0.33)
        self.add("bass", I.brass(F(top - 2), 0.75, 0.7, self.r, "horn", scoop=-40, fall=-3.0), t + 0.68)


def score():
    b = Band()
    r = b.r
    # 1: the hook: samba from frame 0; "single goal": the scoreboard zero gets a wah-wah
    b.samba(0.0, 5.9, 0.7)
    b.stab(1.0, (57, 61, 64), 0.6, 0.2, "horn")
    b.wahwah(T_ZERO + 0.05, 60)
    # 2: the party: faster, brighter, vibes on top
    b.samba(s(2), s(3) - 0.05, 0.8, root=50, bpm=118)
    for k, m in enumerate([74, 78, 81, 86, 81, 78, 74, 81]):
        b.add("lead", I.vibes(F(m), 0.45, r, 0.8), s(2) + 0.6 + k * 0.6, 0.2)
    # 3: the office: the groove without bells, a big stab on the stamp, a bright button on the contract
    b.samba(s(3), T_STAMP - 0.05, 0.5, root=45, bpm=104, bells=False)
    b.stab(T_STAMP, (57, 61, 64, 69), 0.95, 0.4)
    b.add("perc", I.cymbal(0.6, r), T_STAMP)
    for k, m in enumerate([81, 85, 88]):
        b.add("lead", I.glock(F(m), 0.6, r), T_CONTRACT + k * 0.09, 0.2)
    # 4: the bench: a lazy groove; the fall gets a wah-wah
    b.samba(s(4), T_FALL - 0.1, 0.55, root=43, bpm=96, lazy=True)
    b.wahwah(T_FALL + 0.15, 55)
    # 5: the phone: the groove back, a stab on each offer
    b.samba(s(5), s(6) - 0.05, 0.65, root=45, bpm=108)
    for k, t in enumerate(T_OFFERS):
        b.stab(t, (60 + 2 * k, 64 + 2 * k, 67 + 2 * k), 0.6, 0.18, "horn")
    # 6: chant groove -> the wall (stab down + cymbal) -> tension pad under the owner -> the run (snare roll) ->
    #    the brawl -> the red card stab -> a wah-wah as he's marched off
    b.samba(s(6), T_WALL - 0.05, 0.75, root=45, bpm=112)
    b.stab(T_WALL, (44, 47, 50), 1.0, 0.6)
    b.add("perc", I.cymbal(0.8, r), T_WALL)
    b.pad(32.3, (44, 47, 51), 4.0, 0.35)
    b.stab(T_FURIOUS, (43, 46, 49), 0.8, 0.3)
    b.add("perc", I.timpani(F(31), 0.9, r), T_WARM)
    b.stab(T_WARM, (42, 45, 48), 0.9, 0.5)
    for (tm, v) in I.snare_roll(36.4, 38.5, 0.15, 0.9, r):
        b.add("brush", I.snare(v * 0.7, r, buzz=True), tm, 0.15)
    b.add("perc", I.cymbal(0.8, r), JUMP1)
    b.samba(JUMP1, FIGHT[1], 0.8, root=46, bpm=132, bells=False)
    b.stab(T_RED, (49, 52, 55, 58), 1.0, 0.5)
    b.add("perc", I.cymbal(0.7, r), T_RED)
    b.wahwah(42.3, 57)
    # 7: tension pad + low tuba steps under the owner, a stab on "thief", a warm pad for "loyalty", a rising run on the
    #    contract, a big major finish on "doubled", and a cheeky button
    b.pad(s(7) + 0.1, (40, 43, 47), 3.0, 0.3)
    for k in range(4):
        b.add("bass", I.brass(F(33 - k), 0.3, 0.6, r, "tuba"), OWNER_WALK[0] + k * 0.32)
    b.stab(T_DOOR, (41, 44, 47), 0.9, 0.4)
    b.pad(47.3, (40, 43, 46), 4.0, 0.3)
    for k in range(6):
        b.add("lead", I.pluck(F(57 + [0, 3, 5, 3, 0, -2][k]), 0.5, r, 0.4), T_LIE - 0.2 + k * 0.33, 0.2)
    b.stab(T_THIEF, (46, 49, 53), 0.9, 0.35)
    b.pad(T_MOVED - 0.1, (57, 61, 64, 69), 2.4, 0.35)
    for k, m in enumerate([69, 71, 73, 74, 76, 78, 80, 81]):
        b.add("lead", I.glock(F(m), 0.45, r, 0.6), T_EXTEND + k * 0.12, 0.2)
    b.samba(T_DOUBLE, DUR - 0.7, 0.85, root=50, bpm=120)
    b.stab(T_DOUBLE, (62, 66, 69, 74), 1.0, 0.6)
    b.add("perc", I.cymbal(0.9, r), T_DOUBLE)
    b.stab(DUR - 0.6, (50, 57, 62), 0.9, 0.35)
    gains = {"bass": -1.0, "stab": -5.0, "brush": -5.0, "perc": -3.0, "pad": -4.0, "lead": -3.0}
    out = np.zeros((2, N))
    for k, x in b.tr.items():
        out += x * dbg(gains[k])
    return out


# ================================================================ sfx
def mx(*xs):
    n = max(len(x) for x in xs)
    y = np.zeros(n)
    for x in xs:
        y[:len(x)] += x
    return y


def thump(r, f=70, dur=0.35):
    t = tt(dur)
    return fades(np.sin(phase(f * (1 + 0.6 * np.exp(-t / 0.02)))) * np.exp(-t / 0.09) + lp(r.standard_normal(len(t)), 600, 1) * np.exp(-t / 0.03) * 0.4, 0.0, 0.05)


def beep(f, dur=0.12, vel=0.5):
    t = tt(dur)
    return fades(np.sign(np.sin(2 * np.pi * f * t)) * 0.3 * vel + np.sin(2 * np.pi * f * t) * 0.4 * vel, 0.003, 0.02)


def whistle(dur, r, trill=True):
    """a referee's pea whistle: ~2.9 kHz with a fast warble"""
    t = tt(dur)
    f = 2900 * (1 + (0.04 * np.sign(np.sin(2 * np.pi * 28 * t)) if trill else 0))
    y = np.sin(phase(f)) * 0.7 + bp(r.standard_normal(len(t)), 2500, 4000, 1) * 0.15
    return fades(y, 0.01, 0.06)


def rustle(dur, r):
    t = tt(dur)
    y = bp(r.standard_normal(len(t)), 1500, 7000, 1) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 3.3 * t + r.uniform(0, 3))))
    return fades(y, 0.05, 0.1)


def crowd(dur, r):
    """stadium bed: a soft distant roar"""
    t = tt(dur)
    roar = lp(bp(r.standard_normal(len(t)), 150, 2500, 1), 1200, 2) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.23 * t))
    return fades(roar, 0.3, 0.3)


def kick(r):
    return mx(thump(r, 120, 0.15), bp(r.standard_normal(ns(0.04)), 800, 4000, 1) * np.exp(-np.arange(ns(0.04)) / SR / 0.006))


def sfx():
    r = rng(1989)
    out = {}

    def ev(name, x, t, lufs, p=0.0):
        x = norm_to(st(pan(x, p) if np.ndim(x) == 1 else x), lufs)
        out.setdefault(name, np.zeros((2, N)))
        place(out[name], x, max(0.0, t))

    for w in WHIPS:
        ev("whoosh", lp(G.whoosh(0.5, r, peak=0.2, f_lo=250, f_hi=1300, tail=0.16, air=0.03), 2500), fr(w) - 0.22, -28, r.uniform(-0.3, 0.3))
    # stadium beds (shots 1, 4, 6), cheers and groans
    for (a, b, lv) in ((0, s(2), -30), (s(4), s(5), -32), (s(6), s(7), -29)):
        ev("crowd", crowd(b - a, r), a, lv)
    ev("cheer", G.applause(2.0, r, 40), T_CHANT[0], -27)
    for k in range(4):
        ev("chant", G.hurrah(r, 140 + 10 * k, 1.0), T_CHANT[0] + 0.1 + k * 0.42, -29, r.uniform(-0.4, 0.4))
    ev("groan", G.babble(1.6, r, 120, 1.0), T_WALL + 0.1, -29)
    ev("cheer", G.applause(1.6, r, 40), FIGHT[0], -28)
    # 1: the stray ball whizzes past, thumps the fence and rattles it
    ev("whiz", hp(G.whoosh(0.55, r, peak=0.35, f_lo=900, f_hi=4000, tail=0.15, air=0.4), 600), T_BALL[0], -24, 0.3)
    ev("fence", mx(thump(r, 90, 0.2), G.rattle(0.6, r, 40)), T_BALL[1], -26, 0.4)
    ev("ding", G.clink(r, 1200, 0.6, 0.4), T_ZERO, -27)
    # 2: the party: chatter, glasses
    ev("party", G.babble(s(3) - s(2), r, 160, 1.1, rate=5.0), s(2), -31)
    for k in range(4):
        ev("glass", G.clink(r, r.uniform(3500, 4800), 0.25, 1.0), s(2) + 1.2 + k * 1.1, -32, r.uniform(-0.5, 0.5))
    # 3: the stamp, the paper
    ev("stamp", mx(thump(r, 80, 0.3), hp(r.standard_normal(ns(0.03)), 1500) * 0.3), T_STAMP - 0.02, -21)
    ev("paper", G.whoosh(0.3, r, peak=0.1, f_lo=2500, f_hi=8000, tail=0.1, air=0.6), T_CONTRACT - 0.1, -29, 0.2)
    # 4: the runner's dribble, the coach's whistle, the hamstring "oof", the fall
    for k in range(7):
        ev("dribble", kick(r) * 0.6, T_RUNNER[0] + 0.2 + k * 0.26, -32, -0.6 + k * 0.2)
    ev("whistle", whistle(0.5, r), T_WAVE, -29)
    ev("whistle", whistle(0.35, r), T_WAVE + 0.65, -29)
    ev("ow", G.oof(r, "oof"), T_HAM, -25)
    ev("fall", mx(thump(r, 55, 0.4), G.oof(r, "oof") * 0.5), T_FALL + 0.15, -21)
    # 5: toy phone bleeps; the offers pop
    for k in range(6):
        ev("bleep", beep(float(r.choice([880, 1175, 1320])), 0.06, 0.5), T_PHONE - 0.5 + k * 0.08, -31, 0.3)
    for t in T_OFFERS:
        ev("pop", mx(G.clink(r, 1600, 0.1, 0.6), thump(r, 300, 0.08) * 0.5), t, -26, 0.2)
        ev("kaching", G.clink(r, 4200, 0.4, 1.0), t + 0.1, -32, 0.2)
    # 6: cash rustle, the scoreboard thud, the run, the fence rattle, the brawl, the red-card whistle, footsteps out
    ev("cash", rustle(0.6, r), T_CASH, -28, -0.3)
    ev("thud", thump(r, 45, 0.6), T_WALL - 0.02, -21)
    for k in range(7):
        ev("steps", G.stroll_step(r, 0.9), RUN[0] + k * 0.12, -28, 0.3)
    ev("jump", lp(G.whoosh(0.5, r, peak=0.2, f_lo=400, f_hi=2500, tail=0.1, air=0.2), 3000), RUN[1], -28)
    ev("fence", G.rattle(0.7, r, 50), RUN[1] + 0.25, -26)
    ev("land", thump(r, 80, 0.25), JUMP1, -25)
    for tm in np.arange(FIGHT[0] + 0.1, FIGHT[1], 0.23):
        ev("punch", mx(thump(r, r.uniform(90, 160), 0.15), hp(r.standard_normal(ns(0.02)), 2000) * 0.4), tm + r.uniform(-0.04, 0.04), -27, r.uniform(-0.3, 0.3))
    ev("brawl", lp(G.whoosh(1.9, r, peak=0.5, f_lo=200, f_hi=1500, tail=0.3, air=0.2), 2500), FIGHT[0], -30)
    ev("whistle", whistle(0.9, r, trill=False), T_RED - 0.1, -26)
    for k in range(int((OUTWALK[1] - OUTWALK[0]) / 0.45)):
        ev("steps", G.stroll_step(r, 0.4), OUTWALK[0] + k * 0.45, -32, 0.2)
    # 7: the door bangs open, the owner's stomps, a gasp, paper unrolling, cash raining with a cash-register ring
    ev("door", mx(G.hammer_hit(r, 1.2), thump(r, 70, 0.4)), T_DOOR - 0.03, -19)
    for k in range(4):
        ev("stomp", G.boot(r, 1.0), OWNER_WALK[0] + 0.1 + k * 0.32, -28, -0.3)
    ev("gasp", G.whoa(r, 110), T_THIEF + 0.05, -29)
    ev("unroll", G.whoosh(1.0, r, peak=0.6, f_lo=1500, f_hi=7000, tail=0.2, air=0.7), T_EXTEND, -28)
    ev("kaching", mx(G.clink(r, 3800, 0.6, 1.0), G.clink(r, 5000, 0.5, 1.0)), T_DOUBLE, -24)
    ev("cashrain", rustle(1.6, r), T_DOUBLE + 0.1, -29)
    ev("cheer", G.hurrah(r, 150, 1.0), T_DOUBLE + 0.3, -29)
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
    g = -ndimage.maximum_filter1d(-g, w * 2 + 1)
    g = ndimage.uniform_filter1d(g, w)
    return x * g[None, :]


def main():
    v, sr = read_wav(os.path.join(OUT, "voice.wav"))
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
    cache = os.path.join(ROOT, ".tmp", "scammedsoccer_music.npy")
    if os.path.exists(cache) and "--music" not in sys.argv:
        raw = np.load(cache)
    else:
        raw = score()
        os.makedirs(os.path.dirname(cache), exist_ok=True)
        np.save(cache, raw)
    music = norm_to(raw, -16.0 - 20.0, "integrated")  # well under the voice (see mix-levels feedback)
    music *= dbg(-6.0 * env)[None, :]
    print("sfx...", flush=True)
    fx = sfx()
    sfx_sum = sum(fx.values())
    sfx_sum *= dbg(-16.0 - 4.0 * env)[None, :]
    mix = voice + music + sfx_sum
    mix = norm_to(mix, -15.0, "integrated")
    mix = limiter(mix)
    write_wav(os.path.join(OUT, "mix.wav"), mix)
    for name, x in (("music", music), ("sfx", sfx_sum)):
        write_wav(os.path.join(OUT, f"stem_{name}.wav"), x)
    print(f"mix: {integrated(mix):.1f} LUFS, true peak {true_peak(mix):.1f} dBTP, {N / SR:.2f} s")


if __name__ == "__main__":
    main()
