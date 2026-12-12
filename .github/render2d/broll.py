# Licensing: only items with an explicit public-domain / CC licence (no NC/ND); the credit is
# stored per step (st.bgv.credit) for the YouTube description.
# Moving backgrounds (b-roll): real footage about the video's subject behind every scene,
# instead of a flat colour. Searches Internet Archive (no key needed), downloads a couple of
# videos, and cuts a different stretch for each scene into frames (st.bgv = {dir, fps, count}).
# Usage: python broll.py WORKDIR [query]   (edits work/scene.json in place)
import json, os, re, subprocess, sys, urllib.parse, urllib.request, pathlib

work = sys.argv[1]; p = f"{work}/scene.json"; spec = json.load(open(p))
tl = json.load(open(f"{work}/timeline.json"))
UA = {"User-Agent": "NORS-video-renderer/1.0 (educational explainer videos)"}
FPS = 30


def getj(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
        return json.loads(r.read())


def subject():
    if len(sys.argv) > 2: return sys.argv[2]
    q = spec.get("brollQuery") or spec.get("posterSubject") or ""
    # question/filler words are not a subject ("Kenapa Pohon Beringin..." -> "Pohon Beringin", not "Kenapa")
    stop = {"kenapa", "mengapa", "bagaimana", "apa", "apakah", "siapa", "satu", "ternyata", "fakta", "inilah", "begini", "rahasia", "baru", "bisa", "cara", "ini", "itu", "yang", "dari", "dengan", "lebih", "tidak", "tak", "punya", "jadi", "the", "why", "how", "what"}
    words = [w for w in re.findall(r"[A-Za-z0-9]+", q) if len(w) > 3 and w[0].isupper() and w.lower() not in stop]
    # generic nouns ("Pohon", "Danau", "Betina") are not the subject: take the specific name
    generic = {"pohon", "mata", "anak", "danau", "gunung", "bunga", "betina", "jantan", "pulau", "hewan", "burung", "ikan", "kota", "terbesar", "terkecil", "tertinggi", "lahir", "muncul", "ganti", "warna", "dunia", "daun", "indonesia", "manusia", "tubuh", "otak"}
    specific = [w for w in words if w.lower() not in generic]
    return (specific or words or [q.split(" ")[0]])[0]


def OK_LIC(u):
    u = (u or "").lower()
    return ("publicdomain" in u or "creativecommons.org" in u) and "-nc" not in u and "-nd" not in u


def search(q):
    url = "https://archive.org/advancedsearch.php?" + urllib.parse.urlencode(
        {"q": f"({q}) AND mediatype:movies AND (licenseurl:*publicdomain* OR licenseurl:*creativecommons.org*)",
         "fl[]": ["identifier", "title", "licenseurl", "creator"], "rows": 25, "output": "json"}, doseq=True)
    # only footage with an explicit free licence (public domain / Creative Commons, no -NC/-ND for resale)
    docs = [d for d in getj(url)["response"]["docs"] if OK_LIC(d.get("licenseurl", ""))
            # re-uploads of YouTube vlogs carry people, talking and burned-in subtitles: not b-roll
            and not d["identifier"].lower().startswith("youtube-") and not re.search(r"vlog|podcast|interview|wawancara|subtitle", (d.get("title") or ""), re.I)]
    # prefer documentaries / aerial / travel uploads over hour-long TV recordings
    def score(d):
        t = (d.get("title") or "").lower()
        return (("aerial" in t or "drone" in t or "4k" in t) * 3 + ("treasures" in t or "documentary" in t or "travel" in t) * 2
                - (re.match(r"^(metrotv|tvrin|beritartm|kompastv)", d["identifier"].lower()) is not None) * 5)
    # the footage must be about the subject: its title has to name it
    # the most specific word ("Pohon Beringin" -> "beringin") must be in the title
    key = [w.lower() for w in re.findall(r"[A-Za-z]+", q) if len(w) > 3][:1]
    docs = [d for d in docs if all(k in (d.get("title") or "").lower() for k in key)]
    return sorted(docs, key=score, reverse=True)


def mp4_of(ident):
    m = getj(f"https://archive.org/metadata/{ident}")
    files = [f for f in m.get("files", []) if f["name"].lower().endswith(".mp4") and 1e6 < int(f.get("size", 0) or 0) < 4e8]
    if not files: return None
    f = sorted(files, key=lambda f: int(f.get("size", 0)))[-1]
    return f"https://{m['server']}{m['dir']}/{urllib.parse.quote(f['name'])}"


def dur(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True).stdout
    return float(out.strip() or 0)


if all(st.get("bgv") for st in spec["steps"]):
    print("b-roll: every scene has its own footage"); sys.exit(0)
q = subject(); print("b-roll: searching")
os.makedirs(f"{work}/broll", exist_ok=True)
clips = []
for d in search(q)[:8]:
    if len(clips) >= 3: break
    try:
        url = mp4_of(d["identifier"])
        if not url: continue
        dest = f"{work}/broll/c{len(clips)}.mp4"
        subprocess.run(["curl", "-sSL", "--fail", "-m", "600", "-A", UA["User-Agent"], "-o", dest, url], check=True)
        L = dur(dest)
        lic = d.get("licenseurl", ""); who = d.get("creator") or ""
        who = who[0] if isinstance(who, list) else who
        if L > 20: clips.append((dest, L, f'{d.get("title", d["identifier"])}{" / " + who if who else ""} ({lic})')); print("clip ok", round(L))
    except Exception as e:
        print("clip failed", type(e).__name__)
if not clips:
    print("no b-roll found"); sys.exit(0)

n = 0
for i, st in enumerate(spec["steps"]):
    if st.get("bgv"): continue  # scene already has its own matching footage (footage.py)
    c, L, title = clips[i % len(clips)]
    seg = tl["steps"][i]["dur"] + 0.4
    # spread scenes over the middle 80% of the clip (skip intros, logos and end credits)
    k = (i // len(clips)) / max(1, (len(spec["steps"]) + len(clips) - 1) // len(clips))
    start = L * 0.3 + (L * 0.62 - seg) * k
    d = f"{work}/broll/s{i}"; os.makedirs(d, exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{max(0, start):.2f}", "-i", c, "-t", f"{seg:.2f}",
                    "-vf", f"fps={FPS},scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,eq=saturation=1.08",
                    "-q:v", "4", f"{d}/f_%04d.jpg"], check=True)
    files = sorted(os.listdir(d))
    for j, f in enumerate(files): os.rename(f"{d}/{f}", f"{d}/g_{j:04d}.jpg")
    for j in range(len(files)): os.rename(f"{d}/g_{j:04d}.jpg", f"{d}/f_{j:04d}.jpg")
    if files:
        st["bgv"] = {"dir": pathlib.Path(d).resolve().as_uri(), "fps": FPS, "count": len(files), "credit": title[:160] + " / Internet Archive"}; n += 1
spec["brollSubject"] = q
spec["brollCredit"] = "Footage: " + "; ".join(t[:120] for _, _, t in clips) + " via Internet Archive"
json.dump(spec, open(p, "w"))
print("b-roll scenes", n)
