# Renders a video's Blender shots (scene.blender: a Python script using norsbpy) frame by frame,
# then points every storyboard step at its frames (st.s3d), like scene3d.mjs does for three.js.
# blender -b -P blender_run.py -- work/scene.json work/timeline.json work/s3d 24 [--only 0,3] [--at 0.5]
import json, os, sys, pathlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
args = sys.argv[sys.argv.index("--") + 1:]
scene_path, tl_path, out, fps = args[0], args[1], args[2], int(args[3]) if len(args) > 3 else 24
only = at = None
if "--only" in args: only = {int(x) for x in args[args.index("--only") + 1].split(",")}
if "--at" in args: at = float(args[args.index("--at") + 1])
spec = json.load(open(scene_path))
code = spec.get("blender")
if not code and os.environ.get("NORS_BLENDER_FILE"): code = open(os.environ["NORS_BLENDER_FILE"]).read()
if not code: print("no blender shots"); sys.exit(0)
ns = {"__name__": "nors_shots"}
exec(compile(code, "shots.py", "exec"), ns)
import norsbpy
norsbpy.run(ns["SHOTS"], scene_path, tl_path, out, fps, only, at)
if only is None and at is None:
    tl = json.load(open(tl_path))
    for i, st in enumerate(spec["steps"]):
        d = os.path.join(out, "s%d" % i)
        n = len([f for f in os.listdir(d) if f.endswith(".jpg")]) if os.path.isdir(d) else 0
        if n: st["s3d"] = {"dir": pathlib.Path(d).resolve().as_uri(), "fps": fps, "count": n}
        st.pop("scene3d", None)
    spec.pop("full3d", None); spec.pop("blender", None)
    json.dump(spec, open(scene_path, "w"))
    print("blender shots done")
