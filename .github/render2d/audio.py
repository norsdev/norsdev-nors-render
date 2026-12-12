# Builds the full soundtrack for a NORS video: a soft music bed +
# synthesized sound effects (whoosh on scene change, pop on cards/numbers)
# mixed under the narration, with the music ducked while the narrator talks.
# Everything is generated with ffmpeg — no external audio, no licensing.
# Usage: python audio.py WORKDIR   (needs work/narration.wav, work/timeline.json, work/scene.json)
import json, os, subprocess, sys

work = sys.argv[1]
SR = 48000


def ff(args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True)


def dur_of(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True)
    return float(out.stdout.strip())


tl = json.load(open(f"{work}/timeline.json"))
scene = json.load(open(f"{work}/scene.json"))
steps = scene.get("steps", [])
narration = f"{work}/narration.wav"
total = max(dur_of(narration), tl.get("total", 0)) + 0.4

# ── 1. Music bed: a different mood, key and tempo for every video (seeded by its title) ──
import hashlib, random
rng = random.Random(int(hashlib.md5((scene.get("title") or str(steps)[:200]).encode()).hexdigest()[:8], 16))
tones = " ".join(str(st.get("tone", "")) for st in steps)
MOODS = {
  "lofi":      dict(prog=[(0,3,7),(-4,0,3),(3,7,10),(-2,2,5)], bar=4.0, wave="pad",  af="tremolo=f=0.18:d=0.25,lowpass=f=2200,aecho=0.8:0.85:60:0.3"),
  "cinematic": dict(prog=[(0,3,7),(-4,0,3),(-7,-3,0),(-2,2,5)], bar=5.0, wave="pad",  af="lowpass=f=1600,aecho=0.8:0.9:120|240:0.35|0.25"),
  "upbeat":    dict(prog=[(0,4,7),(5,9,12),(-3,0,4),(7,11,14)], bar=2.0, wave="arp",  af="highpass=f=120,aecho=0.7:0.6:180:0.25"),
  "tech":      dict(prog=[(0,3,7),(0,3,8),(0,5,8),(-2,3,7)],   bar=2.0, wave="pulse",af="lowpass=f=3000,aecho=0.6:0.5:125:0.3"),
  "ambient":   dict(prog=[(0,7,14),(-5,2,9),(-3,4,11),(2,9,16)],bar=6.0, wave="pad",  af="lowpass=f=1300,aecho=0.8:0.9:300|600:0.4|0.3"),
  "mystery":   dict(prog=[(0,3,6),(-1,3,6),(0,3,7),(1,4,8)],   bar=4.0, wave="pad",  af="lowpass=f=1500,tremolo=f=0.3:d=0.3,aecho=0.8:0.9:200:0.35"),
}
pool = list(MOODS)
if "kaget" in tones or "semangat" in tones: pool += ["upbeat", "tech", "cinematic"]
if "penasaran" in tones or "serius" in tones: pool += ["mystery", "cinematic", "ambient"]
mood_name = rng.choice(pool); M = MOODS[mood_name]
root = 110.0 * 2 ** (rng.randint(-3, 5) / 12)
bar = M["bar"] * rng.choice([0.85, 1.0, 1.15])
print("music:", mood_name, round(root, 1), "Hz", bar, "s/bar")
def hz(n): return root * 2 ** (n / 12)
music = f"{work}/music.wav"
music_ok = False
import urllib.request, urllib.parse
OK_HOSTS = ("cdn.pixabay.com", "pixabay.com", "cdn.freesound.org", "freesound.org")
def fetch_audio(url, dest):
    host = url.split("/")[2] if url.startswith("https://") else ""
    if not any(host == h or host.endswith("." + h) for h in OK_HOSTS): raise ValueError("host not allowed: " + host)
    raw = dest + ".src"
    urllib.request.urlretrieve(url, raw)
    ff(["-i", raw, "-ar", str(SR), "-ac", "2", dest])
picked = scene.get("audio") or {}
try:
    if (picked.get("music") or {}).get("url"):
        fetch_audio(picked["music"]["url"], music); music_ok = True
        print("music: picked", picked["music"].get("title", ""), picked["music"]["url"])
except Exception as e:
    print("picked music failed, synth instead:", e)
# Real music (Owner: the synth bed sounded cheap and the same everywhere). Kevin MacLeod
# (incompetech.com), CC BY 4.0; the credit goes into the YouTube description via the callback.
LIB = {
  "tense":  ["Investigations", "Hidden Agenda", "Crypto", "Unanswered Questions", "Lightless Dawn", "Mistake the Getaway", "Volatile Reaction", "Movement Proposition", "Cipher", "Ouroboros", "Impact Prelude", "Impact Moderato", "Clash Defiant", "Five Armies", "Heroic Age"],
  "upbeat": ["Funky Chunk", "Pixelland", "Sneaky Snitch", "Life of Riley", "Fluffing a Duck", "Monkeys Spinning Monkeys", "Local Forecast", "Galactic Rap", "Hep Cats", "Brightly Fancy", "Easy Lemon", "Rollin at 5", "Hyperfun", "Severe Tire Damage", "On the Ground"],
  "calm":   ["Wallpaper", "Inspired", "Carefree", "Daily Beetle", "Dreamer", "Peaceful Desolation", "Healing", "Airport Lounge", "Bossa Antigua", "Gymnopedie No 1", "Meditation Impromptu 01"],
}
if not music_ok:
    cat = str(scene.get("category") or "")
    moods = ["tense", "tense", "upbeat"] if ("Berita" in cat or "serius" in tones or "kaget" in tones) else ["upbeat", "calm", "tense"] if "semangat" in tones else ["calm", "upbeat", "tense"]
    seen, order = set(), []
    for m in moods:  # first-choice mood first, but other moods stay reachable
        for t in rng.sample(LIB[m], 4):
            if t not in seen: seen.add(t); order.append(t)
    for name in order[:8]:
        try:
            raw = f"{work}/_lib.mp3"
            req = urllib.request.Request("https://incompetech.com/music/royalty-free/mp3-royaltyfree/" + urllib.parse.quote(name) + ".mp3", headers={"User-Agent": "NORS-render/1.0 (+https://norscorp.com)"})
            with urllib.request.urlopen(req, timeout=30) as r, open(raw, "wb") as f: f.write(r.read())
            start = rng.choice([0, 0, 8, 15])
            ff(["-ss", str(start), "-i", raw, "-ar", str(SR), "-ac", "2", music])
            music_ok = True
            open(f"{work}/music_credit.txt", "w").write(f'"{name}" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License http://creativecommons.org/licenses/by/4.0/')
            print("music: library", name)
            break
        except Exception as e:
            print("music track skipped:", type(e).__name__)
try:
    if music_ok: raise StopIteration
    if os.environ.get("NO_SYNTH_MUSIC", "1") == "1" and os.environ.get("CODE") != "SAMPLE": raise StopIteration  # no cheap synth bed
    segs = []
    for i, ch in enumerate(M["prog"]):
        seg = f"{work}/_ch{i}.wav"
        a, b, c = (hz(n) for n in ch)
        if M["wave"] == "arp":      # plucked arpeggio, 8 notes per bar
            step = bar / 8; notes = [a, b, c, b * 2, c, b, a * 2, c]
            note = "+".join(f"0.16*sin(2*PI*{f}*t)*exp(-6*(t-{k*step}))*between(t,{k*step},{(k+1)*step})" for k, f in enumerate(notes))
            expr = note + f"+0.06*sin(2*PI*{a/2}*t)"
        elif M["wave"] == "pulse":  # soft synth pulse + kick on the beat
            beat = bar / 4
            expr = (f"(0.09*sin(2*PI*{a}*t)+0.07*sin(2*PI*{b}*t)+0.06*sin(2*PI*{c}*t))*(0.6+0.4*sin(2*PI*t*{8/bar}))"
                    f"+0.5*sin(2*PI*(60-30*mod(t,{beat}))*mod(t,{beat}))*exp(-14*mod(t,{beat}))")
        else:
            expr = f"0.13*sin(2*PI*{a}*t)+0.10*sin(2*PI*{b}*t)+0.08*sin(2*PI*{c}*t)+0.05*sin(2*PI*{a/2}*t)"
        ff(["-f", "lavfi", "-i", f"aevalsrc={expr.replace(',', chr(92) + ',')}:s={SR}:d={bar}", seg])
        segs.append(seg)
    with open(f"{work}/_chlist.txt", "w") as f:
        for seg in segs:
            f.write(f"file '{os.path.abspath(seg)}'\n")
    ff(["-f", "concat", "-safe", "0", "-i", f"{work}/_chlist.txt", "-af", M["af"] + ",volume=0.9", music])
    music_ok = True
except StopIteration:
    pass
except Exception as e:
    print("music gen failed:", e)

inputs, filters, mixlabels = [], [], []
idx = 0

if music_ok:
    loops = int(total / (bar * 4)) + 1
    inputs += ["-stream_loop", str(loops), "-i", music]
    filters.append(f"[{idx}:a]atrim=0:{total},afade=t=in:d=1.5,afade=t=out:st={total-1.5}:d=1.5,volume=0.10[music]")
    idx += 1

# narration input
inputs += ["-i", narration]
nar_idx = idx
idx += 1

# ── 2. SFX: whoosh at each scene start, pop when a card/number appears ──
def sfx_whoosh(path, v=0):
    color, d, hp, lp = [("pink", 0.5, 300, 4000), ("white", 0.35, 900, 7000), ("brown", 0.7, 120, 1800), ("pink", 0.45, 500, 9000)][v % 4]
    ff(["-f", "lavfi", "-i", f"anoisesrc=d={d}:c={color}:a=0.6:r={SR}",
        "-af", f"highpass=f={hp},lowpass=f={lp},afade=t=in:d={d/2},afade=t=out:st={d/2}:d={d/2},volume=0.5", path])

def sfx_cue(path, v=0):
    # small UI sounds: pop, click, glass tick, soft blip
    f, d, fade = [(720, 0.12, 0.1), (2400, 0.04, 0.03), (1760, 0.25, 0.22), (520, 0.18, 0.15)][v % 4]
    ff(["-f", "lavfi", "-i", f"sine=frequency={f}:duration={d}:sample_rate={SR}",
        "-af", f"afade=t=out:st=0.01:d={fade},volume=0.42", path])

def sfx_pop(path):
    ff(["-f", "lavfi", "-i", f"sine=frequency=720:duration=0.12:sample_rate={SR}",
        "-af", "afade=t=out:st=0.02:d=0.1,volume=0.45", path])

def sfx_ding(path):
    ff(["-f", "lavfi", "-i", f"sine=frequency=1200:duration=0.5:sample_rate={SR}",
        "-af", "afade=t=out:st=0.05:d=0.45,volume=0.4", path])

def sfx_riser(path):
    # 0.6 s rising tone into the reveal
    ff(["-f", "lavfi", "-i", f"aevalsrc=0.25*sin(2*PI*(220+900*t*t)*t)*(t/0.6):s={SR}:d=0.6",
        "-af", "highpass=f=180,afade=t=out:st=0.55:d=0.05,volume=0.55", path])

def sfx_thump(path):
    # deep bass hit when the big number lands
    ff(["-f", "lavfi", "-i", f"aevalsrc=0.9*sin(2*PI*(95-50*t)*t)*exp(-7*t):s={SR}:d=0.45",
        "-af", "lowpass=f=220,volume=0.9", path])

whoosh, pop, ding = f"{work}/_wh.wav", f"{work}/_pop.wav", f"{work}/_ding.wav"
riser, thump = f"{work}/_rise.wav", f"{work}/_thump.wav"
try:
    whooshes, cues = [], []
    for v in range(4):
        w, c = f"{work}/_wh{v}.wav", f"{work}/_cue{v}.wav"; sfx_whoosh(w, v); sfx_cue(c, v); whooshes.append(w); cues.append(c)
    pal_w = rng.sample(whooshes, 2); pal_c = rng.sample(cues, 2)   # this video's own sound palette
    sfx_whoosh(whoosh); sfx_pop(pop); sfx_ding(ding); sfx_riser(riser); sfx_thump(thump); sfx_ok = True
except Exception as e:
    print("sfx gen failed:", e); sfx_ok = False

step_sfx = {}
for k, x in enumerate(picked.get("sfx") or []):
    try:
        dst = f"{work}/_pick{k}.wav"; fetch_audio(x["url"], dst); step_sfx[int(x["step"])] = dst
    except Exception as e:
        print("picked sfx failed:", e)
sfx_labels = []
if sfx_ok:
    for i, (st, tm) in enumerate(zip(steps, tl["steps"])):
        t = tm["start"]
        if i in step_sfx:  # sound the AI picked for this scene
            ms = int(max(0, t - 0.1) * 1000)
            inputs += ["-i", step_sfx[i]]
            filters.append(f"[{idx}:a]volume=0.6,adelay={ms}|{ms}[s{idx}]"); sfx_labels.append(f"[s{idx}]"); idx += 1
        elif i > 0:  # whoosh on every scene change
            ms = int(max(0, t - 0.12) * 1000)
            inputs += ["-i", pal_w[0] if rng.random() < 0.7 else pal_w[1]]
            filters.append(f"[{idx}:a]adelay={ms}|{ms}[s{idx}]"); sfx_labels.append(f"[s{idx}]"); idx += 1
        # pop/ding shortly after start if this step reveals a card or a big number
        v2num = scene.get("renderer") == "v2" and any(ch.isdigit() for ch in str((st.get("number") or {}).get("value") or (st.get("big") or {}).get("text") or ""))
        if v2num:  # v2 number reveal: a single soft ding, low
            ms = int((t + 0.25) * 1000); inputs += ["-i", ding]
            filters.append(f"[{idx}:a]volume=0.45,adelay={ms}|{ms}[s{idx}]"); sfx_labels.append(f"[s{idx}]"); idx += 1
            continue
        if st.get("big"):
            # riser leads into the reveal, thump + ding when it lands
            for f, at in ((riser, max(0, t + 0.42 - 0.6)), (thump, t + 0.42), (ding, t + 0.5)):
                ms = int(at * 1000)
                inputs += ["-i", f]
                filters.append(f"[{idx}:a]adelay={ms}|{ms}[s{idx}]"); sfx_labels.append(f"[s{idx}]"); idx += 1
            continue
        cue = rng.choice(pal_c) if (st.get("card") or st.get("uicard") or st.get("compare") or st.get("schematic") or st.get("flow")) else None
        if cue:
            ms = int((t + 0.45) * 1000)
            inputs += ["-i", cue]
            filters.append(f"[{idx}:a]adelay={ms}|{ms}[s{idx}]"); sfx_labels.append(f"[s{idx}]"); idx += 1

# ── 3. Mix: duck the music under the narration, add SFX on top ──
out = f"{work}/soundtrack.wav"
try:
    if music_ok:
        # sidechain: narration controls the music's volume
        filters.append(f"[music][{nar_idx}:a]sidechaincompress=threshold=0.02:ratio=14:attack=10:release=350[duck]")
        premix = "[duck]" + "".join(sfx_labels) + f"[{nar_idx}:a]"
        n = 2 + len(sfx_labels)
    else:
        premix = "".join(sfx_labels) + f"[{nar_idx}:a]"
        n = 1 + len(sfx_labels)
    filters.append(f"{premix}amix=inputs={n}:duration=longest:normalize=0,alimiter=limit=0.95,loudnorm=I=-14:TP=-1.5[out]")
    ff([*inputs, "-filter_complex", ";".join(filters), "-map", "[out]", "-ar", str(SR), "-ac", "2", out])
    print("soundtrack built:", dur_of(out), "s")
except Exception as e:
    print("mix failed, using narration only:", e)
    ff(["-i", narration, "-ar", str(SR), "-ac", "2", out])
