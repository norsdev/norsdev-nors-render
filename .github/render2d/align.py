# Exact narration timing: speech recognition (faster-whisper, runs on the render
# machine, free) gives the real time of every spoken word; the script words are
# matched to them, so scene changes and on-screen words follow the voice exactly.
# Usage: python align.py WORKDIR   (needs work/voice.wav, work/timeline.json)
import difflib, json, re, sys

work = sys.argv[1]
DELAY = 0.15  # narration.wav starts 150 ms late (prep.py)
tl = json.load(open(f"{work}/timeline.json"))
norm = lambda w: re.sub(r"[^0-9a-z]", "", w.lower())

script = []  # (step index, original word)
for i, st in enumerate(tl["steps"]):
    for w in (st.get("say") or "").split():
        script.append((i, w))
if not script:
    sys.exit(0)

import subprocess, wave
import numpy as np
from faster_whisper import WhisperModel
# decode ourselves (16 kHz mono float) so no audio library version matters
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{work}/voice.wav", "-ar", "16000", "-ac", "1", f"{work}/_16k.wav"], check=True)
with wave.open(f"{work}/_16k.wav") as wf:
    audio = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
model = WhisperModel("small", device="cpu", compute_type="int8")
segs, _ = model.transcribe(audio, language="id", word_timestamps=True, vad_filter=False,
                           initial_prompt=" ".join(w for _, w in script)[:800])
heard = [(norm(w.word), w.start + DELAY, w.end + DELAY) for s in segs for w in (s.words or []) if norm(w.word)]
print("heard", len(heard), "script", len(script))

a = [norm(w) for _, w in script]
b = [h[0] for h in heard]
times = [None] * len(a)
for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
    for k in range(blk.size):
        times[blk.a + k] = (heard[blk.b + k][1], heard[blk.b + k][2])
# words not recognised: interpolate between known neighbours
known = [k for k, v in enumerate(times) if v]
if len(known) < max(3, len(a) // 4):
    print("alignment too weak, keeping estimated timing"); sys.exit(0)
for k in range(len(a)):
    if times[k]:
        continue
    lo = max([j for j in known if j < k], default=None)
    hi = min([j for j in known if j > k], default=None)
    if lo is None: times[k] = (times[hi][0] - 0.3 * (hi - k), times[hi][0] - 0.3 * (hi - k) + 0.25)
    elif hi is None: times[k] = (times[lo][1] + 0.3 * (k - lo), times[lo][1] + 0.3 * (k - lo) + 0.25)
    else:
        f = (k - lo) / (hi - lo); t = times[lo][1] + f * (times[hi][0] - times[lo][1]); times[k] = (t, t + 0.2)

steps = tl["steps"]
for i, st in enumerate(steps):
    idx = [k for k, (si, _) in enumerate(script) if si == i]
    if not idx:
        continue
    first, last = times[idx[0]][0], times[idx[-1]][1]
    st["start"] = round(0 if i == 0 else max(0, first - 0.12), 3)
    st["speech"] = round(last - st["start"], 3)
    st["words"] = [{"w": script[k][1], "t": round(times[k][0] - st["start"], 3)} for k in idx]
for i, st in enumerate(steps):
    nxt = steps[i + 1]["start"] if i + 1 < len(steps) else tl["total"]
    st["dur"] = round(max(0.5, nxt - st["start"]), 3)
json.dump(tl, open(f"{work}/timeline.json", "w"))
print("aligned", len(known), "/", len(a), "words")
