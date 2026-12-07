# Poster / thumbnail: Gemini "Nano Banana" paints one cinematic, eye-catching image
# for the video's topic (via NORS, no keys here). It becomes the full-bleed background
# of the hook scene (first 1-3 s) and therefore the video's cover/thumbnail frame.
# Usage: python poster.py WORKDIR   (env: NORS_APP_URL, NORS_TOKEN)
import pathlib
import json, os, sys, urllib.request

work = sys.argv[1]
p = f"{work}/scene.json"
scene = json.load(open(p))
steps = scene.get("steps") or []
if not steps:
    sys.exit(0)
APP = os.environ.get("NORS_APP_URL", "https://nors-command-center.vercel.app").rstrip("/")
hook = (steps[0].get("say") or "").strip()
subject = scene.get("posterSubject") or hook
prompt = (f"Eye-catching cinematic poster for a short educational video. Subject: {subject}. "
          "One clear hero subject, dramatic but natural lighting, rich detail, strong depth, vertical 9:16 composition, "
          "the top 40% and the centre kept calmer for a big title. Photorealistic or high-end 3D render.")
req = urllib.request.Request(APP + "/api/agent/image", data=json.dumps({"prompt": prompt[:1400], "style": "3d"}).encode(), method="POST",
                             headers={**({"authorization": "Bearer " + os.environ["NORS_TOKEN"]} if os.environ.get("NORS_TOKEN") else {}), "content-type": "application/json"})
try:
    with urllib.request.urlopen(req, timeout=110) as r:
        if "image" not in r.headers.get("content-type", ""):
            raise RuntimeError(r.read()[:200])
        os.makedirs(f"{work}/img", exist_ok=True)
        path = os.path.abspath(f"{work}/img/poster.png")
        open(path, "wb").write(r.read())
    scene["poster"] = pathlib.Path(path).resolve().as_uri()
    json.dump(scene, open(p, "w"))
    print("poster ok")
except Exception as e:
    print("poster skipped:", e)

