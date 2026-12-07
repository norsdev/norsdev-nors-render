# NORS 3D explainer builder (Blender 4.2, run with: blender -b -P build_scene.py -- scene.json timeline.json outdir)
#
# The Visual department (Indra) writes a scene spec; this script turns it
# into an original animated 3D video: objects built from primitives with
# real materials, an orbiting camera that flies to what the narration talks
# about, parts that explode apart / highlight / hide, glowing flows along
# paths (e.g. hot and cold refrigerant), and labels that face the camera.
#
# scene.json:
# { "background": "#0d0f14", "parts": [{ "id", "label"?, "shape": box|cylinder|sphere|torus|cone|capsule|tube,
#     "size": [x,y,z], "pos": [x,y,z], "rot"?: [deg x,y,z], "color": "#hex",
#     "material"?: metal|plastic|glass|rubber|glow|matte, "group"? }],
#   "flows"?: [{ "id", "points": [[x,y,z],...], "color": "#hex", "radius"? }],
#   "steps": [{ "say", "focus"?: [ids|groups], "explode"?: 0..1, "highlight"?: [ids], "flows"?: [ids], "hide"?: [ids], "labels"?: [ids] }] }
# timeline.json: { "fps": 24, "steps": [{ "start": seconds, "dur": seconds }], "total": seconds }
import bpy, json, math, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
scene_spec = json.load(open(argv[0]))
timeline = json.load(open(argv[1]))
outdir = argv[2]
FPS = timeline.get("fps", 24)
W, H = (int(x) for x in timeline.get("size", [720, 1280]))

def hex_rgb(h, a=1.0):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return (*lin, a)

def frame(t):
    return int(round(t * FPS)) + 1

# ───────── clean scene ─────────
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.engine = "CYCLES"
scn.cycles.device = "CPU"
scn.cycles.samples = int(timeline.get("samples", 24))
scn.cycles.use_denoising = True
try:
    scn.cycles.denoiser = "OPENIMAGEDENOISE"
except Exception:
    pass
scn.cycles.max_bounces = 4
scn.render.resolution_x, scn.render.resolution_y = W, H
scn.render.fps = FPS
scn.render.image_settings.file_format = "PNG"
scn.render.filepath = outdir.rstrip("/") + "/f_"
scn.view_settings.view_transform = "AgX"
try:
    scn.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass
total = timeline["total"]
scn.frame_start, scn.frame_end = 1, frame(total)

# ───────── world + studio ─────────
world = bpy.data.worlds.new("W"); scn.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs[0].default_value = hex_rgb(scene_spec.get("background", "#0d0f14"))
bg.inputs[1].default_value = 0.6

def light(name, kind, loc, energy, color="#ffffff", size=3.0):
    d = bpy.data.lights.new(name, kind); d.energy = energy; d.color = hex_rgb(color)[:3]
    if kind == "AREA": d.size = size
    o = bpy.data.objects.new(name, d); o.location = loc; scn.collection.objects.link(o)
    o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o

light("key", "AREA", (4, -5, 6), 900, "#fff3e4", 4)
light("fill", "AREA", (-5, -3, 3), 300, "#cfe3ff", 5)
light("rim", "AREA", (0, 6, 5), 600, "#ffd7a8", 3)

# floor with soft reflection
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
floor = bpy.context.object
fm = bpy.data.materials.new("floor"); fm.use_nodes = True
fb = fm.node_tree.nodes["Principled BSDF"]
fb.inputs["Base Color"].default_value = hex_rgb("#15171c"); fb.inputs["Roughness"].default_value = 0.35
floor.data.materials.append(fm)

# ───────── materials ─────────
def make_material(name, color, kind):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hex_rgb(color)
    presets = {
        "metal": dict(Metallic=1.0, Roughness=0.28),
        "plastic": dict(Metallic=0.0, Roughness=0.35),
        "rubber": dict(Metallic=0.0, Roughness=0.8),
        "matte": dict(Metallic=0.0, Roughness=0.7),
        "glass": dict(Metallic=0.0, Roughness=0.05),
        "glow": dict(Metallic=0.0, Roughness=0.4),
    }
    for k, v in presets.get(kind, presets["plastic"]).items():
        b.inputs[k].default_value = v
    if kind == "glass":
        b.inputs["Transmission Weight"].default_value = 1.0
    b.inputs["Emission Color"].default_value = hex_rgb(color)
    b.inputs["Emission Strength"].default_value = 3.0 if kind == "glow" else 0.0
    return m

# ───────── parts ─────────
SHAPES = {
    "box": lambda: bpy.ops.mesh.primitive_cube_add(size=1),
    "cylinder": lambda: bpy.ops.mesh.primitive_cylinder_add(radius=0.5, depth=1, vertices=48),
    "sphere": lambda: bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, segments=48, ring_count=24),
    "cone": lambda: bpy.ops.mesh.primitive_cone_add(radius1=0.5, depth=1, vertices=48),
    "torus": lambda: bpy.ops.mesh.primitive_torus_add(major_radius=0.4, minor_radius=0.1, major_segments=64, minor_segments=24),
    "capsule": lambda: bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, segments=48, ring_count=24),
    "tube": lambda: bpy.ops.mesh.primitive_cylinder_add(radius=0.5, depth=1, vertices=48),
}
parts, base_pos, groups = {}, {}, {}
for p in scene_spec["parts"]:
    SHAPES.get(p.get("shape", "box"), SHAPES["box"])()
    o = bpy.context.object; o.name = p["id"]
    o.scale = p.get("size", [1, 1, 1])
    o.location = p.get("pos", [0, 0, 0])
    o.rotation_euler = [math.radians(a) for a in p.get("rot", [0, 0, 0])]
    if p.get("shape") in ("box",):
        bev = o.modifiers.new("bevel", "BEVEL"); bev.width = 0.03; bev.segments = 3
    if p.get("shape") == "tube":
        sol = o.modifiers.new("hollow", "SOLIDIFY"); sol.thickness = 0.04
    bpy.ops.object.shade_smooth()
    o.data.materials.append(make_material("m_" + p["id"], p.get("color", "#cccccc"), p.get("material", "plastic")))
    parts[p["id"]] = o; base_pos[p["id"]] = Vector(o.location)
    groups.setdefault(p.get("group", p["id"]), []).append(p["id"])

center = sum(base_pos.values(), Vector()) / max(1, len(base_pos))
radius = max([(v - center).length for v in base_pos.values()] + [1.0])

def ids_for(names):
    out = []
    for n in names or []:
        out += groups.get(n, [n] if n in parts else [])
    return out

# ───────── labels (always face the camera) ─────────
labels = {}
for p in scene_spec["parts"]:
    if not p.get("label"):
        continue
    bpy.ops.object.text_add(location=(0, 0, 0))
    t = bpy.context.object; t.name = "label_" + p["id"]
    t.data.body = p["label"]; t.data.align_x = "CENTER"; t.data.size = 0.22 * max(0.6, radius / 3)
    t.data.extrude = 0.004
    lm = bpy.data.materials.new("lab"); lm.use_nodes = True
    lb = lm.node_tree.nodes["Principled BSDF"]; lb.inputs["Base Color"].default_value = (1, 1, 1, 1)
    lb.inputs["Emission Color"].default_value = (1, 1, 1, 1); lb.inputs["Emission Strength"].default_value = 2.5
    t.data.materials.append(lm)
    t.parent = parts[p["id"]]
    s = parts[p["id"]].scale
    t.location = (0, 0, (0.5 + 0.35 / max(s[2], 0.05)))
    t.scale = (1 / max(s[0], 0.05), 1 / max(s[1], 0.05), 1 / max(s[2], 0.05))
    labels[p["id"]] = t

# ───────── flows (glowing dots running along a path) ─────────
flows = {}
for f in scene_spec.get("flows", []):
    cd = bpy.data.curves.new(f["id"], "CURVE"); cd.dimensions = "3D"
    sp = cd.splines.new("POLY"); sp.points.add(len(f["points"]) - 1)
    for i, pt in enumerate(f["points"]):
        sp.points[i].co = (*pt, 1)
    cd.bevel_depth = f.get("radius", 0.035)
    path = bpy.data.objects.new(f["id"], cd); scn.collection.objects.link(path)
    pm = make_material("pipe_" + f["id"], f.get("color", "#44aaff"), "glass")
    cd.materials.append(pm)
    dots = []
    dm = make_material("dot_" + f["id"], f.get("color", "#44aaff"), "glow")
    for k in range(8):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=f.get("radius", 0.035) * 2.2, segments=16, ring_count=8)
        d = bpy.context.object; d.data.materials.append(dm)
        c = d.constraints.new("FOLLOW_PATH"); c.target = path; c.use_fixed_location = True
        cycle = int(FPS * 2.5)
        c.offset_factor = k / 8; c.keyframe_insert("offset_factor", frame=1)
        c.offset_factor = k / 8 + 1.0; c.keyframe_insert("offset_factor", frame=1 + cycle)
        fc = d.animation_data.action.fcurves[0]
        for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
        fc.modifiers.new("CYCLES")
        dots.append(d)
    flows[f["id"]] = [path] + dots

def set_vis(obj, visible, f):
    obj.hide_render = not visible; obj.keyframe_insert("hide_render", frame=f)
    obj.hide_viewport = not visible; obj.keyframe_insert("hide_viewport", frame=f)

# ───────── camera ─────────
cam_data = bpy.data.cameras.new("cam"); cam_data.lens = 35
cam = bpy.data.objects.new("cam", cam_data); scn.collection.objects.link(cam); scn.camera = cam
target = bpy.data.objects.new("target", None); scn.collection.objects.link(target)
tr = cam.constraints.new("TRACK_TO"); tr.target = target; tr.track_axis = "TRACK_NEGATIVE_Z"; tr.up_axis = "UP_Y"
cam_data.dof.use_dof = True; cam_data.dof.focus_object = target; cam_data.dof.aperture_fstop = 4.0
for t in labels.values():
    c = t.constraints.new("TRACK_TO"); c.target = cam; c.track_axis = "TRACK_Z"; c.up_axis = "UP_Y"

# ───────── animate steps ─────────
EASE = int(FPS * 0.6)
for i, (st, tm) in enumerate(zip(scene_spec["steps"], timeline["steps"])):
    f0 = frame(tm["start"]); f1 = f0 + EASE
    explode = float(st.get("explode", 0))
    hidden = set(ids_for(st.get("hide")))
    highlight = set(ids_for(st.get("highlight")))
    shown_labels = set(ids_for(st.get("labels", st.get("focus", []))))
    for pid, o in parts.items():
        d = base_pos[pid] - center
        dirv = d.normalized() if d.length > 1e-3 else Vector((0, 0, 1))
        o.keyframe_insert("location", frame=f0)
        o.location = base_pos[pid] + dirv * explode * radius * 0.8
        o.keyframe_insert("location", frame=f1)
        sc = Vector(o.scale)
        o.keyframe_insert("scale", frame=f0)
        o.scale = sc if pid not in hidden else sc * 0.0001
        o.keyframe_insert("scale", frame=f1)
        o.scale = sc
        b = o.active_material.node_tree.nodes["Principled BSDF"]
        base_e = 3.0 if o.active_material.name.startswith("m_") and b.inputs["Emission Strength"].default_value >= 3 else 0.0
        b.inputs["Emission Strength"].keyframe_insert("default_value", frame=f0)
        b.inputs["Emission Strength"].default_value = 1.4 if pid in highlight else base_e
        b.inputs["Emission Strength"].keyframe_insert("default_value", frame=f1)
        if pid in labels:
            set_vis(labels[pid], pid in shown_labels, f0)
    active = set(st.get("flows", []))
    for fid, objs in flows.items():
        for o in objs:
            set_vis(o, fid in active, f0)
    focus = ids_for(st.get("focus")) or list(parts)
    fc = sum((base_pos[p] - center) * (1 + explode * 0.8) + center for p in focus) if False else None
    pts = [base_pos[p] + ((base_pos[p] - center).normalized() if (base_pos[p] - center).length > 1e-3 else Vector()) * explode * radius * 0.8 for p in focus]
    foc = sum(pts, Vector()) / len(pts)
    spread = max([(p - foc).length for p in pts] + [0.6])
    dist = max(2.2, spread * 3.2 + (0.8 if len(focus) == 1 else 1.5))
    target.keyframe_insert("location", frame=f0); target.location = foc; target.keyframe_insert("location", frame=f1)
    # slow orbit: azimuth keeps turning through the whole video
    for fr in (f0, f1, frame(tm["start"] + tm["dur"])):
        az = math.radians(35 + fr / FPS * 9)
        el = math.radians(22 + 6 * math.sin(i))
        cam.location = foc + Vector((math.cos(az) * math.cos(el), -math.sin(az) * math.cos(el), math.sin(el))) * dist
        cam.keyframe_insert("location", frame=fr)

# smooth camera
for ob in (cam, target):
    if ob.animation_data and ob.animation_data.action:
        for fc in ob.animation_data.action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"; kp.easing = "EASE_IN_OUT"

# optional shard: frames argv[3]..argv[4] (parallel GitHub jobs)
if len(argv) >= 5:
    scn.frame_start, scn.frame_end = int(argv[3]), min(int(argv[4]), scn.frame_end)
scn.render.use_persistent_data = True
bpy.ops.render.render(animation=True)
