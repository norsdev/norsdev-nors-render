"""Builds the Tutorial composition input.
Reads WORKDIR/{scene.json, timeline.json, narration.wav} (from .github/render2d/prep.py + align.py) and
RECDIR/{screen.mp4, events.json, before.jpg?, after.jpg?} (from .github/tutorial/record.mjs); writes into JOBDIR:
  props.json, narration.wav, screen_timed.mp4 (the recording re-timed so every step plays while it is narrated),
  hook_before.jpg / hook_after.jpg.
Usage: python3 build_tutorial_props.py WORKDIR RECDIR JOBDIR
Waiting time in the recording (model download, processing) is sped up; slow stretches are stretched a little; if the
narration of a step is longer than its recording the last frame is held.
"""
import json, math, os, shutil, subprocess, sys

work, rec, job = sys.argv[1], sys.argv[2], sys.argv[3]
FPS = 30
MAX_FRAMES = 40 * FPS
HOOK_MAX = 60  # the hook (result shown first) is on screen for 2 s at most
END_TAIL = int(1.0 * FPS)  # the end card stays a little after the last word

scene = json.load(open(f"{work}/scene.json"))
tl = json.load(open(f"{work}/timeline.json"))
ev = json.load(open(f"{rec}/events.json"))
tut = scene["tutorial"]
roles = tut["roles"]
steps = scene.get("steps") or []
tsteps = tl.get("steps") or []
n = min(len(roles), len(steps), len(tsteps))
if n != len(roles):
    raise SystemExit("storyboard and narration do not match the tutorial roles")
os.makedirs(job, exist_ok=True)
shutil.copy(f"{work}/narration.wav", f"{job}/narration.wav")


def dur_of(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True)
    return float(r.stdout.strip() or 0)


fr = lambda s: int(round(float(s) * FPS))
audio = dur_of(f"{job}/narration.wav")
speech_end = max(fr(audio), fr(float(tl.get("total") or 0) - 0.8))
total = min(MAX_FRAMES, speech_end + END_TAIL)
starts = [0] + [fr(tsteps[i]["start"]) for i in range(1, n)]
for i in range(1, n):
    starts[i] = min(max(starts[i], starts[i - 1] + 12), total - 12 * (n - i))
bounds = starts + [total]

# ---- words (same rules as build_props.py)
words_all = []
for i in range(n):
    ts = tsteps[i]
    st0 = float(ts.get("start", 0))
    sp_end = fr(st0 + float(ts.get("speech") or ts.get("dur") or 0))
    ws = ts.get("words") or []
    if ws:
        items = [(str(w.get("w", "")), fr(st0 + float(w.get("t", 0)))) for w in ws]
    else:
        say = str(ts.get("say") or steps[i].get("say") or "").split()
        span = max(1, sp_end - fr(st0))
        items = [(w, fr(st0) + int(span * k / max(1, len(say)))) for k, w in enumerate(say)]
    for k, (w, f) in enumerate(items):
        nxt = items[k + 1][1] if k + 1 < len(items) else max(f + 10, sp_end)
        words_all.append({"w": w, "f": f, "e": max(f + 3, min(nxt, f + 24))})

# ---- re-timing of the recording
rec_dur = float(ev.get("videoDuration") or dur_of(f"{rec}/screen.mp4"))
phases_rec = {p["n"]: p for p in ev.get("phases", [])}
for k in (1, 2, 3):
    if k not in phases_rec:
        raise SystemExit(f"recording has no phase {k}")
waits = sorted([(w["from"], w["to"]) for w in ev.get("waits", [])])
step_idx = {r: i for i, r in enumerate(roles)}
segs = []  # (rec_a, rec_b, out_frames, hold)
taps_out = []
all_taps = [t for t in ev.get("taps", []) if t.get("key")]


def fit(out_a, out_b, ra, rb):
    """Fill output frames [out_a, out_b) with the recording window [ra, rb]."""
    out_n = max(1, out_b - out_a)
    pieces = []  # (a, b, is_wait)
    cur = ra
    for wa, wb in waits:
        a, b = max(wa, ra), min(wb, rb)
        if b - a < 1.0:
            continue
        if a > cur:
            pieces.append((cur, a, False))
        pieces.append((a, b, True))
        cur = b
    if cur < rb:
        pieces.append((cur, rb, False))
    # waits shrink to at most 1.3 s each
    wait_out = {i: min(int(1.3 * FPS), max(10, int((p[1] - p[0]) / 6 * FPS))) for i, p in enumerate(pieces) if p[2]}
    normal = sum(p[1] - p[0] for p in pieces if not p[2])
    budget = max(8, out_n - sum(wait_out.values()))
    rate = min(3.0, max(0.7, normal / (budget / FPS))) if normal > 0 else 1.0
    used, f_cursor = 0, out_a
    for i, (a, b, is_wait) in enumerate(pieces):
        if f_cursor >= out_b:
            break
        if is_wait:
            nf = min(wait_out[i], out_b - f_cursor)
            segs.append((a, b, nf, False))
            r = (b - a) / (nf / FPS)
        else:
            nf = min(int(round((b - a) / rate * FPS)), out_b - f_cursor)
            if nf < 1:
                continue
            segs.append((a, a + nf / FPS * rate, nf, False))
            r = rate
        for t in all_taps:
            if a <= t["t"] < (b if is_wait else a + nf / FPS * rate):
                taps_out.append({"f": f_cursor + int((t["t"] - a) / r * FPS), "x": t["x"], "y": t["y"]})
        f_cursor += nf
    if f_cursor < out_b:  # narration is longer than the recording: hold the last frame
        segs.append((rb, rb, out_b - f_cursor, True))


pre_a = max(0.0, phases_rec[1]["start"] - 3.0)
fit(0, bounds[1], pre_a, phases_rec[1]["start"])
for k in (1, 2, 3):
    fit(bounds[k], bounds[k + 1], phases_rec[k]["start"], phases_rec[k]["end"])
if bounds[4] < total:
    segs.append((rec_dur, rec_dur, total - bounds[4], True))

# one ffmpeg run: trim/retime each piece to an exact frame count, then concat
flt, labels = [], []
for i, (a, b, nf, hold) in enumerate(segs):
    if hold:
        a2 = max(0.0, rec_dur - 0.05) if b >= rec_dur - 0.05 else max(0.0, b - 0.05)
        f = f"[0:v]trim=start={a2:.3f}:end={a2 + 0.05:.3f},setpts=PTS-STARTPTS,fps={FPS},tpad=stop_mode=clone:stop={nf},trim=end_frame={nf},setpts=N/{FPS}/TB[v{i}]"
    else:
        rate = max(0.05, (b - a) / (nf / FPS))
        f = f"[0:v]trim=start={a:.3f}:end={b:.3f},setpts=(PTS-STARTPTS)/{rate:.4f},fps={FPS},tpad=stop_mode=clone:stop={nf},trim=end_frame={nf},setpts=N/{FPS}/TB[v{i}]"
    flt.append(f)
    labels.append(f"[v{i}]")
flt.append("".join(labels) + f"concat=n={len(segs)}:v=1:a=0[out]")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{rec}/screen.mp4", "-filter_complex", ";".join(flt), "-map", "[out]", "-r", str(FPS),
                "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", f"{job}/screen_timed.mp4"], check=True)

# ---- hook images
shots = ev.get("shots", {})
hook_img = {}
for k in ("before", "after"):
    if k in shots and os.path.exists(f"{rec}/{shots[k]}"):
        shutil.copy(f"{rec}/{shots[k]}", f"{job}/hook_{k}.jpg")
        hook_img[k] = f"job/hook_{k}.jpg"

phases = []
for i in range(n):
    r = roles[i]
    role = "step" if r.startswith("step:") else r
    st = steps[i]
    ph = {"role": role, "from": bounds[i], "dur": bounds[i + 1] - bounds[i], "pose": str(st.get("pose") or "point"), "mood": str(st.get("mood") or "happy")}
    if role == "step":
        ph["step"] = int(r.split(":")[1])
    phases.append(ph)

cta = step_idx.get("cta", n - 1)
until = max(36, min(HOOK_MAX, phases[0]["dur"]))
props = {
    "fps": FPS, "width": 1080, "height": 1920, "totalFrames": total,
    "seed": str(scene.get("code") or tut.get("slug") or "tutorial"),
    "words": words_all,
    "narration": "job/narration.wav",
    "music": None,
    "sfx": os.path.isdir(os.path.join(os.path.dirname(os.path.abspath(job)), "sfx")),
    "screen": "job/screen_timed.mp4",
    "phases": phases,
    "badges": tut["badges"],
    "hook": {"text": tut["hook"]["text"], "em": tut["hook"].get("em", []), "before": hook_img.get("before"), "after": hook_img.get("after"), "until": until},
    "endCard": {"url": tut["endUrl"], "line": tut.get("endLine", "gratis"), "from": bounds[cta]},
    "taps": sorted(taps_out, key=lambda t: t["f"]),
}
json.dump(props, open(f"{job}/props.json", "w"), ensure_ascii=False)
print("tutorial props: frames", total, f"({total / FPS:.1f}s)", "phases", len(phases), "taps", len(taps_out), "segments", len(segs), "hook images", len(hook_img))
if total > MAX_FRAMES - 1:
    print("notice: tutorial hit the 40 s cap")
