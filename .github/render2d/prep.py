# Prepares a NORS 3D render: scene + narration per step + timeline + subtitles.
# Usage: python prep.py OUTDIR   (env: CODE, NORS_APP_URL, OIDC token in NORS_TOKEN)
import json, os, re, subprocess, sys, time, urllib.request, wave

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
APP = os.environ.get("NORS_APP_URL", "https://nors-command-center.vercel.app").rstrip("/")
TOKEN = os.environ.get("NORS_TOKEN", "")
FPS = 30
SIZE = [720, 1280]


def post(path, body):
    req = urllib.request.Request(APP + path, data=json.dumps(body).encode(), method="POST",
                                 headers={**({"authorization": "Bearer " + TOKEN} if TOKEN else {}), "content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read(), r.headers.get("content-type", "")


if os.environ["CODE"] == "SAMPLE":  # engine test without touching content
    spec = json.load(open(os.path.join(os.path.dirname(__file__), "sample.json")))
else:
    raw, _ = post("/api/render-scene", {"code": os.environ["CODE"], **({"enrich": True} if os.environ.get("RENDERER") == "v2" else {})})
    spec = json.loads(raw)
scene = spec["scene"]
steps = scene.get("steps") or []
if not steps:
    raise SystemExit("storyboard has no steps")
scene["code"] = spec.get("code") or os.environ["CODE"]  # seeds the v2 look (variation per video)
if os.environ.get("RENDERER") == "v2": scene["renderer"] = "v2"  # test renders only
json.dump(scene, open(f"{out}/scene.json", "w"))

# Narration: ONE TTS call for the whole script (free quotas are per request),
# then each step gets a share of the audio by its text length.
texts = [(st.get("say") or "").strip() for st in steps]
def cue(st):
    tone = (st.get("tone") or "").strip()
    return f"({tone}) " if tone else ""
# Tone cues are NOT sent inline (they could be read aloud); the voice brief sets the delivery.
full = " ".join(t for t in texts if t)
data = None
for attempt in range(3):
    try:
        data, ctype = post("/api/render-tts", {"text": full[:4000], "voice": spec["voice"], "style": spec["style"]})
        if "audio" not in ctype:
            raise RuntimeError(data[:200])
        break
    except Exception as e:
        detail = e.read().decode()[:300] if hasattr(e, "read") else ""
        print("tts retry", attempt, type(e).__name__, getattr(e, "code", ""))
        if attempt == 2:
            data = None
            break
        time.sleep(20 * (attempt + 1))
if not data:
    # Owner rule: only good voices. No fallback to robotic TTS; retry next shift.
    raise SystemExit("Suara Gemini belum tersedia (kuota habis). Dicoba lagi di shift berikutnya.")
open(f"{out}/voice.wav", "wb").write(data)
with wave.open(f"{out}/voice.wav") as w:
    speech_total = w.getnframes() / w.getframerate()
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{out}/voice.wav", "-ar", "48000", "-ac", "1", f"{out}/narration.wav"], check=True)
weights = [max(1, len(t)) for t in texts]
timeline, t = [], 0.15
for txt, wgt in zip(texts, weights):
    dur = speech_total * wgt / sum(weights)
    timeline.append({"start": round(t, 3), "dur": round(dur, 3), "say": txt, "speech": round(dur, 3)})
    t += dur
timeline[0]["start"] = 0
timeline[0]["dur"] += 0.15
total = round(t + 0.8, 3)
json.dump({"fps": FPS, "size": SIZE, "total": total, "steps": timeline}, open(f"{out}/timeline.json", "w"))
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{out}/voice.wav", "-af", "adelay=150,apad=pad_dur=0.8", "-ar", "48000", "-ac", "1", f"{out}/narration.wav"], check=True)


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
