"""Free local narration: script text -> voice.wav (Kokoro TTS) + words.json (faster-whisper word timings).

usage:
  .venv/Scripts/python tools/voice.py shorts/<name>/script.txt public/shorts/<name> [--voice am_michael] [--speed 1.0]
  .venv/Scripts/python tools/voice.py shorts/<name>/script.txt public/shorts/<name> --audio my_recording.m4a
      (your own voiceover, any format ffmpeg reads: no TTS, it is converted to voice.wav and timed; the script is
       optional but restores exact spelling for the captions)
  add --tighten [--max-pause 0.18] [--max-sentence 0.28] to cut long pauses for fast pacing (tools/pauses.py); the
       untouched take is kept as voice_raw.wav and the cut summary in pauses.json

Outputs in <outdir>:
  voice.wav    24 kHz mono narration
  words.json   [{"word": "Seventy-four", "start": 0.12, "end": 0.61}, ...]  (seconds; drives shots and captions)

The script file is plain text. Blank lines become a short pause. Lines starting with # are ignored.
Voices: am_michael, am_adam, am_onyx, bm_george, bm_lewis, af_heart, af_bella, bf_emma ... (54 in total, --list).
"""
import argparse, json, os, sys, re
import numpy as np
import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL = os.path.join(ROOT, "models", "kokoro", "kokoro-v1.0.onnx")
VOICES = os.path.join(ROOT, "models", "kokoro", "voices-v1.0.bin")
SR = 24000


def tts(paragraphs, voice, speed, lang):
    from kokoro_onnx import Kokoro
    k = Kokoro(MODEL, VOICES)
    chunks = []
    for p in paragraphs:
        audio, sr = k.create(p, voice=voice, speed=speed, lang=lang)
        assert sr == SR
        chunks += [audio, np.zeros(int(0.35 * SR), dtype=audio.dtype)]  # beat between paragraphs
    lead = np.zeros(int(0.15 * SR), dtype=np.float32)
    return np.concatenate([lead] + chunks)


def align(wav_path, script_text, whisper_model, language):
    """Word timings from faster-whisper, with the script's own spelling restored where the word counts match."""
    from faster_whisper import WhisperModel
    m = WhisperModel(whisper_model, device="cpu", compute_type="int8")  # CPU: no CUDA libraries needed; ~10 s for a 60 s voice
    # pass samples directly (16 kHz mono float32): avoids faster-whisper's PyAV decoder and its version pinning
    data, sr = sf.read(wav_path, dtype="float32")
    if data.ndim > 1:
        data = data.mean(axis=1)
    n16 = int(len(data) * 16000 / sr)
    data16 = np.interp(np.linspace(0, len(data) - 1, n16), np.arange(len(data)), data).astype(np.float32)
    segs, _ = m.transcribe(data16, word_timestamps=True, language=language, vad_filter=False,
                           initial_prompt=script_text[:800])
    out = []
    for s in segs:
        for w in s.words or []:
            out.append({"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)})
    merged = []  # whisper splits "Seventy-four" into "Seventy" + "-four": glue such pieces back onto the word before
    for o in out:
        if merged and re.match(r"^[-'’.,!?%]", o["word"]):
            merged[-1]["word"] += o["word"]
            merged[-1]["end"] = o["end"]
        else:
            merged.append(o)
    out = merged
    script_words = re.findall(r"\S+", script_text)
    if len(script_words) == len(out):  # same count: trust the script spelling (names, numbers, punctuation)
        for o, sw in zip(out, script_words):
            o["word"] = sw
    else:
        print(f"note: whisper heard {len(out)} words, script has {len(script_words)}; kept whisper spelling", file=sys.stderr)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("script", nargs="?")
    ap.add_argument("outdir", nargs="?")
    ap.add_argument("--voice", default="am_michael")
    ap.add_argument("--speed", type=float, default=1.0)
    ap.add_argument("--lang", default="en-us", help="kokoro language: en-us, en-gb, es, fr-fr, it, pt-br, hi, ja, cmn")
    ap.add_argument("--whisper", default="small.en", help="faster-whisper model: small.en (English) or small / medium (other languages)")
    ap.add_argument("--whisper-lang", default="en")
    ap.add_argument("--list", action="store_true", help="list voices and exit")
    ap.add_argument("--audio", help="use this recording instead of TTS (any format ffmpeg reads)")
    ap.add_argument("--tighten", action="store_true", help="cut long pauses down for fast pacing (before word timing)")
    ap.add_argument("--max-pause", type=float, default=0.18, help="longest pause kept between words/phrases (s)")
    ap.add_argument("--max-sentence", type=float, default=0.28, help="longest pause kept at sentence ends (s)")
    a = ap.parse_args()
    if a.list:
        from kokoro_onnx import Kokoro
        print("\n".join(sorted(Kokoro(MODEL, VOICES).get_voices())))
        return
    if a.audio and a.script and not a.outdir:  # voice.py --audio rec.m4a <outdir> (no script)
        a.script, a.outdir = None, a.script
    if not a.outdir or not (a.script or a.audio):
        ap.error("script and outdir are required (with --audio the script is optional)")
    text = open(a.script, encoding="utf-8").read() if a.script else ""
    lines = [l for l in text.splitlines() if not l.lstrip().startswith("#")]
    paragraphs = [p.strip().replace("\n", " ") for p in "\n".join(lines).split("\n\n") if p.strip()]
    os.makedirs(a.outdir, exist_ok=True)
    wav = os.path.join(a.outdir, "voice.wav")
    if a.audio:  # own voiceover: convert to 48 kHz mono 16-bit (what the mixer reads), with a short lead-in
        import subprocess
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", a.audio, "-af", "adelay=150:all=1,loudnorm=I=-16:TP=-1.5",
                        "-ac", "1", "-ar", "48000", "-sample_fmt", "s16", wav], check=True)
        audio, sr_ = sf.read(wav, dtype="float32")
        dur = len(audio) / sr_
    else:
        audio = tts(paragraphs, a.voice, a.speed, a.lang)
        sf.write(wav, audio, SR)
        dur = len(audio) / SR
    if a.tighten:  # fast pacing: shorten every long silence, keep the untouched take as voice_raw.wav
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        from pauses import tighten
        x, sr_ = sf.read(wav, dtype="float32")
        sf.write(os.path.join(a.outdir, "voice_raw.wav"), x, sr_)
        y, rep = tighten(x, sr_, max_pause=a.max_pause, max_sentence=a.max_sentence)
        sf.write(wav, y, sr_, subtype="PCM_16")
        dur = len(y) / sr_
        print(f"pauses: {rep['before']:.2f}s -> {rep['after']:.2f}s ({rep['pauses_cut']} pauses shortened, {rep['removed']:.2f}s removed)")
        json.dump(rep, open(os.path.join(a.outdir, "pauses.json"), "w"), indent=1)
    else:
        for f in ("voice_raw.wav", "pauses.json"):
            if os.path.exists(os.path.join(a.outdir, f)):
                os.remove(os.path.join(a.outdir, f))
    words = align(wav, " ".join(paragraphs), a.whisper, a.whisper_lang)
    json.dump(words, open(os.path.join(a.outdir, "words.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(f"voice.wav {dur:.2f}s, {len(words)} words, {len(words) / dur:.2f} words/s -> {a.outdir}")


if __name__ == "__main__":
    main()
