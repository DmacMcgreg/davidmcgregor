"""Agent-graph sculpture for the davidmcgregor.site hero. Blender 5.2, Cycles, background mode.

Brass nodes in a loose orbit around a clear glass sphere with a warm core. Brass rods link
neighbouring nodes; spokes run to the core and carry small beads inward. Two engraved rings
orbit the whole piece. The film is transparent so the page's marble shader shows around it.

  blender -b --factory-startup --python-exit-code 1 -P design/blender/sculpture.py -- \
      OUT_DIR SHOT SIZE SAMPLES [FIRST END]

SHOT is `turn` (frames FIRST..END-1 of a 72-frame, 360-degree loop) or `still` (one
three-quarter view, frame FIRST). Set USE_METAL=1 to render on the Mac GPU.
"""
import bpy
import os
import random
import sys
from math import cos, pi, radians, sin, sqrt, tau
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
out, shot, size, samples = args[0], args[1], int(args[2]), int(args[3])
first = int(args[4]) if len(args) > 4 else 0
end = int(args[5]) if len(args) > 5 else first + 1
LOOP = 72

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.render.resolution_x = scene.render.resolution_y = size
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.use_persistent_data = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.compression = 15
scene.cycles.samples = samples
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 8
scene.cycles.glossy_bounces = 4
scene.cycles.transmission_bounces = 8
scene.cycles.transparent_max_bounces = 8
for attr, value in (('film_transparent_glass', True), ('film_transparent_roughness', 0.12)):
    if hasattr(scene.cycles, attr):
        setattr(scene.cycles, attr, value)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'

world = bpy.data.worlds.new('Navy')
world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value = (0.006, 0.012, 0.03, 1)
bg.inputs['Strength'].default_value = 1.0
scene.world = world


def rgb(value):
    return tuple((n / 255) ** 2.2 for n in bytes.fromhex(value)) + (1,)


def finish(name, color, rough=0.2, metal=0.0, coat=0.0, glass=False, glow=0.0, ior=1.45):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    p = mat.node_tree.nodes.get('Principled BSDF').inputs
    p['Base Color'].default_value = rgb(color)
    p['Roughness'].default_value = rough
    p['Metallic'].default_value = metal
    p['Coat Weight'].default_value = coat
    if glass:
        p['Transmission Weight'].default_value = 1.0
        p['IOR'].default_value = ior
    if glow:
        p['Emission Color'].default_value = rgb(color)
        p['Emission Strength'].default_value = glow
    return mat


brass = finish('Polished brass', 'e3b25a', 0.13, 1.0)
satin = finish('Satin brass', 'd2a050', 0.24, 1.0)
enamel = finish('Navy enamel', '0b1a33', 0.2, 0.0, coat=1.0)
clear = finish('Clear glass', 'f2f6ff', 0.015, glass=True)
frost = finish('Frosted glass', 'f4ede2', 0.22, glass=True)
core = finish('Core', 'ffb23e', 0.35, metal=0.4, glow=2.4)

rig = bpy.data.objects.new('Rig', None)
scene.collection.objects.link(rig)


def smooth(obj):
    for poly in obj.data.polygons:
        poly.use_smooth = True


def sphere(name, pos, r, mat, parent=rig):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=r, location=pos)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    smooth(obj)
    obj.parent = parent
    return obj


def rod(name, a, b, r, mat, parent=rig):
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=r, depth=d.length, location=(a + b) / 2)
    obj = bpy.context.active_object
    obj.name = name
    obj.rotation_euler = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_euler()
    obj.data.materials.append(mat)
    smooth(obj)
    obj.parent = parent
    return obj


def ring(name, major, minor, mat, tilt):
    holder = bpy.data.objects.new(name + ' tilt', None)
    scene.collection.objects.link(holder)
    holder.parent = rig
    holder.rotation_euler = tilt
    spin = bpy.data.objects.new(name + ' spin', None)
    scene.collection.objects.link(spin)
    spin.parent = holder
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=192, minor_segments=20)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    smooth(obj)
    obj.parent = spin
    # Two small brass beads ride each ring, and an enamel collar marks its seam.
    for i, t in enumerate((0.0, 0.5)):
        sphere(f'{name} bead {i}', (major * cos(t * tau), major * sin(t * tau), 0), minor * 3.2,
               brass, parent=spin)
    collar = sphere(f'{name} collar', (major * cos(1.1), major * sin(1.1), 0), minor * 2.4,
                    enamel, parent=spin)
    return spin


# Core: a clear sphere, a warm inner light, a thin brass equator.
sphere('Glass', (0, 0, 0), 0.31, clear)
sphere('Core', (0, 0, 0), 0.095, core)
glow_data = bpy.data.lights.new('Core glow', 'POINT')
glow_data.energy = 22
glow_data.color = (1.0, 0.62, 0.25)
glow_data.shadow_soft_size = 0.09
glow_obj = bpy.data.objects.new('Core glow', glow_data)
scene.collection.objects.link(glow_obj)
glow_obj.parent = rig
bpy.ops.mesh.primitive_torus_add(major_radius=0.312, minor_radius=0.006,
                                 major_segments=160, minor_segments=12)
band = bpy.context.active_object
band.data.materials.append(brass)
smooth(band)
band.parent = rig

# Nodes on a jittered Fibonacci sphere.
rng = random.Random(1907)
N = 16
nodes = []
golden = pi * (3 - sqrt(5))
for i in range(N):
    y = 1 - (i + 0.5) / N * 2
    rad = sqrt(1 - y * y)
    th = golden * i
    dist = 0.78 + rng.uniform(-0.1, 0.16)
    p = Vector((cos(th) * rad, sin(th) * rad, y * 0.86)) * dist
    r = (0.085, 0.062, 0.062, 0.044, 0.044, 0.038)[i % 6]
    mat = enamel if i in (3, 8, 13) else brass
    nodes.append((p, r))
    sphere(f'Node {i}', p, r, mat)

# Links: each node to its two nearest neighbours; three of them are frosted glass.
pairs = set()
for i, (p, _) in enumerate(nodes):
    near = sorted(range(N), key=lambda j: (nodes[j][0] - p).length if j != i else 9)[:2]
    for j in near:
        pairs.add((min(i, j), max(i, j)))
for k, (i, j) in enumerate(sorted(pairs)):
    glassy = k % 7 == 3
    rod(f'Link {i}-{j}', nodes[i][0], nodes[j][0], 0.016 if glassy else 0.0085,
        frost if glassy else satin)

# Spokes from five nodes into the core, each carrying one bead.
spokes = [0, 4, 7, 10, 14]
beads = []
for s in spokes:
    p = nodes[s][0]
    inner = p.normalized() * 0.11
    rod(f'Spoke {s}', p, inner, 0.0065, satin)
    beads.append((sphere(f'Bead {s}', p, 0.02, brass), p, inner, rng.random()))

ring_a = ring('Ring A', 1.08, 0.0075, brass, (radians(72), radians(8), 0))
ring_b = ring('Ring B', 1.2, 0.0055, satin, (radians(-58), radians(-24), radians(30)))

# Lights: warm key from the upper left, cool silver-blue rim from the back right.


def point(obj, target=(0, 0, 0)):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()


def softbox(name, pos, color, energy, w, h):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy = energy
    data.color = rgb(color)[:3]
    data.shape = 'RECTANGLE'
    data.size = w
    data.size_y = h
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = pos
    point(obj)
    return obj


softbox('Key', (-4.2, -4.6, 5.4), 'ffdcae', 1250, 3.6, 3.6)
softbox('Rim', (4.4, 4.2, 2.6), '8ea8e6', 1500, 3.2, 2.6)
softbox('Fill', (1.5, -5.5, -1.8), 'b9c6ee', 160, 4.0, 2.0)
softbox('Strip', (-5.5, 0.8, 1.2), 'fff0da', 420, 0.5, 5.0)
softbox('Top', (0.5, 1.0, 6.0), 'ffe8c8', 300, 2.0, 2.0)
softbox('Card', (2.6, -4.6, 3.2), 'fff3e2', 650, 2.6, 1.1)
softbox('Low card', (-2.8, -4.2, -2.6), 'ffe0b8', 260, 2.4, 0.8)

cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Lens'))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.lens = 65
elev = radians(13)
cam.location = (0, -5.6 * cos(elev), 5.6 * sin(elev))
point(cam, (0, 0, 0.02))


def pose(f):
    t = (f % LOOP) / LOOP
    rig.rotation_euler = (0, 0, t * tau)
    ring_a.rotation_euler = (0, 0, t * tau)
    ring_b.rotation_euler = (0, 0, -t * tau)
    for obj, a, b, off in beads:
        u = (t + off) % 1.0
        obj.location = a.lerp(b, u)
        obj.scale = (1 - 0.55 * u,) * 3


if os.getenv('USE_METAL'):
    pref = bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type = 'METAL'
    pref.refresh_devices()
    for device in pref.devices:
        device.use = device.type == 'METAL'
    scene.cycles.device = 'GPU'

os.makedirs(out, exist_ok=True)


def save(name):
    scene.render.filepath = os.path.join(out, name + '.png')
    bpy.ops.render.render(write_still=True)


if shot == 'turn':
    for f in range(first, end):
        pose(f)
        save('turn%03d' % f)
elif shot == 'still':
    pose(first)
    save('still%03d' % first)
else:
    raise SystemExit(f'unknown shot {shot!r}')
