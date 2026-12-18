"""Builds the NorsShort composition input from the NORS pipeline work files.
Reads WORKDIR/{scene.json, timeline.json, narration.wav, footage.json?} and writes
PUBLIC_JOB_DIR/props.json (+ copies the narration). Frames at 30 fps; scene starts follow
the narration timeline (word-aligned by align.py when available).
Usage: python3 build_props.py WORKDIR PUBLIC_JOB_DIR
"""
import json, os, shutil, subprocess, sys

work, job = sys.argv[1], sys.argv[2]
FPS = 30
scene = json.load(open(f"{work}/scene.json"))
tl = json.load(open(f"{work}/timeline.json"))
foot = json.load(open(f"{work}/footage.json")) if os.path.exists(f"{work}/footage.json") else {}
os.makedirs(job, exist_ok=True)
shutil.copy(f"{work}/narration.wav", f"{job}/narration.wav")


def dur_of(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True)
    return float(r.stdout.strip() or 0)


steps = scene.get("steps") or []
tsteps = tl.get("steps") or []
n = min(len(steps), len(tsteps))
audio = dur_of(f"{job}/narration.wav")
total_s = max(audio, float(tl.get("total") or 0))
total = int(round(total_s * FPS))
fr = lambda s: int(round(float(s) * FPS))

starts = [0] + [fr(tsteps[i]["start"]) for i in range(1, n)]
for i in range(1, n):  # keep starts increasing with at least 12 frames per scene
    starts[i] = max(starts[i], starts[i - 1] + 12)

words_all, scenes = [], []
for i in range(n):
    ts = tsteps[i]
    st0 = float(ts.get("start", 0))
    speech_end = fr(st0 + float(ts.get("speech") or ts.get("dur") or 0))
    ws = ts.get("words") or []
    if ws:
        fs = [fr(st0 + float(w.get("t", 0))) for w in ws]
        items = [(str(w.get("w", "")), f) for w, f in zip(ws, fs)]
    else:  # no alignment: spread the words evenly over the spoken part
        say = str(ts.get("say") or steps[i].get("say") or "").split()
        span = max(1, speech_end - fr(st0))
        items = [(w, fr(st0) + int(span * k / max(1, len(say)))) for k, w in enumerate(say)]
    words = []
    for k, (w, f) in enumerate(items):
        nxt = items[k + 1][1] if k + 1 < len(items) else max(f + 10, speech_end)
        words.append({"w": w, "f": f, "e": max(f + 3, min(nxt, f + 24))})
    words_all += words
    end = starts[i + 1] if i + 1 < n else total
    sc = {"from": starts[i], "dur": max(1, end - starts[i]), "step": steps[i], "words": words}
    if str(i) in foot:
        sc["footage"] = foot[str(i)]
    scenes.append(sc)

look = scene.get("look") if isinstance(scene.get("look"), dict) else None
props = {
    "fps": FPS, "width": 1080, "height": 1920, "totalFrames": total,
    "seed": str(scene.get("code") or scene.get("title") or "nors"),
    "category": scene.get("category"), "format": scene.get("format"),
    "storyLook": look,
    "scenes": scenes, "words": words_all,
    "narration": "job/narration.wav",
    "music": "job/music.m4a" if os.path.exists(f"{job}/music.m4a") else None,
    "musicVolume": 0.13,
    "sfx": os.path.isdir(os.path.join(os.path.dirname(os.path.abspath(job)), "sfx")),
    "lightLeaks": True,
}
json.dump(props, open(f"{job}/props.json", "w"), ensure_ascii=False)
if total > 42 * FPS:
    print("notice: video is longer than 42 s")
print("props scenes", len(scenes), "words", len(words_all), "frames", total, "footage", len(foot))
