"""Tighten a voiceover for fast-paced shorts: every silence longer than `max_pause` is cut down to `max_pause`
(sentence ends keep a little more, `max_sentence`), with short crossfades so the cuts are inaudible. Speech itself is
never touched (no speed change, no pitch change). Run it BEFORE word timing so words.json matches the tightened audio.

usage (standalone):
  .venv/Scripts/python tools/pauses.py in.wav out.wav [--max-pause 0.18] [--max-sentence 0.28] [--lead 0.15] [--tail 0.35]
"""
import argparse

import numpy as np
import soundfile as sf

HOP = 0.010  # analysis step (s)


def find_silences(x, sr, min_len, floor_db=None):
    """[(start_s, end_s)] of runs quieter than a level picked from the recording itself"""
    hop = int(sr * HOP)
    n = len(x) // hop
    frames = x[: n * hop].reshape(n, hop)
    db = 20 * np.log10(np.sqrt((frames ** 2).mean(axis=1)) + 1e-9)
    if floor_db is None:
        speech = np.percentile(db, 95)            # loud speech
        noise = np.percentile(db, 8)              # room tone
        floor_db = max(noise + 8, speech - 38)    # between the two, closer to the noise
    quiet = db < floor_db
    # ignore tiny dips inside words: a quiet run must last min_len to count as a pause
    out, i = [], 0
    while i < n:
        if quiet[i]:
            j = i
            while j < n and quiet[j]:
                j += 1
            if (j - i) * HOP >= min_len:
                out.append((i * HOP, j * HOP))
            i = j
        else:
            i += 1
    return out, floor_db


def tighten(x, sr, max_pause=0.18, max_sentence=0.28, lead=0.15, tail=0.35, sentence_gap=0.45, fade=0.012):
    """returns (y, report). Long gaps (>= sentence_gap originally) are treated as sentence ends and keep max_sentence."""
    x = np.asarray(x, dtype=np.float32)
    mono = x if x.ndim == 1 else x.mean(axis=1)
    sil, floor_db = find_silences(mono, sr, min_len=min(max_pause, max_sentence) + 0.02)
    total = len(mono) / sr
    keep, cut_count, removed = [], 0, 0.0
    pos = 0.0
    for s, e in sil:
        if s <= 0.001:                       # leading silence -> `lead`
            new = min(e - s, lead); pos = e - new; continue
        if e >= total - 0.001:               # trailing silence -> `tail`
            keep.append((pos, min(total, s + tail))); pos = None; break
        gap = e - s
        target = max_sentence if gap >= sentence_gap else max_pause
        if gap <= target:
            continue
        # keep half of the target after the speech and half before the next word (natural breath shape)
        keep.append((pos, s + target / 2)); pos = e - target / 2
        cut_count += 1; removed += gap - target
    if pos is not None:
        keep.append((pos, total))
    # stitch with short equal-power crossfades
    nf = int(sr * fade)
    pieces = [x[int(a * sr): int(b * sr)] for a, b in keep if b - a > 0.002]
    y = pieces[0].copy()
    for p in pieces[1:]:
        if len(y) > nf and len(p) > nf:
            t = np.linspace(0, np.pi / 2, nf, dtype=np.float32)
            fo, fi = np.cos(t), np.sin(t)
            if x.ndim > 1:
                fo, fi = fo[:, None], fi[:, None]
            y[-nf:] = y[-nf:] * fo + p[:nf] * fi
            y = np.concatenate([y, p[nf:]])
        else:
            y = np.concatenate([y, p])
    report = {"before": round(total, 2), "after": round(len(y) / sr, 2), "pauses_cut": cut_count,
              "removed": round(total - len(y) / sr, 2), "floor_db": round(float(floor_db), 1)}
    return y, report


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("inp"); ap.add_argument("out")
    ap.add_argument("--max-pause", type=float, default=0.18)
    ap.add_argument("--max-sentence", type=float, default=0.28)
    ap.add_argument("--lead", type=float, default=0.15)
    ap.add_argument("--tail", type=float, default=0.35)
    a = ap.parse_args()
    x, sr = sf.read(a.inp, dtype="float32")
    y, r = tighten(x, sr, a.max_pause, a.max_sentence, a.lead, a.tail)
    sf.write(a.out, y, sr)
    print(f"pauses: {r['before']:.2f}s -> {r['after']:.2f}s ({r['pauses_cut']} pauses shortened, {r['removed']:.2f}s removed)")


if __name__ == "__main__":
    main()
