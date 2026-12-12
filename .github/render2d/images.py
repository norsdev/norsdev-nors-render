# Real example photos for the storyboard: each step with "image": {"query", "caption"}
# gets a commercially usable photo from several sources, not just one: Pexels and Pixabay
# (stock, when PEXELS_API_KEY / PIXABAY_API_KEY are set), Openverse (CC photos from
# Flickr, museums, archives; commercial licences only) and Wikimedia Commons / Wikipedia
# (best for a specific person, place or object). Saved locally with its credit line.
# Usage: python images.py WORKDIR   (edits work/scene.json in place)
import pathlib
import html, json, os, re, sys, urllib.error, urllib.parse, urllib.request

work = sys.argv[1]
p = f"{work}/scene.json"
scene = json.load(open(p))
os.makedirs(f"{work}/img", exist_ok=True)
UA = {"User-Agent": "NORS-video-renderer/1.0 (educational explainer videos)"}
# commercial-safe licences only: CC0 / public domain / CC BY / CC BY-SA (never NC or ND)
OK_RE = re.compile(r"^(cc0( 1\.0)?|public domain|pd|pdm|cc[ -]by( |-sa ?)?[0-9.]*( [a-z]{2,3})?)$", re.I)
class _Ok:
    def match(self, lic):
        l = (lic or "").strip()
        return bool(OK_RE.match(l)) and not re.search(r"\bnc\b|-nc|\bnd\b|-nd", l, re.I)
OK = _Ok()


def get(url, tries=3):
    import time
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or k == tries - 1: raise
            time.sleep(4 * (k + 1))  # polite back-off (Wikimedia rate limit)


def commons_info(filename):
    q = urllib.parse.urlencode({"action": "query", "format": "json", "titles": "File:" + filename, "prop": "imageinfo",
                                "iiprop": "url|size|extmetadata", "iiurlwidth": 1280})
    pages = json.loads(get("https://commons.wikimedia.org/w/api.php?" + q)).get("query", {}).get("pages", {})
    for pg in pages.values():
        ii = (pg.get("imageinfo") or [{}])[0]
        meta = ii.get("extmetadata") or {}
        lic = html.unescape(re.sub(r"<[^>]+>", "", (meta.get("LicenseShortName") or {}).get("value", ""))).strip()
        if OK.match(lic) and ii.get("thumburl") and ii.get("width", 0) >= 600:
            artist = html.unescape(re.sub(r"<[^>]+>", "", (meta.get("Artist") or {}).get("value", ""))).strip()[:40] or "Wikimedia Commons"
            return ii["thumburl"], f"Foto: {artist} · {lic} · Wikimedia Commons"
    return None, None


def wiki_lead(entity):
    # The lead photo of the Wikipedia article about the exact thing (most accurate match).
    for lang in ("en", "id"):
        q = urllib.parse.urlencode({"action": "query", "format": "json", "titles": entity, "redirects": 1, "prop": "pageimages", "piprop": "name"})
        pages = json.loads(get(f"https://{lang}.wikipedia.org/w/api.php?" + q)).get("query", {}).get("pages", {})
        for pg in pages.values():
            name = pg.get("pageimage")
            if name and not re.search(r"\.(svg|gif)$", name, re.I):
                url, credit = commons_info(name)
                if url:
                    return url, credit
    return None, None


def find(query):
    q = urllib.parse.urlencode({
        "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6, "gsrlimit": 12,
        "gsrsearch": f"filetype:bitmap {query}", "prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": 1280,
    })
    data = json.loads(get("https://commons.wikimedia.org/w/api.php?" + q))
    pages = sorted((data.get("query") or {}).get("pages", {}).values(), key=lambda x: x.get("index", 99))
    for pg in pages:
        ii = (pg.get("imageinfo") or [{}])[0]
        meta = ii.get("extmetadata") or {}
        lic = html.unescape(re.sub(r"<[^>]+>", "", (meta.get("LicenseShortName") or {}).get("value", ""))).strip()
        if not OK.match(lic) or ii.get("width", 0) < 700 or not ii.get("thumburl"):
            continue
        if re.search(r"\.(svg|gif|tif)", pg.get("title", ""), re.I):
            continue
        artist = html.unescape(re.sub(r"<[^>]+>", "", (meta.get("Artist") or {}).get("value", ""))).strip()[:40] or "Wikimedia Commons"
        return ii["thumburl"], f"Foto: {artist} · {lic} · Wikimedia Commons"
    return None, None


def getj(url, headers=None):
    with urllib.request.urlopen(urllib.request.Request(url, headers={**UA, **(headers or {})}), timeout=30) as r:
        return json.loads(r.read())


STOP = {"yang", "dengan", "dari", "untuk", "dalam", "pada", "atau", "this", "that", "with", "from", "photo", "foto", "gambar", "close", "view"}
def rel(query, text):
    """Stock search returns loose matches (a rocket for "komodo"): keep a photo only if its own
    description names at least one word of the query."""
    words = [w for w in re.findall(r"[a-z]+", (query or "").lower()) if len(w) > 3 and w not in STOP]
    t = (text or "").lower()
    return not words or any(w in t for w in words)


def pexels(query):
    key = os.environ.get("PEXELS_API_KEY")
    if not key: return None, None
    d = getj("https://api.pexels.com/v1/search?" + urllib.parse.urlencode({"query": query, "per_page": 5, "orientation": "portrait"}), {"Authorization": key})
    for ph in d.get("photos", []):
        if not rel(query, (ph.get("alt") or "") + " " + (ph.get("url") or "").replace("-", " ")): continue
        return ph["src"]["large2x"], f"Foto: {ph.get('photographer', 'Pexels')[:40]} · Pexels"
    return None, None


def pixabay(query):
    key = os.environ.get("PIXABAY_API_KEY")
    if not key: return None, None
    d = getj("https://pixabay.com/api/?" + urllib.parse.urlencode({"key": key, "q": query[:100], "image_type": "photo", "per_page": 5, "safesearch": "true"}))
    for h in d.get("hits", []):
        if not rel(query, h.get("tags", "")): continue
        return h.get("largeImageURL") or h["webformatURL"], f"Foto: {h.get('user', 'Pixabay')[:40]} · Pixabay"
    return None, None


OV_THUMB = {}
def openverse(query):
    d = getj("https://api.openverse.org/v1/images/?" + urllib.parse.urlencode({"q": query, "license_type": "commercial", "page_size": 8, "mature": "false"}))
    for r in d.get("results", []):
        if (r.get("width") or 0) >= 900 and r.get("url") and rel(query, " ".join([r.get("title") or ""] + [t.get("name", "") for t in (r.get("tags") or [])])):
            lic = f"CC {r.get('license', '').upper()} {r.get('license_version') or ''}".strip().replace("CC CC0", "CC0").replace("CC PDM", "Public domain")
            OV_THUMB[r["url"]] = r.get("thumbnail")
            return r["url"], f"Foto: {(r.get('creator') or r.get('source') or 'Openverse')[:40]} · {lic} · {r.get('source', 'Openverse')}"
    return None, None


def unsplash(query):
    key = os.environ.get("UNSPLASH_ACCESS_KEY")
    if not key: return None, None
    d = getj("https://api.unsplash.com/search/photos?" + urllib.parse.urlencode({"query": query, "per_page": 5, "orientation": "portrait"}), {"Authorization": "Client-ID " + key})
    for r in d.get("results", []):
        if not rel(query, " ".join(filter(None, [r.get("alt_description"), r.get("description")]))): continue
        return r["urls"]["regular"], f"Foto: {r['user']['name'][:40]} · Unsplash"
    return None, None


def met(query):  # The Met Open Access (CC0)
    d = getj("https://collectionapi.metmuseum.org/public/collection/v1/search?" + urllib.parse.urlencode({"q": query, "hasImages": "true"}))
    for oid in (d.get("objectIDs") or [])[:6]:
        o = getj(f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{oid}")
        if o.get("isPublicDomain") and o.get("primaryImage"):
            return o["primaryImage"], f"Foto: {o.get('title', '')[:30]} · CC0 · The Met"
    return None, None


def aic(query):  # Art Institute of Chicago (public domain works, IIIF)
    d = getj("https://api.artic.edu/api/v1/artworks/search?" + urllib.parse.urlencode({"q": query, "limit": 8, "fields": "id,title,image_id,is_public_domain"}))
    base = (d.get("config") or {}).get("iiif_url", "https://www.artic.edu/iiif/2")
    for r in d.get("data", []):
        if r.get("is_public_domain") and r.get("image_id"):
            return f"{base}/{r['image_id']}/full/1080,/0/default.jpg", f"Foto: {r.get('title', '')[:30]} · Public domain · Art Institute of Chicago"
    return None, None


def cleveland(query):  # Cleveland Museum of Art Open Access (CC0)
    d = getj("https://openaccess-api.clevelandart.org/api/artworks/?" + urllib.parse.urlencode({"q": query, "has_image": 1, "cc0": 1, "limit": 5}))
    for r in d.get("data", []):
        web = ((r.get("images") or {}).get("web") or {}).get("url")
        if web: return web, f"Foto: {r.get('title', '')[:30]} · CC0 · Cleveland Museum of Art"
    return None, None


def loc(query):  # Library of Congress (items marked free to use)
    d = getj("https://www.loc.gov/photos/?" + urllib.parse.urlencode({"q": query, "fo": "json", "c": 10}))
    for r in d.get("results", []):
        rights = " ".join(r.get("rights_advisory") or []) if isinstance(r.get("rights_advisory"), list) else str(r.get("rights_advisory", ""))
        imgs = r.get("image_url") or []
        if imgs and re.search(r"no known restrictions|public domain", rights, re.I):
            return imgs[-1].split("#")[0], f"Foto: {r.get('title', '')[:30]} · Public domain · Library of Congress"
    return None, None


SPACE = re.compile(r"planet|bulan|moon|mars|nasa|roket|rocket|galaksi|galaxy|bintang|star|astronaut|satelit|satellite|orbit|gerhana|eclipse|antariksa|luar angkasa|space", re.I)
def nasa(query):  # NASA Image Library (generally public domain)
    if not SPACE.search(query): return None, None
    d = getj("https://images-api.nasa.gov/search?" + urllib.parse.urlencode({"q": query, "media_type": "image"}))
    for it in (d.get("collection") or {}).get("items", [])[:5]:
        for l in it.get("links", []):
            if l.get("href"): return l["href"], "Foto: NASA"
    return None, None


ART = re.compile(r"lukisan|painting|potret|portrait|abad|century|kuno|ancient|sejarah|history|arca|statue|peta lama|old map|museum|artefak|artifact|raja|king|kerajaan|kolonial|colonial", re.I)
def pick(i, im):
    """Allowed sources only (licensing): Wikipedia lead photo / Wikimedia Commons (CC0, PD, CC BY,
    CC BY-SA with attribution), Pexels and Pixabay (free commercial licences)."""
    q = im.get("query") or im.get("wiki")
    if im.get("wiki"):
        try:
            url, credit = wiki_lead(im["wiki"])
            if url: yield url, credit
        except Exception as e: print("wikipedia failed", type(e).__name__)
    stock = [pexels, pixabay]
    if i % 2: stock.reverse()
    for f in stock + [find]:
        try:
            url, credit = f(q)
            if url: yield url, credit
        except Exception as e: print(f.__name__, "failed", type(e).__name__)

n = 0
V2 = scene.get("renderer") == "v2"
for i, st in enumerate(scene.get("steps", [])):
    im = st.get("image")
    # v2 fallback ladder: every step gets a licensed still for when its footage is missing
    if V2 and not isinstance(im, dict) and st.get("footageQuery"):
        im = st["image"] = {"query": str(st["footageQuery"])[:100], "fallback": True}
    if not isinstance(im, dict) or not (im.get("query") or im.get("wiki") or im.get("url")):
        continue
    # Product videos: the Owner's own product photo (NORS Blob storage only), no credit line.
    if im.get("url"):
        try:
            # NORS Blob photos, or the product's own photo on Shopee's image server
            if not re.match(r"^https://([a-z0-9.-]+\.blob\.vercel-storage\.com|down-id\.img\.susercontent\.com)/", im["url"]):
                raise ValueError("not a NORS photo")
            path = os.path.abspath(f"{work}/img/s{i}.jpg")
            open(path, "wb").write(get(im["url"]))
            im["src"], im["credit"] = pathlib.Path(path).resolve().as_uri(), ""
            n += 1
        except Exception as e:
            print("product photo failed", type(e).__name__); st.pop("image", None)
        continue
    try:
        path = os.path.abspath(f"{work}/img/s{i}.jpg"); done = False
        for url, credit in pick(i, im):
            try:
                data = get(url)
                if len(data) < 20000: continue  # too small / error page
                open(path, "wb").write(data); done = True; break
            except Exception as e: print("download failed", type(e).__name__)
        if not done:
            print("scene", i, "no free photo"); st.pop("image"); continue
        im["src"], im["credit"] = pathlib.Path(path).resolve().as_uri(), credit
        print("photo", i)
        n += 1
    except Exception as e:
        print("image failed", i, type(e).__name__); st.pop("image", None)
json.dump(scene, open(p, "w"))
print("photos", n)
