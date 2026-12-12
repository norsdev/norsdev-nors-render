"""Music bed for the Remotion renderer: Kevin MacLeod (incompetech.com), CC BY 4.0.
Same library and mood rules as audio.py; the credit is written to WORKDIR/music_credit.txt
(goes to the video description), never to the public log.
Usage: python3 music.py WORKDIR PUBLIC_JOB_DIR   -> PUBLIC_JOB_DIR/music.m4a (if a track was fetched)
"""
import hashlib, json, random, subprocess, sys, urllib.parse, urllib.request

work, job = sys.argv[1], sys.argv[2]
scene = json.load(open(f"{work}/scene.json"))
steps = scene.get("steps") or []
rng = random.Random(int(hashlib.md5(str(scene.get("code") or scene.get("title") or "").encode()).hexdigest()[:8], 16))
tones = " ".join(str(s.get("tone", "")) for s in steps)
LIB = {
    "tense": ["Investigations", "Hidden Agenda", "Crypto", "Unanswered Questions", "Lightless Dawn", "Volatile Reaction", "Movement Proposition", "Cipher", "Impact Prelude", "Impact Moderato"],
    "upbeat": ["Funky Chunk", "Pixelland", "Sneaky Snitch", "Life of Riley", "Fluffing a Duck", "Monkeys Spinning Monkeys", "Local Forecast", "Hep Cats", "Brightly Fancy", "Easy Lemon", "Rollin at 5", "Hyperfun"],
    "calm": ["Wallpaper", "Inspired", "Carefree", "Daily Beetle", "Dreamer", "Airport Lounge", "Bossa Antigua", "Meditation Impromptu 01"],
}
cat = str(scene.get("category") or "")
moods = ["tense", "tense", "upbeat"] if ("Berita" in cat or "serius" in tones or "kaget" in tones) else ["upbeat", "calm", "tense"] if "semangat" in tones else ["calm", "upbeat", "tense"]
order, seen = [], set()
for m in moods:
    for t in rng.sample(LIB[m], 4):
        if t not in seen:
            seen.add(t)
            order.append(t)
for k, name in enumerate(order[:8]):
    try:
        raw = f"{work}/_m.mp3"
        req = urllib.request.Request("https://incompetech.com/music/royalty-free/mp3-royaltyfree/" + urllib.parse.quote(name) + ".mp3", headers={"User-Agent": "NORS-render/1.0"})
        with urllib.request.urlopen(req, timeout=30) as r, open(raw, "wb") as f:
            f.write(r.read())
        start = rng.choice([0, 0, 8, 15])
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(start), "-i", raw, "-ac", "2", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", f"{job}/music.m4a"], check=True, timeout=120)
        open(f"{work}/music_credit.txt", "w").write(f'"{name}" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License http://creativecommons.org/licenses/by/4.0/')
        print("music ok, try", k + 1)
        break
    except Exception as e:
        print("music try", k + 1, "skipped", type(e).__name__)
else:
    print("music none")
