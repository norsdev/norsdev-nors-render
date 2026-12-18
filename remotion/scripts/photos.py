"""Real photos for the Remotion renderer: Wikipedia / Wikimedia Commons only, free licences only.

For a step that names a real subject ("image": {"wiki": "<English Wikipedia article>"}) and has no
footage yet, the lead photo of that article is used. It is accepted only when Commons says its
licence is CC0, public domain, CC BY or CC BY-SA, and it is big enough: a photo at least 1500 px
tall is cropped to 9:16 ("full"), a smaller one at least 1000 px wide is shown in a frame
("window"). The renderer gives every photo its own camera move (push, drift, pull-back).
Steps that carry data, diagrams or lists keep their designed graphic. At most 6 photos.
Public repo: the log shows step numbers and counts only (no titles, queries or URLs).
Usage: python3 photos.py WORKDIR PUBLIC_JOB_DIR   -> updates WORKDIR/footage.json, appends WORKDIR/credits.txt
"""
import html, json, os, re, subprocess, sys, time, urllib.parse, urllib.request

work, job = sys.argv[1], sys.argv[2]
scene = json.load(open(f"{work}/scene.json"))
fpath = f"{work}/footage.json"
out = json.load(open(fpath)) if os.path.exists(fpath) else {}
UA = "NORS-render/1.0 (educational short videos; photo credits kept)"
T0, BUDGET, LIMIT = time.time(), 240, 6
DATA_KEYS = ("number", "big", "compare", "flow", "uicard", "notebook", "schematic", "hourglass", "quiz", "wipe", "rank", "list", "bars")
DATA_COMPS = ("number", "bars", "list", "rank", "quiz", "wipe")
OK_LICENSE = re.compile(r"^(cc0|public domain|pd\b|cc[ -]by(?![ -]?(nc|nd))|cc[ -]by-sa)", re.I)


def get(url, binary=False, tries=4):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=40) as r:
                data = r.read()
                return data if binary else json.loads(data)
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and k < tries - 1:
                time.sleep(3 * (k + 1))
                continue
            raise
    return None


def is_data(st):
    return any(st.get(k) for k in DATA_KEYS) or str(st.get("comp") or "") in DATA_COMPS


def find(title):
    """(url, width, height, credit) of the article's lead photo, or None."""
    t = urllib.parse.quote(title.replace(" ", "_"), safe="")
    s = get(f"https://en.wikipedia.org/api/rest_v1/page/summary/{t}?redirect=true")
    img = (s or {}).get("originalimage") or {}
    url = (img.get("source") or "").split("?")[0]
    if not url or not re.search(r"\.(jpe?g|png|webp)$", url, re.I):
        return None
    name = urllib.parse.unquote(url.rsplit("/", 1)[-1])
    q = urllib.parse.urlencode({"action": "query", "titles": "File:" + name, "prop": "imageinfo", "iiprop": "extmetadata|size", "format": "json"})
    info = get("https://commons.wikimedia.org/w/api.php?" + q)
    page = next(iter(((info or {}).get("query") or {}).get("pages", {}).values()), {})
    ii = (page.get("imageinfo") or [{}])[0]
    meta = ii.get("extmetadata") or {}
    lic = (meta.get("LicenseShortName") or {}).get("value", "")
    if not OK_LICENSE.search(lic.strip()):
        return None
    artist = re.sub(r"<[^>]+>", "", html.unescape((meta.get("Artist") or {}).get("value", ""))).strip()[:80]
    return url, int(ii.get("width") or img.get("width") or 0), int(ii.get("height") or img.get("height") or 0), f"{name} - {artist or 'unknown'} - {lic} - via Wikimedia Commons"


def main():
    os.makedirs(f"{job}/foot", exist_ok=True)
    credits, added = [], 0
    for i, st in enumerate(scene.get("steps") or []):
        if added >= LIMIT or time.time() - T0 > BUDGET:
            break
        wiki = str((st.get("image") or {}).get("wiki") or "").strip()
        if not wiki or str(i) in out or is_data(st):
            continue
        try:
            hit = find(wiki[:120])
            if not hit:
                print("step", i, "no usable photo")
                continue
            url, w, h, credit = hit
            if h >= 1500:
                mode = "full"
            elif w >= 1000:
                mode = "window"
            else:
                print("step", i, "photo too small")
                continue
            raw = f"{work}/ph{i}.src"
            open(raw, "wb").write(get(url, binary=True))
            dst = f"{job}/foot/photo{i}.jpg"
            r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-vf", "scale='min(2400,iw)':-2", "-q:v", "3", dst], capture_output=True)
            if r.returncode != 0 or not os.path.exists(dst):
                print("step", i, "convert failed")
                continue
            out[str(i)] = {"src": f"job/foot/photo{i}.jpg", "kind": "image", "mode": mode, "dur": 8}
            credits.append(credit)
            added += 1
            print("step", i, "photo", mode)
        except Exception as e:
            print("step", i, "photo failed", type(e).__name__)
    json.dump(out, open(fpath, "w"))
    if credits:
        with open(f"{work}/credits.txt", "a") as f:
            f.write("\nPhotos:\n" + "\n".join(credits) + "\n")
    print("photos", added)


main()
