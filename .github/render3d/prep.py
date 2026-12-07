# Prepares a NORS 3D render: scene + narration per step + timeline + subtitles.
# Usage: python prep.py OUTDIR   (env: CODE, NORS_APP_URL, OIDC token in NORS_TOKEN)
import json, os, re, subprocess, sys, urllib.request, wave

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
APP = os.environ.get("NORS_APP_URL", "https://nors-command-center.vercel.app").rstrip("/")
TOKEN = os.environ["NORS_TOKEN"]
FPS = 24
SIZE = [720, 1280]


def post(path, body):
    req = urllib.request.Request(APP + path, data=json.dumps(body).encode(), method="POST",
                                 headers={"authorization": "Bearer " + TOKEN, "content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read(), r.headers.get("content-type", "")


if os.environ["CODE"] == "SAMPLE":  # engine test without touching content
    spec = json.load(open(os.path.join(os.path.dirname(__file__), "sample.json")))
else:
    raw, _ = post("/api/render-scene", {"code": os.environ["CODE"]})
    spec = json.loads(raw)
scene = spec["scene"]
steps = scene.get("steps") or []
if not steps or not scene.get("parts"):
    raise SystemExit("scene has no parts/steps")
json.dump(scene, open(f"{out}/scene.json", "w"))

# Narration: one WAV per step; the step lasts as long as its sentence.
wavs, timeline, t = [], [], 0.0
for i, st in enumerate(steps):
    text = (st.get("say") or "").strip()
    path = f"{out}/say_{i:02d}.wav"
    dur = 2.0
    if text:
        for attempt in range(3):
            try:
                data, ctype = post("/api/render-tts", {"text": text, "voice": spec["voice"], "style": spec["style"]})
                if "audio" not in ctype:
                    raise RuntimeError(data[:200])
                open(path, "wb").write(data)
                break
            except Exception as e:  # TTS is sometimes busy
                print("tts retry", i, e)
                if attempt == 2:
                    raise
        with wave.open(path) as w:
            dur = w.getnframes() / w.getframerate()
    else:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", str(dur), path], check=True)
    pad = 0.35
    timeline.append({"start": round(t, 3), "dur": round(dur + pad, 3), "say": text, "speech": round(dur, 3)})
    wavs.append((path, pad))
    t += dur + pad
total = round(t + 0.8, 3)
json.dump({"fps": FPS, "size": SIZE, "samples": 16, "total": total, "steps": timeline}, open(f"{out}/timeline.json", "w"))

# narration.wav = steps with their pauses
with open(f"{out}/concat.txt", "w") as f:
    for i, (p, pad) in enumerate(wavs):
        sil = f"{out}/pad_{i:02d}.wav"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", str(pad), sil], check=True)
        f.write(f"file '{os.path.abspath(p)}'\nfile '{os.path.abspath(sil)}'\n")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", f"{out}/concat.txt", "-ar", "48000", "-ac", "1", f"{out}/narration.wav"], check=True)


# Subtitles: short chunks (max ~5 words), timed by word count inside each step.
def ts(s):
    h, m = int(s // 3600), int(s % 3600 // 60)
    return f"{h}:{m:02d}:{s % 60:05.2f}"


ass = ["[Script Info]", "ScriptType: v4.00+", f"PlayResX: {SIZE[0]}", f"PlayResY: {SIZE[1]}", "",
       "[V4+ Styles]",
       "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
       "Style: Default,DejaVu Sans,54,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,5,2,2,60,60,300,1",
       "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
for st in timeline:
    words = st["say"].split()
    if not words:
        continue
    chunks = [words[i:i + 5] for i in range(0, len(words), 5)]
    per = st["speech"] / len(words)
    s = st["start"]
    for c in chunks:
        e = s + per * len(c)
        text = re.sub(r"[{}\\]", "", " ".join(c)).upper()
        ass.append(f"Dialogue: 0,{ts(s)},{ts(e)},Default,,0,0,0,,{text}")
        s = e
open(f"{out}/subs.ass", "w").write("\n".join(ass) + "\n")
json.dump({"title": spec["title"], "music": spec.get("music"), "musicVolume": spec.get("musicVolume", 0.12), "total": total, "frames": int(round(total * FPS)) + 1},
          open(f"{out}/meta.json", "w"))
print("steps", len(steps), "total", total, "s")
