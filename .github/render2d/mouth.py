# Mouth envelope for the presenter: loudness of the narration per video frame (30 fps),
# so the photo presenter opens its mouth with the real voice (syllables), not a fixed flap.
# Usage: python mouth.py WORKDIR   (reads work/narration.wav, writes scene.json "mouth")
import json, sys, wave
import numpy as np
work = sys.argv[1]; FPS = 30
w = wave.open(f"{work}/narration.wav"); sr, ch, sw = w.getframerate(), w.getnchannels(), w.getsampwidth()
a = np.frombuffer(w.readframes(w.getnframes()), dtype={2: np.int16, 4: np.int32}[sw]).astype(np.float32)
if ch > 1: a = a.reshape(-1, ch).mean(axis=1)
hop = sr // FPS; n = len(a) // hop
rms = np.sqrt(np.array([np.mean(a[i * hop:(i + 1) * hop] ** 2) for i in range(n)]) + 1e-9)
ref = np.percentile(rms[rms > rms.max() * 0.05], 92) if (rms > rms.max() * 0.05).any() else rms.max()
v = np.clip((rms / max(ref, 1e-6) - 0.12) / 0.88, 0, 1)
out, cur = [], 0.0
for x in v:  # fast attack, softer release: reads like real speech
    cur = cur + (x - cur) * (0.75 if x > cur else 0.45); out.append(round(float(cur), 2))
p = f"{work}/scene.json"; s = json.load(open(p)); s["mouth"] = {"fps": FPS, "v": out}; json.dump(s, open(p, "w"))
print("mouth frames", len(out))
