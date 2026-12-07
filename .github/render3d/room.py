# Same NORS night room as the Three.js backdrop, rendered with Blender Cycles
# (path tracing). blender -b -P room.py -- OUTDIR START END [fps=15] [secs=5.4]
import bpy, math, sys, os
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1:]
out, start, end = a[0], int(a[1]), int(a[2])
fps = int(a[3]) if len(a) > 3 else 15
secs = float(a[4]) if len(a) > 4 else 5.4
GLB = os.path.join(os.getcwd(), "public/office/club")

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = 48
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 6
sc.render.resolution_x, sc.render.resolution_y = 540, 960
sc.render.fps = fps
sc.render.image_settings.file_format = "JPEG"
sc.render.image_settings.quality = 88
sc.view_settings.view_transform = "AgX"
sc.frame_start, sc.frame_end = 0, int(secs * fps)

def rgb(h):
    h = h.lstrip("#"); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1,)

def mat(name, col, rough=0.8, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(col); b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = rgb(col); b.inputs["Emission Strength"].default_value = emit
    return m

def plane(name, size, loc, rot, m):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = (size[0], size[1], 1); o.data.materials.append(m); return o

# Blender is Z-up; Three.js scene is Y-up: (x, y, z)three -> (x, -z, y)blender
def B(x, y, z): return (x, -z, y)

world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = rgb("#1a1f3a"); world.node_tree.nodes["Background"].inputs[1].default_value = 0.25

wall = mat("wall", "#2d3350", 0.9); floor = mat("floor", "#4a3440", 0.45)
plane("floor", (12, 12), B(0, 0, 0), (0, 0, 0), floor)
plane("back", (12, 8), B(0, 4, -2), (math.radians(90), 0, 0), wall)
plane("side", (12, 8), B(-2.6, 4, 2), (math.radians(90), 0, math.radians(90)), wall)
plane("rug", (3.2, 2.0), B(0.1, 0.005, -0.6), (0, 0, 0), mat("rug", "#3a2f4a", 1))
# night window: glowing sky + city lights, white frame
plane("sky", (1.5, 1.9), B(1.05, 2.05, -1.985), (math.radians(90), 0, 0), mat("sky", "#16245a", 1, 1.6))
for i in range(14):
    bpy.ops.mesh.primitive_cube_add(size=1, location=B(0.42 + (i % 7) * 0.18, 1.25 + (i // 7) * 0.12 + (i % 3) * 0.05, -1.98))
    o = bpy.context.object; o.scale = (0.05, 0.005, 0.06); o.data.materials.append(mat(f"win{i}", "#ffd27a", 1, 6))
fr = mat("frame", "#f5f2ea", 0.5)
for w, h, x, y in [[1.62, 0.07, 1.05, 3.0], [1.62, 0.07, 1.05, 1.1], [0.07, 1.95, 0.27, 2.05], [0.07, 1.95, 1.83, 2.05], [0.05, 1.9, 1.05, 2.05], [1.5, 0.05, 1.05, 2.05]]:
    bpy.ops.mesh.primitive_cube_add(size=1, location=B(x, y, -1.97)); o = bpy.context.object; o.scale = (w, 0.05, h); o.data.materials.append(fr)

def glb(name, pos, rot=0.0, scale=1.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(GLB, name + ".glb"))
    new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new(name + "_root", None); sc.collection.objects.link(root)
    for o in new:
        if o.parent is None: o.parent = root
    root.location = B(*pos); root.rotation_euler = (0, 0, rot); root.scale = (scale,) * 3

glb("steel_frame_shelves_02", (-1.1, 0, -1.55))
glb("side_table_01", (0.5, 0, -0.9), 0.3)
glb("dining_chair_02", (0.1, 0, -0.35), 2.6)
glb("potted_plant_04", (1.3, 0, -1.45))

# desk props: laptop (glowing screen), clock, lamp
top = B(0.5, 0.555, -0.9)
bpy.ops.mesh.primitive_cube_add(size=1, location=(top[0] + 0.12, top[1], top[2] + 0.01)); o = bpy.context.object; o.scale = (0.34, 0.24, 0.015); o.data.materials.append(mat("lap", "#9aa0a8", 0.3))
bpy.ops.mesh.primitive_cube_add(size=1, location=(top[0] + 0.12, top[1] + 0.12, top[2] + 0.12)); o = bpy.context.object; o.scale = (0.34, 0.01, 0.22); o.rotation_euler = (math.radians(-14), 0, 0); o.data.materials.append(mat("screen", "#8fd0ff", 0.4, 3))
bpy.ops.mesh.primitive_cylinder_add(radius=0.08, depth=0.025, location=(top[0] - 0.15, top[1], top[2] + 0.1), rotation=(math.radians(90), 0, 0)); bpy.context.object.data.materials.append(mat("clock", "#ffffff", 0.3))
# warm desk lamp light
bpy.ops.object.light_add(type="POINT", location=(top[0] - 0.3, top[1] - 0.1, top[2] + 0.45)); L = bpy.context.object; L.data.energy = 60; L.data.color = (1, 0.72, 0.4); L.data.shadow_soft_size = 0.15
# cool moonlight through the window
bpy.ops.object.light_add(type="AREA", location=B(1.05, 2.4, -2.6)); M = bpy.context.object; M.data.energy = 250; M.data.size = 1.5; M.data.color = (0.62, 0.7, 1)
M.rotation_euler = (Vector(B(-0.3, 0, 0.6)) - M.location).to_track_quat("-Z", "Y").to_euler()

# camera: same living dolly-in + slide as the Three.js shot
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.sensor_fit = "VERTICAL"; cam.data.angle = math.radians(44)
tgt = bpy.data.objects.new("tgt", None); sc.collection.objects.link(tgt)
c = cam.constraints.new("TRACK_TO"); c.target = tgt; c.track_axis = "TRACK_NEGATIVE_Z"; c.up_axis = "UP_Y"
cx, cy, cz = 0.35, 1.55, 4.3; lx, ly, lz = 0, 0.95, -1.1
for f in range(sc.frame_start, sc.frame_end + 1):
    k = f / max(1, sc.frame_end); e = k * k * (3 - 2 * k)
    cam.location = B(cx - (0.45 * e - 0.2), cy - 0.12 * e, cz - 0.9 * e); cam.keyframe_insert("location", frame=f)
    tgt.location = B(lx - 0.12 * e, ly - 0.05 * e, lz); tgt.keyframe_insert("location", frame=f)

os.makedirs(out, exist_ok=True)
for f in range(max(start, sc.frame_start), min(end, sc.frame_end) + 1):
    sc.frame_set(f); sc.render.filepath = os.path.join(out, f"f_{f:04d}.jpg")
    bpy.ops.render.render(write_still=True)
    print("frame", f, flush=True)
