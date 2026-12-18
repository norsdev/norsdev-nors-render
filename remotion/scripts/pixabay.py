"""Licensed footage for the Remotion renderer: Pixabay videos only (Pixabay Content License).

A clip is used only when it is relevant (NORS checks a frame against the sentence, and a
failed or missing check means no footage) and sharp (resolution + a measured sharpness).
Sharp portrait clips play full screen; landscape clips play in a framed 16:9 card, because
cropping them to 9:16 would make them soft. Steps that carry data, diagrams or lists keep
their designed motion graphic. At most 60% of the steps get footage.
Public repo: the log shows step numbers and counts only (no queries, titles, URLs or keys).
Usage: python3 pixabay.py WORKDIR PUBLIC_JOB_DIR      -> WORKDIR/footage.json, WORKDIR/credits.txt
"""
import base64, json, math, os, re, subprocess, sys, time, urllib.parse, urllib.request

import numpy as np

work, job = sys.argv[1], sys.argv[2]
scene = json.load(open(f"{work}/scene.json"))
tl = json.load(open(f"{work}/timeline.json"))
APP = os.environ.get("NORS_APP_URL", "https://nors-command-center.vercel.app").rstrip("/")
KEY = os.environ.get("PIXABAY_API_KEY", "")
UA = "NORS-render/1.0"
T0, BUDGET = time.time(), 900
DATA_KEYS = ("number", "big", "compare", "flow", "uicard", "notebook", "schematic", "hourglass", "quiz", "wipe", "rank", "list", "bars")
DATA_COMPS = ("number", "bars", "list", "rank", "quiz", "wipe")
TITLE = str(scene.get("posterSubject") or scene.get("title") or "")


def token():
    if os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL"):
        r = subprocess.run([".github/scripts/oidc-token.sh"], capture_output=True, text=True, timeout=30)
        if r.stdout.strip():
            return r.stdout.strip()
    return os.environ.get("NORS_TOKEN", "")


def relevant(jpeg, say, query):
    """True only when NORS says the frame is safe, text-free and fits the sentence."""
    try:
        tok = token()
        if not tok:
            return False
        body = {"title": f"{TITLE} — adegan: {say}"[:300], "jpeg": base64.b64encode(open(jpeg, "rb").read()).decode(), "noText": True, "scene": query[:200]}
        req = urllib.request.Request(APP + "/api/render-photo-check", data=json.dumps(body).encode(), method="POST",
                                     headers={"authorization": "Bearer " + tok, "content-type": "application/json"})
        with urllib.request.urlopen(req, timeout=130) as r:
            return json.loads(r.read()).get("ok") is True
    except Exception as e:
        print("check failed", type(e).__name__)
        return False


def sharpness(path, t):
    """Variance of the Laplacian on a 540 px wide grey frame (higher = sharper)."""
    w = 540
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.2f}", "-i", path, "-frames:v", "1", "-vf", f"scale={w}:-2,format=gray", "-f", "rawvideo", "-"],
                       capture_output=True, timeout=60)
    a = np.frombuffer(r.stdout, dtype=np.uint8)
    if a.size < w * 100:
        return 0.0
    img = a[: (a.size // w) * w].reshape(-1, w).astype(np.float32)
    lap = img[1:-1, 2:] + img[1:-1, :-2] + img[2:, 1:-1] + img[:-2, 1:-1] - 4 * img[1:-1, 1:-1]
    return float(lap.var())


def search(q):
    url = "https://pixabay.com/api/videos/?" + urllib.parse.urlencode({"key": KEY, "q": q[:100], "per_page": 20, "safesearch": "true", "video_type": "film", "lang": "en"})
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30) as r:
        return json.loads(r.read()).get("hits", [])


def pick_file(hit, seg):
    """(file, mode) or None. full: portrait at least 1080 wide (or 4K landscape); window: landscape at least 1280 wide."""
    if not (seg <= (hit.get("duration") or 0) <= 120):
        return None
    vs = [v for v in (hit.get("videos") or {}).values() if v.get("url") and v.get("width") and v.get("height")]
    portrait = [v for v in vs if v["height"] > v["width"] and v["width"] >= 1080]
    if portrait:
        return min(portrait, key=lambda v: v["width"]), "full"
    big = [v for v in vs if v["width"] >= v["height"] and v["height"] >= 2160]
    if big:
        return min(big, key=lambda v: v["width"]), "full"
    land = [v for v in vs if v["width"] >= v["height"] and v["width"] >= 1280]
    if land:
        return min(land, key=lambda v: v["width"]), "window"
    return None


def query_of(st):
    q = st.get("footageQuery") or (st.get("image") or {}).get("query") or ""
    return re.sub(r"\s+", " ", str(q)).strip()[:100]


def is_data(st):
    return any(st.get(k) for k in DATA_KEYS) or str(st.get("comp") or "") in DATA_COMPS


def main():
    # photos.py runs first and may already have filled some steps (kept as they are)
    out = json.load(open(f"{work}/footage.json")) if os.path.exists(f"{work}/footage.json") else {}
    credits = []
    if not KEY:
        print("footage key missing, 0 clips")
        json.dump(out, open(f"{work}/footage.json", "w"))
        return
    steps = scene.get("steps") or []
    tsteps = tl.get("steps") or []
    limit = math.ceil(len(steps) * 0.6)
    os.makedirs(f"{job}/foot", exist_ok=True)
    os.makedirs(f"{work}/pb", exist_ok=True)
    used = set()
    for i, st in enumerate(steps):
        if len(out) >= limit or time.time() - T0 > BUDGET or i >= len(tsteps):
            break
        q = query_of(st)
        if str(i) in out or not q or is_data(st):
            continue
        seg = float(tsteps[i]["dur"]) + 1.2
        try:
            hits = search(q)
            if not hits and len(q.split()) > 2:
                hits = search(" ".join(q.split()[:2]))
        except Exception as e:
            print("step", i, "search failed", type(e).__name__)
            continue
        cands = []
        for h in hits:
            if h.get("id") in used:
                continue
            p = pick_file(h, seg)
            if p:
                cands.append((h, *p))
        cands.sort(key=lambda c: c[2] != "full")
        print("step", i, "candidates", len(cands))
        for h, f, mode in cands[:3]:
            raw = f"{work}/pb/c{i}.mp4"
            r = subprocess.run(["curl", "-sSL", "--fail", "-m", "120", "-A", UA, "-o", raw, f["url"]], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            if r.returncode or not os.path.exists(raw):
                print("step", i, "download failed")
                continue
            dur = float(h.get("duration") or 0)
            start = max(0.0, min(dur * 0.2, dur - seg - 0.1))
            sharp = sharpness(raw, start + seg / 2)
            if sharp < (90 if mode == "full" else 60):
                print("step", i, "soft clip", int(sharp))
                continue
            probe = f"{work}/pb/p{i}.jpg"
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{start + seg / 2:.2f}", "-i", raw, "-frames:v", "1", "-vf", "scale=768:-2", "-q:v", "5", probe], timeout=60)
            if not (os.path.exists(probe) and relevant(probe, str(st.get("say") or ""), q)):
                print("step", i, "not relevant")
                continue
            vf = "fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920" if mode == "full" else "fps=30,scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720"
            dst = f"{job}/foot/s{i}.mp4"
            r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{start:.2f}", "-i", raw, "-t", f"{seg:.2f}", "-an", "-vf", vf,
                                "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", dst], timeout=300)
            if r.returncode:
                continue
            out[str(i)] = {"src": f"job/foot/s{i}.mp4", "mode": mode, "dur": round(seg, 2)}
            credits.append(f"{(h.get('user') or 'Pixabay')[:40]} / Pixabay (Pixabay Content License) https://pixabay.com/videos/id-{h.get('id')}/")
            used.add(h.get("id"))
            print("step", i, "footage", mode, int(sharp))
            break
    json.dump(out, open(f"{work}/footage.json", "w"))
    open(f"{work}/credits.txt", "a").write("\n".join(credits))
    print("footage steps", len(out), "of", len(steps))


main()
