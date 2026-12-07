# NORS Blender kit (bpy). Shared building blocks for per-video Blender shot scripts:
# Poly Haven (CC0) skies, PBR materials and models, faceless context characters,
# animals, lathe shapes, deterministic posing, and a frame-by-frame step renderer.
# A per-video script does:  from norsbpy import *  ... define SHOTS ... run(SHOTS)
# Run: blender -b -P blender_run.py -- work/scene.json work/timeline.json work/s3d 24
import bpy, bmesh, json, math, os, random, sys, urllib.request
from mathutils import Vector, Matrix, Euler

CACHE = os.environ.get("NORS_ASSET_CACHE") or os.path.join(os.path.expanduser("~"), ".cache", "nors-polyhaven")
os.makedirs(CACHE, exist_ok=True)
FAST = os.environ.get("NORS_FAST") == "1"  # quick previews: fewer instances, low samples
PI = math.pi

# ───────── Poly Haven ─────────
def _get(url, dest):
    if not os.path.exists(dest) or os.path.getsize(dest) == 0:
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        req = urllib.request.Request(url, headers={"User-Agent": "nors-render"})
        with urllib.request.urlopen(req, timeout=180) as r, open(dest + ".part", "wb") as f:
            f.write(r.read())
        os.replace(dest + ".part", dest)
    return dest

_files = {}
def ph_files(asset):
    if asset not in _files:
        p = os.path.join(CACHE, asset, "files.json")
        _get("https://api.polyhaven.com/files/" + asset, p)
        _files[asset] = json.load(open(p))
    return _files[asset]

def ph_hdri(asset, res="2k"):
    f = ph_files(asset)["hdri"][res]["hdr"]
    return _get(f["url"], os.path.join(CACHE, asset, os.path.basename(f["url"])))

def ph_tex(asset, res="1k"):
    f = ph_files(asset); out = {}
    for key, name in (("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough"), ("arm", "arm")):
        if key in f and res in f[key]:
            u = f[key][res]["jpg"]["url"]; out[name] = _get(u, os.path.join(CACHE, asset, os.path.basename(u)))
    return out

_models = {}
def ph_model(asset, res="1k"):
    """Import a Poly Haven glTF once; returns a hidden source collection of its objects."""
    if asset in _models: return _models[asset]
    g = ph_files(asset)["gltf"][res]["gltf"]
    d = os.path.join(CACHE, asset, "gltf" + res); main = _get(g["url"], os.path.join(d, os.path.basename(g["url"])))
    for rel, inc in g.get("include", {}).items(): _get(inc["url"], os.path.join(d, rel))
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=main)
    objs = [o for o in bpy.data.objects if o not in before]
    col = bpy.data.collections.new("src_" + asset)
    for o in objs:
        for c in o.users_collection: c.objects.unlink(o)
        col.objects.link(o)
    _models[asset] = col  # not linked to the scene: only its instances render
    return col

def model_top(asset):
    """Height of a Poly Haven model's top (e.g. a table surface), in metres."""
    col = ph_model(asset); z = 0.0
    for o in col.all_objects:
        if o.type == "MESH":
            for c in o.bound_box: z = max(z, (o.matrix_world @ Vector(c)).z)
    return z

def place_model(asset, loc, rot=0.0, scale=1.0, parent=None):
    """Instance a Poly Haven model (collection instance: cheap, shares the mesh)."""
    col = ph_model(asset)
    e = bpy.data.objects.new(asset, None); e.instance_type = "COLLECTION"; e.instance_collection = col
    e.location = loc; e.rotation_euler = (0, 0, rot); e.scale = (scale,) * 3
    link(e); e.parent = parent
    return e

# ───────── scene helpers ─────────
def link(o, col=None):
    (col or bpy.context.scene.collection).objects.link(o); return o

def group(name, parent=None, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None); e.location = loc; e.parent = parent; link(e); return e

def hex_lin(h):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)

_mats = {}
def mat_color(hexc, rough=0.75, metal=0.0, emit=0.0, sss=0.0, bump=0.15):
    key = (hexc, rough, metal, emit, sss, bump)
    if key in _mats: return _mats[key]
    m = bpy.data.materials.new("c" + hexc); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hex_lin(hexc)
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = hex_lin(hexc); b.inputs["Emission Strength"].default_value = emit
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
    if bump:  # fine fabric / skin grain so nothing looks like flat plastic
        n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 220
        bm = nt.nodes.new("ShaderNodeBump"); bm.inputs["Strength"].default_value = bump
        nt.links.new(n.outputs["Fac"], bm.inputs["Height"]); nt.links.new(bm.outputs["Normal"], b.inputs["Normal"])
    _mats[key] = m; return m

def mat_pbr(asset, scale=1.0, tint=None, res="1k", lattice=False, gain=1.0):
    """Real Poly Haven texture, box-projected in object space (no UVs needed). scale = tiles per metre."""
    key = (asset, scale, tint, lattice, gain)
    if key in _mats: return _mats[key]
    t = ph_tex(asset, res)
    m = bpy.data.materials.new(asset); m.use_nodes = True; nt = m.node_tree; L = nt.links
    b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (scale, scale, scale); L.new(tc.outputs["Object"], mp.inputs["Vector"])
    def img(path, color):
        n = nt.nodes.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(path, check_existing=True)
        n.projection = "BOX"; n.projection_blend = 0.25
        if not color: n.image.colorspace_settings.name = "Non-Color"
        L.new(mp.outputs["Vector"], n.inputs["Vector"]); return n
    col = img(t["diff"], True).outputs["Color"]
    # break up tiling with a large-scale colour variation
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 0.05 / max(scale, 1e-3)
    L.new(tc.outputs["Object"], nz.inputs["Vector"])
    var = nt.nodes.new("ShaderNodeMix"); var.data_type = "RGBA"; var.blend_type = "MULTIPLY"
    ramp = nt.nodes.new("ShaderNodeMapRange"); ramp.inputs["To Min"].default_value = 0.78 * gain; ramp.inputs["To Max"].default_value = 1.12 * gain
    L.new(nz.outputs["Fac"], ramp.inputs["Value"])
    var.inputs["Factor"].default_value = 1.0; L.new(col, var.inputs["A"])
    cmb = nt.nodes.new("ShaderNodeCombineColor")
    for k in ("Red", "Green", "Blue"): L.new(ramp.outputs["Result"], cmb.inputs[k])
    L.new(cmb.outputs["Color"], var.inputs["B"]); col = var.outputs["Result"]
    if tint:
        mt = nt.nodes.new("ShaderNodeMix"); mt.data_type = "RGBA"; mt.blend_type = "MULTIPLY"; mt.inputs["Factor"].default_value = 1.0
        L.new(col, mt.inputs["A"]); mt.inputs["B"].default_value = hex_lin(tint); col = mt.outputs["Result"]
    if lattice:  # stupa diamond lattice: dark openings in a rotated checker
        ck = nt.nodes.new("ShaderNodeTexChecker"); ck.inputs["Scale"].default_value = 1.0
        mp2 = nt.nodes.new("ShaderNodeMapping"); mp2.inputs["Rotation"].default_value = (0.0, 0.785, 0.785); mp2.inputs["Scale"].default_value = (2.2, 2.2, 2.2)
        L.new(tc.outputs["Object"], mp2.inputs["Vector"]); L.new(mp2.outputs["Vector"], ck.inputs["Vector"])
        mh = nt.nodes.new("ShaderNodeMix"); mh.data_type = "RGBA"; L.new(ck.outputs["Fac"], mh.inputs["Factor"])
        L.new(col, mh.inputs["A"]); mh.inputs["B"].default_value = (0.012, 0.011, 0.01, 1); col = mh.outputs["Result"]
    L.new(col, b.inputs["Base Color"])
    if "rough" in t: L.new(img(t["rough"], False).outputs["Color"], b.inputs["Roughness"])
    if "nor" in t:
        nm = nt.nodes.new("ShaderNodeNormalMap"); L.new(img(t["nor"], False).outputs["Color"], nm.inputs["Color"])
        L.new(nm.outputs["Normal"], b.inputs["Normal"])
    _mats[key] = m; return m

def safe_pbr(asset, scale=1.0, tint=None, fallback="#8a8276", **kw):
    try: return mat_pbr(asset, scale, tint, **kw)
    except Exception as e:
        print("texture fallback", asset, e); return mat_color(fallback, 0.85)

# ───────── meshes ─────────
def lathe(name, prof, seg=24, xf=None, smooth=True):
    """Revolve [(radius, z), ...] around Z. r=0 ends become poles. xf: Matrix applied to verts."""
    bm = bmesh.new(); rings = []
    for r, z in prof:
        if r <= 1e-6: rings.append([bm.verts.new((0, 0, z))])
        else: rings.append([bm.verts.new((r * math.cos(2 * PI * k / seg), r * math.sin(2 * PI * k / seg), z)) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1: continue
        if len(a) == 1:
            for k in range(seg): bm.faces.new((a[0], b[(k + 1) % seg], b[k]))
        elif len(b) == 1:
            for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[0]))
        else:
            for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    for ring in (rings[0], rings[-1]):
        if len(ring) > 2: bm.faces.new(ring if ring is rings[-1] else list(reversed(ring)))
    if xf is not None: bmesh.ops.transform(bm, matrix=xf, verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    return me

def box_mesh(name, sx, sy, sz, bevel=0.0, z0=False):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if z0: bmesh.ops.translate(bm, vec=(0, 0, sz / 2), verts=bm.verts)
    if bevel > 0: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES")
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return me

def obj(name, me, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), parent=None):
    o = bpy.data.objects.new(name, me)
    if mat is not None:
        if not o.data.materials: o.data.materials.append(mat)
        else: o.data.materials[0] = mat
        o.material_slots[0].link = "OBJECT"; o.material_slots[0].material = mat
    o.location = loc; o.rotation_euler = rot; o.scale = scale; o.parent = parent
    return link(o)

def capsule_prof(r, L, n=6):
    """Limb hanging down from its joint at z=0 to z=-L."""
    p = [(0, 0)]
    for k in range(1, n + 1): a = PI / 2 * k / n; p.append((r * math.sin(a), -r + r * math.cos(a)))
    for k in range(n, -1, -1): a = PI / 2 * k / n; p.append((r * 0.9 * math.sin(a), -L + r - r * math.cos(a)))
    return p

_proto = {}
def proto(key, make):
    if key not in _proto: _proto[key] = make()
    return _proto[key]

# ───────── characters (faceless, context outfits) ─────────
SKIN = ["#8d5a3b", "#a06a45", "#7a4a30", "#b07a52", "#6e4329"]
OUTFIT = {  # top, bottom, extra
    "farmer": ("#6b5a3e", "#3f3a33", "caping"), "worker": ("#5a5048", "#3b3631", "caping"),
    "mason": ("#7a6a55", "#4a3b2e", "ikat"), "monk": ("#d9731e", "#c4621a", "robe"),
    "tourist": ("#e8e2d4", "#566b7d", "hat"), "student": ("#f2f2ee", "#7d8794", "none"),
    "guide": ("#7b3b22", "#2e2a28", "batik"), "official": ("#2a2d33", "#2a2d33", "coat"),
    "clerk": ("#55503f", "#3a352c", "none"), "builder": ("#3f5a74", "#353a40", "helmet"),
    "engineer": ("#dfe3e6", "#3a3f46", "helmet"), "kid": ("#e05a47", "#3f5f8a", "none"),
    "villager": ("#8a6d4c", "#4b3f31", "none"),
}

def person(kind="tourist", seed=0, scale=1.0, parent=None, loc=(0, 0, 0)):
    rnd = random.Random(seed * 7919 + 13)
    top, bottom, extra = OUTFIT[kind]
    skin = mat_color(rnd.choice(SKIN), 0.55, sss=0.15, bump=0.05)
    mt, mb = mat_color(top, 0.8), mat_color(bottom, 0.85)
    root = group("p_" + kind, parent, loc); root.scale = (scale,) * 3
    body = group("body", root, (0, 0, 0.92))
    leg = proto("leg", lambda: lathe("leg", capsule_prof(0.065, 0.9), 14))
    arm = proto("arm", lambda: lathe("arm", capsule_prof(0.045, 0.64), 12))
    torso = proto("torso", lambda: lathe("torso", [(0, -0.02), (0.15, 0.0), (0.155, 0.12), (0.145, 0.3), (0.18, 0.48), (0.15, 0.56), (0.06, 0.6), (0, 0.6)], 18, Matrix.Diagonal((1, 0.68, 1, 1))))
    head = proto("head", lambda: lathe("head", [(0, -0.11), (0.06, -0.1), (0.095, -0.05), (0.105, 0.02), (0.095, 0.08), (0.06, 0.115), (0, 0.125)], 18))
    neck = proto("neck", lambda: lathe("neck", [(0.045, 0), (0.045, 0.09)], 10))
    hair = proto("hair", lambda: lathe("hair", [(0.108, 0.0), (0.104, 0.05), (0.08, 0.1), (0.04, 0.128), (0, 0.133)], 18))
    parts = {}
    robe = extra == "robe" or (kind in ("mason",) and rnd.random() < 0.7)
    for s, x in (("L", -1), ("R", 1)):
        parts["leg" + s] = obj("leg" + s, leg, skin if robe else mb, (0.085 * x, 0, 0), parent=body)
        parts["arm" + s] = obj("arm" + s, arm, skin if kind in ("monk", "mason", "worker") and s == "R" else mt, (0.19 * x, 0, 0.5), parent=body)
    hand = proto("hand", lambda: lathe("hand", [(0, -0.0), (0.04, -0.02), (0.045, -0.07), (0.03, -0.12), (0, -0.13)], 10, Matrix.Diagonal((0.8, 1, 1, 1))))
    shoe = proto("shoe", lambda: lathe("shoe", [(0, 0), (0.06, 0.0), (0.065, 0.05), (0.04, 0.09), (0, 0.09)], 12, Matrix.Translation((0, 0.05, -0.0)) @ Matrix.Diagonal((0.8, 1.7, 1, 1))))
    for s_ in ("L", "R"):
        obj("hand", hand, skin, (0, 0, -0.62), parent=parts["arm" + s_])
        obj("shoe", shoe, mat_color("#2a2420" if kind not in ("monk", "farmer", "mason", "worker") else rnd.choice(SKIN), 0.6), (0, 0, -0.9), parent=parts["leg" + s_])
        obj("shoulder", proto("sh", lambda: lathe("sh", [(0, -0.06), (0.06, -0.03), (0.065, 0.02), (0, 0.06)], 12)), mt if kind != "monk" or s_ == "L" else skin, (0, 0, -0.01), parent=parts["arm" + s_])
    obj("torso", torso, mt, (0, 0, 0), parent=body)
    if robe or extra == "batik":
        sk = proto("skirt", lambda: lathe("skirt", [(0.15, 0.05), (0.2, -0.35), (0.25, -0.78), (0.0, -0.78)], 20))
        obj("skirt", sk, mb if extra != "robe" else mat_color(bottom, 0.85), (0, 0, 0), parent=body)
    if extra == "robe":  # sash over one shoulder
        sa = proto("sash", lambda: lathe("sash", [(0.162, 0.02), (0.168, 0.3), (0.19, 0.5), (0.0, 0.5)], 18, Matrix.Rotation(0.5, 4, "Y") @ Matrix.Diagonal((1, 0.7, 1, 1))))
        obj("sash", sa, mat_color("#b8561a", 0.85), (0, 0, 0.02), parent=body)
    if extra == "coat":
        ct = proto("coat", lambda: lathe("coat", [(0.17, 0.5), (0.19, 0.2), (0.2, -0.35), (0.0, -0.35)], 18, Matrix.Diagonal((1, 0.75, 1, 1))))
        obj("coat", ct, mat_color("#1f2228", 0.6), (0, 0, 0), parent=body)
    if extra == "batik":  # batik shirt: warm brown with a fine pattern
        obj("batik", proto("bat", lambda: lathe("bat", [(0.157, 0.0), (0.15, 0.3), (0.183, 0.48), (0.0, 0.5)], 18, Matrix.Diagonal((1, 0.69, 1, 1)))), mat_batik(), (0, 0, 0), parent=body)
    if kind in ("builder", "engineer", "worker") and extra == "helmet":
        pass
    if kind == "builder":  # safety vest
        obj("vest", proto("vest", lambda: lathe("vest", [(0.158, 0.05), (0.15, 0.3), (0.183, 0.46), (0.0, 0.46)], 18, Matrix.Diagonal((1, 0.7, 1, 1)))), mat_color("#ff7a12", 0.6, emit=0.15), (0, 0, 0), parent=body)
    obj("neck", neck, skin, (0, 0, 0.58), parent=body)
    hd = obj("head", head, skin, (0, 0, 0.78), parent=body); parts["head"] = hd
    hat_m = None
    if extra == "caping":
        hat_m = proto("caping", lambda: lathe("caping", [(0.34, 0.03), (0.0, 0.2)], 28)); obj("caping", hat_m, mat_pbr_weave(), (0, 0, 0.04), parent=hd)
    elif extra == "hat":
        h = proto("hat", lambda: lathe("hat", [(0.0, 0.0), (0.2, 0.0), (0.2, 0.012), (0.11, 0.02), (0.105, 0.12), (0.0, 0.125)], 24)); obj("hat", h, mat_color(rnd.choice(["#d8c49a", "#efe8d8", "#3c4a5a"]), 0.8), (0, 0, 0.05), parent=hd)
    elif extra == "helmet":
        h = proto("helmet", lambda: lathe("helmet", [(0.0, 0.0), (0.15, 0.0), (0.15, 0.01), (0.12, 0.02), (0.12, 0.08), (0.08, 0.14), (0.0, 0.15)], 24)); obj("helmet", h, mat_color("#f2c418" if kind == "builder" else "#f4f4f0", 0.35), (0, 0, 0.03), parent=hd)
    elif extra == "ikat":
        obj("hair", hair, mat_color("#1b1512", 0.6), (0, 0, 0.0), parent=hd)
        b = proto("band", lambda: lathe("band", [(0.112, 0.02), (0.112, 0.06)], 20)); obj("band", b, mat_color("#5a2f1e", 0.8), (0, 0, 0), parent=hd)
    elif kind == "official":
        obj("hair", hair, mat_color("#3a2a20", 0.6), parent=hd)
    elif kind != "monk":
        obj("hair", hair, mat_color("#15110e" if rnd.random() < 0.8 else "#3a2a20", 0.6), parent=hd)
    root["kind"] = kind; root["seed"] = seed
    P = {"root": root, "body": body, **parts}
    return P

def mat_batik():
    if "batik" in _mats: return _mats["batik"]
    m = bpy.data.materials.new("batik"); m.use_nodes = True; nt = m.node_tree; L = nt.links; b = nt.nodes["Principled BSDF"]
    w = nt.nodes.new("ShaderNodeTexWave"); w.inputs["Scale"].default_value = 18; w.wave_profile = "SIN"; w.inputs["Distortion"].default_value = 6
    r = nt.nodes.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].color = hex_lin("#5a2614"); r.color_ramp.elements[1].color = hex_lin("#c08a3e")
    L.new(w.outputs["Fac"], r.inputs["Fac"]); L.new(r.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.8
    _mats["batik"] = m; return m

def mat_pbr_weave():
    if "weave" in _mats: return _mats["weave"]
    m = bpy.data.materials.new("weave"); m.use_nodes = True; nt = m.node_tree; L = nt.links; b = nt.nodes["Principled BSDF"]
    w = nt.nodes.new("ShaderNodeTexWave"); w.wave_type = "RINGS"; w.inputs["Scale"].default_value = 30
    r = nt.nodes.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].color = hex_lin("#9c7b45"); r.color_ramp.elements[1].color = hex_lin("#d9b878")
    L.new(w.outputs["Fac"], r.inputs["Fac"]); L.new(r.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 0.85
    bm = nt.nodes.new("ShaderNodeBump"); bm.inputs["Strength"].default_value = 0.3; L.new(w.outputs["Fac"], bm.inputs["Height"]); L.new(bm.outputs["Normal"], b.inputs["Normal"])
    _mats["weave"] = m; return m

def pose(P, mode, t, speed=1.0):
    """Deterministic body animation. mode: walk, run, idle, work, carve, point, read, photo, carry, pull."""
    ph = t * 2 * PI * (1.6 if mode == "run" else 0.95) * speed + P["root"].get("seed", 0)
    b = P["body"]; s = math.sin(ph)
    lx = ax = lean = 0.0; ar = al = 0.0; bob = 0.0
    if mode in ("walk", "run", "carry", "pull"):
        amp = 0.75 if mode == "run" else 0.42
        lx = s * amp; ax = -s * amp * 0.8; bob = abs(math.cos(ph)) * (0.05 if mode == "run" else 0.025)
        lean = 0.25 if mode == "run" else (0.18 if mode == "pull" else 0.03)
        al, ar = ax, -ax
        if mode == "carry": al = ar = 1.25
        if mode == "pull": al = ar = 0.9
    elif mode in ("work", "dig"):
        c = math.sin(ph * 0.8); lean = 0.35 + 0.15 * c; al = ar = 1.0 + 1.2 * c
    elif mode == "carve":
        c = math.sin(ph * 2.2); lean = 0.45; al = 1.1; ar = 1.3 + 0.35 * c
    elif mode == "point":
        ar = 1.45 + 0.08 * math.sin(ph * 0.5); al = 0.1 * s
    elif mode == "read":
        al = ar = 0.95; lean = 0.12
    elif mode == "photo":
        al = ar = 1.85; lean = -0.03
    else:  # idle
        al = 0.05 * s; ar = -0.05 * s; lean = 0.02 * math.sin(ph * 0.4)
    P["legL"].rotation_euler = (lx, 0, 0); P["legR"].rotation_euler = (-lx, 0, 0)
    P["armL"].rotation_euler = (al, 0, -0.08); P["armR"].rotation_euler = (ar, 0, 0.08)
    b.location.z = 0.92 + bob; b.rotation_euler = (lean, 0, 0)

def place(P, xy, heading_to=None, z=0.0):
    r = P["root"]; r.location = (xy[0], xy[1], z)
    if heading_to is not None:
        dx, dy = heading_to[0] - xy[0], heading_to[1] - xy[1]
        if abs(dx) + abs(dy) > 1e-6: r.rotation_euler = (0, 0, math.atan2(-dx, dy))

def walk_along(P, a, b, u, mode="walk", t=0.0, z=None):
    """Move from a to b (u 0..1) facing the way it walks."""
    x = a[0] + (b[0] - a[0]) * u; y = a[1] + (b[1] - a[1]) * u
    zz = (a[2] + (b[2] - a[2]) * u) if z is None and len(a) > 2 else (z or 0.0)
    place(P, (x, y), (b[0], b[1]), zz); pose(P, mode, t)

# ───────── animals ─────────
def quad(kind="buffalo", seed=0, parent=None, loc=(0, 0, 0)):
    spec = {  # body length, radius, leg length, colour, head size, horn
        "buffalo": (1.9, 0.42, 0.62, "#2d2a28", 0.26, True), "goat": (0.75, 0.2, 0.42, "#e9e2d6", 0.13, True),
        "horse": (1.6, 0.33, 0.85, "#6b4024", 0.2, False), "dog": (0.7, 0.16, 0.32, "#b98a55", 0.12, False),
    }[kind]
    Lb, rb, ll, colr, hs, horn = spec
    rnd = random.Random(seed)
    if kind == "goat" and rnd.random() < 0.5: colr = rnd.choice(["#5b4636", "#2c2622", "#c9a77d"])
    m = mat_color(colr, 0.85, bump=0.25)
    root = group("q_" + kind, parent, loc); body = group("qbody", root, (0, 0, ll + rb * 0.7))
    rot = Matrix.Rotation(-PI / 2, 4, "X")
    bod = lathe("qb", [(0, -Lb / 2), (rb * 0.8, -Lb / 2 + rb * 0.3), (rb, -Lb / 4), (rb * 1.02, Lb / 4), (rb * 0.85, Lb / 2 - rb * 0.2), (0, Lb / 2)], 18, rot)
    obj("torso", bod, m, parent=body)
    neck = group("neck", body, (0, Lb / 2 - rb * 0.3, rb * 0.25))
    nl = rb * (2.2 if kind == "horse" else 1.1)
    obj("neckm", lathe("qn", capsule_prof(rb * 0.45, nl), 12, Matrix.Rotation(-0.9 if kind == "horse" else -1.2, 4, "X")), m, parent=neck)
    hd = group("head", neck, (0, nl * 0.75 if kind != "horse" else nl * 0.5, nl * 0.6 if kind == "horse" else nl * 0.35))
    obj("headm", lathe("qh", [(0, -hs), (hs * 0.8, -hs * 0.6), (hs, 0), (hs * 0.7, hs * 1.2), (hs * 0.5, hs * 1.8), (0, hs * 1.9)], 14, Matrix.Rotation(-1.4, 4, "X")), m, parent=hd)
    if horn:
        hm = mat_color("#2a2420" if kind == "buffalo" else "#8a7a66", 0.5)
        for x in (-1, 1):
            if kind == "buffalo":
                h = lathe("horn", [(hs * 0.22, 0), (hs * 0.15, hs * 1.4), (0, hs * 2.6)], 10, Matrix.Rotation(x * 1.2, 4, "Y") @ Matrix.Rotation(-0.6, 4, "X"))
            else:
                h = lathe("horn", [(hs * 0.18, 0), (0, hs * 1.6)], 8, Matrix.Rotation(x * 0.3, 4, "Y") @ Matrix.Rotation(-0.9, 4, "X"))
            obj("horn", h, hm, (x * hs * 0.5, -hs * 0.1, hs * 0.4), parent=hd)
    legs = []
    lm = lathe("ql", capsule_prof(rb * 0.22, ll + rb * 0.4), 10)
    for i, (x, y) in enumerate(((-1, 1), (1, 1), (-1, -1), (1, -1))):
        legs.append(obj("leg%d" % i, lm, m, (x * rb * 0.55, y * (Lb / 2 - rb * 0.55), 0), parent=body))
    tail = obj("tail", lathe("qt", capsule_prof(0.025, rb * 1.3), 6), m, (0, -Lb / 2, rb * 0.3), (0.35, 0, 0), parent=body)
    return {"root": root, "body": body, "legs": legs, "neck": neck, "tail": tail, "seed": seed}

def qpose(Q, mode, t):
    ph = t * 2 * PI * (1.0 if mode == "walk" else 0.0) + Q["seed"]
    for i, l in enumerate(Q["legs"]):
        l.rotation_euler = (math.sin(ph + (PI if i in (1, 2) else 0)) * (0.35 if mode == "walk" else 0.0), 0, 0)
    Q["neck"].rotation_euler = (0.15 * math.sin(t * 0.7 + Q["seed"]) + (0.6 if mode == "graze" else 0), 0, 0)
    Q["tail"].rotation_euler = (0.35, 0.3 * math.sin(t * 3 + Q["seed"]), 0)

def bird(kind="egret", seed=0, parent=None):
    col = {"egret": "#f4f3ee", "swallow": "#1d2230", "sparrow": "#6b5138", "crow": "#141414"}[kind]
    m = mat_color(col, 0.7, bump=0.1); s = 0.45 if kind == "egret" else 0.18
    root = group("b_" + kind, parent)
    obj("bb", lathe("bb", [(0, -s), (s * 0.18, -s * 0.5), (s * 0.2, 0), (s * 0.12, s * 0.6), (0, s * 0.9)], 10, Matrix.Rotation(-PI / 2, 4, "X")), m, parent=root)
    wing = bpy.data.meshes.new("wing"); wing.from_pydata([(0, -s * 0.25, 0), (0, s * 0.3, 0), (s * 1.6, -s * 0.1, 0), (s * 1.3, -s * 0.5, 0)], [], [(0, 1, 2, 3)])
    wl = obj("wl", wing, m, (-s * 0.05, 0, 0), (0, 0, PI), parent=root)
    wr = obj("wr", wing, m, (s * 0.05, 0, 0), parent=root)
    for w in (wl, wr):
        md = w.modifiers.new("solid", "SOLIDIFY"); md.thickness = 0.01
    return {"root": root, "wl": wl, "wr": wr, "seed": seed}

def fly(B, center, radius, height, t, speed=0.25, flap=7.0):
    a = t * speed * 2 * PI / max(radius, 1) * 6 + B["seed"] * 1.7
    x = center[0] + radius * math.cos(a); y = center[1] + radius * math.sin(a); z = height + 0.8 * math.sin(a * 2 + B["seed"])
    B["root"].location = (x, y, z); B["root"].rotation_euler = (0, 0, a + PI)
    f = 0.75 * math.sin(t * flap + B["seed"])
    B["wl"].rotation_euler = (0, -f, PI); B["wr"].rotation_euler = (0, f, 0)

def fly_line(B, a, b, u, t, flap=7.0):
    p = [a[i] + (b[i] - a[i]) * u for i in range(3)]
    B["root"].location = p; B["root"].rotation_euler = (0, 0, math.atan2(-(b[0] - a[0]), b[1] - a[1]))
    f = 0.75 * math.sin(t * flap + B["seed"]); B["wl"].rotation_euler = (0, -f, PI); B["wr"].rotation_euler = (0, f, 0)

# ───────── sky, light, camera, render ─────────
class Rig:
    def __init__(self):
        sc = bpy.context.scene; self.sc = sc
        w = bpy.data.worlds.new("sky"); sc.world = w; w.use_nodes = True; nt = w.node_tree; L = nt.links
        for n in list(nt.nodes): nt.nodes.remove(n)
        tc = nt.nodes.new("ShaderNodeTexCoord"); self.map = nt.nodes.new("ShaderNodeMapping"); L.new(tc.outputs["Generated"], self.map.inputs["Vector"])
        self.env = nt.nodes.new("ShaderNodeTexEnvironment"); L.new(self.map.outputs["Vector"], self.env.inputs["Vector"])
        bg_light = nt.nodes.new("ShaderNodeBackground"); bg_cam = nt.nodes.new("ShaderNodeBackground")
        L.new(self.env.outputs["Color"], bg_light.inputs["Color"]); L.new(self.env.outputs["Color"], bg_cam.inputs["Color"])
        lp = nt.nodes.new("ShaderNodeLightPath"); mix = nt.nodes.new("ShaderNodeMixShader"); out = nt.nodes.new("ShaderNodeOutputWorld")
        L.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"]); L.new(bg_light.outputs["Background"], mix.inputs[1]); L.new(bg_cam.outputs["Background"], mix.inputs[2])
        L.new(mix.outputs["Shader"], out.inputs["Surface"])
        self.bg_light, self.bg_cam = bg_light, bg_cam
        if hasattr(w, "sun_threshold"): w.sun_threshold = 1e9  # the sun lamp below casts the shadows
        sd = bpy.data.lights.new("sun", "SUN"); sd.angle = math.radians(1.2); self.sun = link(bpy.data.objects.new("sun", sd))
        cd = bpy.data.cameras.new("cam"); cd.sensor_width = 36; self.cam = link(bpy.data.objects.new("cam", cd)); sc.camera = self.cam
        self._sky = {}
        sc.view_settings.view_transform = "AgX"
        try: sc.view_settings.look = "AgX - Medium High Contrast"
        except Exception: pass

    def sky(self, asset, sun_az_deg=None, light=0.55, cam=0.55, sun=3.2, sun_color="#ffd9a8", exposure=-0.4):
        """Poly Haven HDRI; rotate it so the sun sits at azimuth sun_az_deg (world)."""
        if asset not in self._sky:
            img = bpy.data.images.load(ph_hdri(asset), check_existing=True); self._sky[asset] = (img, sun_dir(img))
        img, (az, el) = self._sky[asset]; self.env.image = img
        rot = 0.0 if sun_az_deg is None else math.radians(sun_az_deg) - az
        self.map.inputs["Rotation"].default_value = (0, 0, rot)
        self.bg_light.inputs["Strength"].default_value = light; self.bg_cam.inputs["Strength"].default_value = cam
        a = az + rot; d = Vector((math.cos(el) * math.cos(a), math.cos(el) * math.sin(a), math.sin(el)))
        self.sun.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        self.sun.data.energy = sun; self.sun.data.color = hex_lin(sun_color)[:3]
        self.sc.view_settings.exposure = exposure
        return math.degrees(el)

    def look(self, pos, target, lens=32, roll=0.0):
        self.cam.location = pos; d = Vector(target) - Vector(pos)
        q = d.to_track_quat("-Z", "Y"); self.cam.rotation_euler = q.to_euler()
        if roll: self.cam.rotation_euler.rotate(Euler((0, 0, roll)))
        self.cam.data.lens = lens

def sun_dir(img):
    """Brightest direction of an equirect HDRI in Blender's world mapping -> (azimuth, elevation)."""
    import numpy as np
    w, h = img.size; px = np.empty(w * h * 4, dtype=np.float32); img.pixels.foreach_get(px)
    lum = px.reshape(h, w, 4)[:, :, :3].sum(axis=2)
    lum[: h // 2 - 2, :] = 0  # sun is above the horizon
    k = int(lum.argmax()); y, x = divmod(k, w)
    u, v = (x + 0.5) / w, (y + 0.5) / h
    a = (u - 0.5) * 2 * PI; el = (v - 0.5) * PI
    # Blender equirect: u = atan2(dir.y, -dir.x)/(2pi)+0.5 -> dir = (-cos a, sin a)
    az = math.atan2(math.sin(a), -math.cos(a))
    return az, max(el, math.radians(4))

def ease(u): u = max(0.0, min(1.0, u)); return u * u * (3 - 2 * u)
def ease_out(u): u = max(0.0, min(1.0, u)); return 1 - (1 - u) ** 3
def lerp(a, b, u): return tuple(a[i] + (b[i] - a[i]) * u for i in range(len(a)))

def setup_render(W=1080, H=1920):
    sc = bpy.context.scene
    eng = os.environ.get("NORS_ENGINE", "EEVEE").upper()
    if eng == "CYCLES":
        sc.render.engine = "CYCLES"
        prefs = bpy.context.preferences.addons.get("cycles")
        dev = "CPU"
        if prefs and os.environ.get("NORS_GPU"):
            cp = prefs.preferences
            for t in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
                try:
                    cp.compute_device_type = t; cp.get_devices()
                    if any(d.type == t for d in cp.devices):
                        for d in cp.devices: d.use = d.type == t
                        dev = "GPU"; break
                except Exception: pass
        sc.cycles.device = dev
        sc.cycles.samples = int(os.environ.get("NORS_SAMPLES", "12" if FAST else "96"))
        sc.cycles.use_denoising = True
        sc.cycles.max_bounces = 6
    else:
        ids = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
        sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in ids else "BLENDER_EEVEE"
        ee = sc.eevee
        for k, v in (("taa_render_samples", 48), ("use_raytracing", True), ("use_shadows", True), ("shadow_ray_count", 2), ("shadow_step_count", 8),
                     ("use_gtao", True), ("use_bloom", False), ("volumetric_tile_size", "4"), ("use_volumetric_shadows", True)):
            if hasattr(ee, k):
                try: setattr(ee, k, v)
                except Exception: pass
    pct = int(os.environ.get("NORS_SCALE", "100"))
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, pct
    sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 92
    sc.render.film_transparent = False

def show(objs_or_groups, on):
    for o in objs_or_groups:
        for x in [o] + list(o.children_recursive):
            x.hide_render = not on; x.hide_viewport = not on

def run(shots, scene_path, timeline_path, outdir, fps=24, only=None, at=None):
    """shots: list (one per storyboard step) of objects with .show (list of roots) and .frame(rig, t, dur).
    Renders every step's frames to outdir/s{i}/f_0000.jpg..., the same layout scene3d.mjs makes."""
    tl = json.load(open(timeline_path)); rig = RIG
    roots = set()
    for s in shots: roots.update(s.show)
    for i, st in enumerate(tl["steps"]):
        if only is not None and i not in only: continue
        s = shots[min(i, len(shots) - 1)]
        show(list(roots), False); show(s.show, True)
        dur = st["dur"] + 0.3; n = math.ceil(dur * fps)
        d = os.path.join(outdir, "s%d" % i); os.makedirs(d, exist_ok=True)
        frames = range(n) if at is None else [int(n * at)]
        for f in frames:
            t = f / fps; s.frame(rig, t, dur)
            bpy.context.scene.render.filepath = os.path.join(d, "f_%04d.jpg" % f)
            bpy.ops.render.render(write_still=True)
        print("step", i, n, "frames", flush=True)

class Shot:
    def __init__(self, show, frame): self.show, self.frame = show, frame

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global RIG; RIG = Rig(); return RIG

RIG = None
