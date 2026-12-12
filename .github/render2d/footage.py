# Per-scene licensed footage: each step gets its own short stock clip that matches what is said
# in that sentence. LICENSING: only Pexels videos (Pexels License) and Pixabay videos (Pixabay
# Content License), both free for commercial use; no ripping from video sites. The credit of
# every clip used is stored on the step (st.bgv.credit) and goes to the YouTube description via
# the render callback, never to the public log.
# Query: st.footageQuery (English, from the storyboard), else the photo query / legacy footage.
# Clips are rejected by size (>=720p), orientation (portrait preferred, landscape cropped),
# duration, then every used clip is checked by NORS (Gemini) at start/middle/end frames.
# Public repo: logs print counts and codes only, never titles, queries or URLs.
# Usage: python footage.py WORKDIR [verify]   (edits work/scene.json in place)
import base64, json, os, pathlib, re, subprocess, sys, time, urllib.parse, urllib.request

work = sys.argv[1]; p = f"{work}/scene.json"; spec = json.load(open(p))
tl = json.load(open(f"{work}/timeline.json"))
APP = os.environ.get("NORS_APP_URL", "https://nors-command-center.vercel.app").rstrip("/")
TOKEN = os.environ.get("NORS_TOKEN", "")
TITLE = str(spec.get("posterSubject") or spec.get("title") or "")
FPS = 30
UA = {"User-Agent": "NORS-render/1.0"}
PEXELS = os.environ.get("PEXELS_API_KEY", ""); PIXABAY = os.environ.get("PIXABAY_API_KEY", "")


T0 = time.time(); BUDGET = 1500 if spec.get("renderer") == "v2" else 900  # whole footage step


def local(src):
    """file:// URI -> path (decoded); other values are not read."""
    if src.startswith("file://"): return urllib.parse.unquote(urllib.parse.urlparse(src).path)
    return src if src.startswith("https://") else ""


def check_jpeg(path, title=None, scene=""):
    """True only when NORS says the picture is safe and fits the topic."""
    try:
        # a fresh OIDC token per check: this step can outlast one token
        tok = subprocess.run([".github/scripts/oidc-token.sh"], capture_output=True, text=True, timeout=30).stdout.strip() or TOKEN
        if not tok: return False
        data = base64.b64encode(open(path, "rb").read()).decode()
        req = urllib.request.Request(APP + "/api/render-photo-check", data=json.dumps({"title": (title or TITLE)[:300], "jpeg": data, **({"noText": True, **({"scene": scene[:200]} if scene else {})} if spec.get("renderer") == "v2" else {})}).encode(), method="POST",
                                     headers={"authorization": "Bearer " + tok, "content-type": "application/json"})
        with urllib.request.urlopen(req, timeout=130) as r:
            return json.loads(r.read()).get("ok") is True
    except Exception as e:
        print("check failed", type(e).__name__)
        return False


def as_jpeg(src, dest):
    """Any local/remote image -> small JPEG for the check."""
    try:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-vf", "scale=768:-2", "-frames:v", "1", "-q:v", "5", dest], check=True, timeout=60)
        return True
    except Exception:
        return False


def getj(url, headers=None):
    with urllib.request.urlopen(urllib.request.Request(url, headers={**UA, **(headers or {})}), timeout=30) as r:
        return json.loads(r.read())


def pexels(q, seg):
    if not PEXELS: return []
    d = getj("https://api.pexels.com/videos/search?" + urllib.parse.urlencode({"query": q, "per_page": 15, "size": "medium"}), {"Authorization": PEXELS})
    out = []
    for v in d.get("videos", []):
        if not (seg <= (v.get("duration") or 0) <= 120): continue
        files = [f for f in v.get("video_files", []) if f.get("file_type") == "video/mp4" and min(f.get("width") or 0, f.get("height") or 0) >= 720]
        if not files: continue
        f = min(files, key=lambda f: (f.get("width") or 0) * (f.get("height") or 0))  # smallest file that is still >=720p
        portrait = (f.get("height") or 0) > (f.get("width") or 0)
        who = ((v.get("user") or {}).get("name") or "Pexels")[:40]
        out.append({"id": "px%s" % v.get("id"), "url": f["link"], "dur": float(v["duration"]), "portrait": portrait, "credit": f"{who} / Pexels (Pexels License)"})
    return out


def pixabay(q, seg, lang="en"):
    if not PIXABAY: return []
    d = getj("https://pixabay.com/api/videos/?" + urllib.parse.urlencode({"key": PIXABAY, "q": q[:100], "per_page": 15, "safesearch": "true", "lang": lang, "video_type": "film"}))
    out = []
    for h in d.get("hits", []):
        if not (seg <= (h.get("duration") or 0) <= 120): continue
        vs = [x for x in (h.get("videos") or {}).values() if x.get("url") and min(x.get("width") or 0, x.get("height") or 0) >= 720]
        if not vs: continue
        f = min(vs, key=lambda x: (x.get("width") or 0) * (x.get("height") or 0))
        out.append({"id": "pb%s" % h.get("id"), "url": f["url"], "dur": float(h["duration"]), "portrait": (f.get("height") or 0) > (f.get("width") or 0),
                    "credit": f"{(h.get('user') or 'Pixabay')[:40]} / Pixabay (Pixabay Content License)"})
    return out


def search(q, seg, lang="en"):
    c = []
    for f in (pexels, pixabay):
        try: c += f(q, seg) if f is pexels else f(q, seg, lang)
        except Exception as e: print("search failed", f.__name__, type(e).__name__)
    return sorted(c, key=lambda v: (not v["portrait"]))  # portrait first; landscape gets a centre crop


def query_of(st):
    """(query, language): English footageQuery / photo query first; legacy Indonesian keywords are
    searched with Pixabay's Indonesian search (lang=id), trimmed to the first four words."""
    im = st.get("image") or {}
    if st.get("footageQuery"): return re.sub(r"\s+", " ", str(st["footageQuery"])).strip()[:100], "en"
    if im.get("query") and not im.get("fallback"): return re.sub(r"\s+", " ", str(im["query"])).strip()[:100], "en"
    q = re.sub(r"\s+", " ", str(st.get("footage") or "")).strip()
    return " ".join(q.split()[:4]), "id"


if len(sys.argv) > 2 and sys.argv[2] == "verify":
    # after broll.py: its fallback footage gets the same check (middle frame); failed scenes lose it
    os.makedirs(f"{work}/foot", exist_ok=True); bad = 0
    for i, st in enumerate(spec.get("steps", [])):
        b = st.get("bgv")
        if not isinstance(b, dict) or b.get("ok"): continue
        d = local(b.get("dir", "")); frames = sorted(os.listdir(d)) if d and os.path.isdir(d) else []
        probe = f"{work}/foot/v{i}.jpg"
        if not (frames and as_jpeg(f"{d}/{frames[len(frames) // 2]}", probe) and check_jpeg(probe)):
            st.pop("bgv", None); bad += 1
        else: b["ok"] = True
    print("fallback footage removed", bad)
    json.dump(spec, open(p, "w")); sys.exit(0)

os.makedirs(f"{work}/foot", exist_ok=True)
used, n = set(), 0


def scene_footage(i, st):
    global n
    q, lang = query_of(st)
    if not q or i >= len(tl.get("steps", [])): return
    seg = tl["steps"][i]["dur"] + 0.4
    cands = [v for v in search(q, seg, lang) if v["id"] not in used][:3]
    if not cands and len(q.split()) > 2:  # loose retry: the first two words (subject + action)
        cands = [v for v in search(" ".join(q.split()[:2]), seg, lang) if v["id"] not in used][:3]
    print("scene", i, "candidates", len(cands))
    for v in cands:
        if time.time() - T0 > BUDGET: print("scene", i, "time budget"); return
        clip = f"{work}/foot/c{i}.mp4"
        r = subprocess.run(["curl", "-sSL", "--fail", "-m", "120", "-A", UA["User-Agent"], "-o", clip, v["url"]], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if r.returncode or not os.path.exists(clip): print("scene", i, "download failed"); continue
        start = max(0.0, min(v["dur"] * 0.2, v["dur"] - seg - 0.2))
        d = f"{work}/foot/s{i}"; os.makedirs(d, exist_ok=True)
        for f in os.listdir(d): os.remove(f"{d}/{f}")
        # black letterbox bars baked into some stock clips: detect and cut them before the vertical crop
        cd = subprocess.run(["ffmpeg", "-ss", f"{start:.2f}", "-i", clip, "-t", "2", "-vf", "cropdetect=24:2:0", "-f", "null", "-"], capture_output=True, text=True, timeout=60).stderr
        crops = re.findall(r"crop=(\d+:\d+:\d+:\d+)", cd); pre = f"crop={crops[-1]}," if crops else ""
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{start:.2f}", "-i", clip, "-t", f"{seg:.2f}",
                        "-vf", f"{pre}fps={FPS},scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920",
                        "-q:v", "3", f"{d}/f_%04d.jpg"], check=True, timeout=180)
        frames = sorted(os.listdir(d))
        if len(frames) < FPS: continue
        ok = True
        for k in ([len(frames) // 2] if spec.get("renderer") == "v2" else sorted({0, len(frames) // 2, len(frames) - 1})):  # v2: short stock clips, one check
            probe = f"{work}/foot/p{i}_{k}.jpg"
            if not (as_jpeg(f"{d}/{frames[k]}", probe) and check_jpeg(probe, f"{TITLE} — adegan: {st.get('say') or q}", q)): ok = False; break
        if not ok:
            for f in frames: os.remove(f"{d}/{f}")
            print("scene", i, "footage rejected"); continue
        st["bgv"] = {"dir": pathlib.Path(d).resolve().as_uri(), "fps": FPS, "count": len(frames), "ok": True, "credit": v["credit"]}
        used.add(v["id"]); n += 1
        return


print("keys", int(bool(PEXELS)), int(bool(PIXABAY)))
try:
    for i, st in enumerate(spec.get("steps", [])):
        try: scene_footage(i, st)
        except Exception as e: print("scene", i, "footage error", type(e).__name__)
finally:
    print("footage scenes", n, "of", len(spec.get("steps", [])))

# Example photos and the poster go through the same check; rejected ones are removed.
drop = 0
for i, st in enumerate(spec.get("steps", [])):
    im = st.get("image")
    if isinstance(im, dict) and im.get("src"):
        src = local(im["src"])
        probe = f"{work}/foot/i{i}.jpg"
        if not (src and as_jpeg(src, probe) and check_jpeg(probe)):
            st.pop("image", None); drop += 1
if spec.get("poster"):
    probe = f"{work}/foot/poster.jpg"
    src = local(spec["poster"])
    if not (src and as_jpeg(src, probe) and check_jpeg(probe)):
        if src.startswith("/") and os.path.exists(src): os.remove(src)
        spec.pop("poster", None); drop += 1
print("pictures dropped", drop)
json.dump(spec, open(p, "w"))
