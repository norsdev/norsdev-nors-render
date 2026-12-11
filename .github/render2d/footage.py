# Per-scene news footage: each scene gets its own short video background that matches what
# the narrator says in that sentence (st.footage = "Prabowo pidato sidang kabinet"), instead
# of one clip repeated for the whole video. Source: Dailymotion search (family filter on).
# Every footage frame, example photo and the poster is checked by NORS (Gemini) for safety and
# relevance before use; anything rejected or unchecked is dropped.
# Public repo: logs print counts only, never titles or queries.
# Usage: python footage.py WORKDIR   (edits work/scene.json in place)
import base64, json, os, pathlib, re, subprocess, sys, urllib.parse, urllib.request

work = sys.argv[1]; p = f"{work}/scene.json"; spec = json.load(open(p))
tl = json.load(open(f"{work}/timeline.json"))
APP = os.environ.get("NORS_APP_URL", "https://nors-command-center.vercel.app").rstrip("/")
TOKEN = os.environ.get("NORS_TOKEN", "")
TITLE = str(spec.get("posterSubject") or spec.get("title") or "")
FPS = 30
UA = {"User-Agent": "NORS-render/1.0 (+https://norscorp.com)"}


def check_jpeg(path):
    """True only when NORS says the picture is safe and fits the topic."""
    try:
        # a fresh OIDC token per check: this step can outlast one token
        tok = subprocess.run([".github/scripts/oidc-token.sh"], capture_output=True, text=True, timeout=30).stdout.strip() or TOKEN
        if not tok: return False
        data = base64.b64encode(open(path, "rb").read()).decode()
        req = urllib.request.Request(APP + "/api/render-photo-check", data=json.dumps({"title": TITLE[:300], "jpeg": data}).encode(), method="POST",
                                     headers={"authorization": "Bearer " + tok, "content-type": "application/json"})
        with urllib.request.urlopen(req, timeout=70) as r:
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


def search(q):
    url = "https://api.dailymotion.com/videos?" + urllib.parse.urlencode({"search": q, "fields": "url,title,duration", "limit": 10, "family_filter": "true", "sort": "relevance"})
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        res = json.loads(r.read()).get("list", [])
    key = [w.lower() for w in re.findall(r"[A-Za-z]{4,}", q)][:2]
    # the video title must name the scene's subject (first specific words of the query)
    return [v for v in res if 20 <= (v.get("duration") or 0) <= 4 * 3600 and any(k in (v.get("title") or "").lower() for k in key)]


os.makedirs(f"{work}/foot", exist_ok=True)
used, credits, n = set(), [], 0
for i, st in enumerate(spec.get("steps", [])):
    q = str(st.get("footage") or "").strip()
    if not q or i >= len(tl.get("steps", [])): continue
    seg = tl["steps"][i]["dur"] + 0.4
    try:
        cands = [v for v in search(q) if v["url"] not in used][:3]
    except Exception as e:
        print("scene", i, "search failed", type(e).__name__); continue
    for v in cands:
        L = float(v["duration"]); start = max(2.0, min(L * 0.3, L - seg - 2))
        clip = f"{work}/foot/c{i}.mp4"
        try:
            subprocess.run(["yt-dlp", "-q", "--no-warnings", "-f", "best[height<=720]/best", "--download-sections", f"*{start:.1f}-{start + seg + 0.5:.1f}",
                            "--force-overwrites", "-o", clip, v["url"]], check=True, timeout=180)
        except Exception:
            continue
        probe = f"{work}/foot/p{i}.jpg"
        if not as_jpeg(clip, probe) or not check_jpeg(probe):
            print("scene", i, "footage rejected"); continue
        d = f"{work}/foot/s{i}"; os.makedirs(d, exist_ok=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", clip, "-t", f"{seg:.2f}",
                        "-vf", f"fps={FPS},scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,eq=saturation=1.05",
                        "-q:v", "4", f"{d}/f_%04d.jpg"], check=True)
        cnt = len(os.listdir(d))
        if cnt:
            st["bgv"] = {"dir": pathlib.Path(d).resolve().as_uri(), "fps": FPS, "count": cnt}
            used.add(v["url"]); credits.append(v["url"]); n += 1
            break
print("footage scenes", n, "of", len(spec.get("steps", [])))

# Example photos and the poster go through the same check; rejected ones are removed.
drop = 0
for i, st in enumerate(spec.get("steps", [])):
    im = st.get("image")
    if isinstance(im, dict) and im.get("src"):
        src = im["src"][7:] if im["src"].startswith("file://") else im["src"]
        probe = f"{work}/foot/i{i}.jpg"
        if not (as_jpeg(src, probe) and check_jpeg(probe)):
            st.pop("image", None); drop += 1
if spec.get("poster"):
    probe = f"{work}/foot/poster.jpg"
    if not (as_jpeg(spec["poster"][7:] if spec["poster"].startswith("file://") else spec["poster"], probe) and check_jpeg(probe)):
        spec.pop("poster", None); drop += 1
print("pictures dropped", drop)
if credits: spec["footageCredit"] = "Video: " + ", ".join(credits) + " (Dailymotion)"
json.dump(spec, open(p, "w"))
