"""
Blender 4.0 headless pipeline: REAL skinned chibi fighter for Brawl Amped.

Run:
    blender -b -P scripts/build_skinned_fighter.py

Output:
    public/models/fighter_skinned.glb   (target < 600 KB)

What it builds
--------------
* One chibi humanoid mesh (~2.2 heads tall, 48 rig-units high, same units as
  src/scene3d.js) with 5 material slots: Skin, Body, Accent, Hair, Eyes.
  The head reuses the exact sculpt formula of `Head` in chibi_fighter.glb so the
  procedural faceDecal / Blender headgear from scene3d.js fit it 1:1.
* An Armature with 19 deform bones:
      hips > spine > chest > neck > head
      chest > shoulder_L/R > upperarm_L/R > lowerarm_L/R > hand_L/R
      hips  > upperleg_L/R > lowerleg_L/R > foot_L/R
  (anatomical sides: character faces -Y in Blender (= +Z in three.js), so *_L is +X).
* Automatic-weights parenting (bone heat) + deterministic fix-ups:
  head/hair/eyes rigid to `head`, fists rigid to `hand_*`, boots rigid to `foot_*`,
  nearest-bone fallback for any vertex bone-heat could not solve, max 4 influences.
* Keyframed Actions with snappy anime timing (anticipation -> overshoot -> settle):
      idle run jump fall punch1 punch2 punch3 kick smash hurt dodge victory ko guard
  exported as separate glTF animations (export_animation_mode='ACTIONS').

Pose authoring convention (see `bone_quat`): every rotation is written in
ARMATURE axes at rest (X = character's left, Y = back, Z = up) and converted to
bone-local quaternions, so poses are readable regardless of bone roll.
"""

import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector, Matrix, Quaternion, Euler
from mathutils.bvhtree import BVHTree

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
OUT_DIR = os.path.join(ROOT_DIR, "public", "models")
OUT_GLB = os.path.join(OUT_DIR, "fighter_skinned.glb")

FPS = 30
ARM_REST_OUT = 35.0  # A-pose: upper arms rest 35 deg away from the body
HEAD_CENTER = Vector((0.0, 0.0, 39.2))  # == scene3d.js body.y(20) + headY(19.2)

SA = math.sin(math.radians(ARM_REST_OUT))
CA = math.cos(math.radians(ARM_REST_OUT))

# ----------------------------------------------------------------------------
# Skeleton layout (rig units, Blender Z-up, front = -Y)
# ----------------------------------------------------------------------------
def arm_dir(side):
    return Vector((side * SA, 0.0, -CA))


def build_bone_table():
    t = {}
    t["hips"] = ((0, 0, 13.5), (0, 0, 17.5), None)
    t["spine"] = ((0, 0, 17.5), (0, 0, 22.5), "hips")
    t["chest"] = ((0, 0, 22.5), (0, 0, 28.4), "spine")
    t["neck"] = ((0, 0, 28.4), (0, 0, 30.6), "chest")
    t["head"] = ((0, 0, 30.6), (0, 0, 46.0), "neck")
    for sfx, side in (("L", 1), ("R", -1)):
        d = arm_dir(side)
        sh = Vector((side * 10.2, 0, 26.4))
        el = sh + d * 6.0
        wr = el + d * 5.0
        ht = wr + d * 3.6
        t["shoulder_" + sfx] = ((side * 1.8, 0, 26.6), tuple(sh), "chest")
        t["upperarm_" + sfx] = (tuple(sh), tuple(el), "shoulder_" + sfx)
        t["lowerarm_" + sfx] = (tuple(el), tuple(wr), "upperarm_" + sfx)
        t["hand_" + sfx] = (tuple(wr), tuple(ht), "lowerarm_" + sfx)
        t["upperleg_" + sfx] = ((side * 4.5, 0, 13.0), (side * 4.5, 0, 7.6), "hips")
        t["lowerleg_" + sfx] = ((side * 4.5, 0, 7.6), (side * 4.5, 0, 2.4), "upperleg_" + sfx)
        t["foot_" + sfx] = ((side * 4.5, 0, 2.4), (side * 4.5, -4.2, 0.6), "lowerleg_" + sfx)
    return t


BONES = build_bone_table()
BONE_ORDER = [
    "hips", "spine", "chest", "neck", "head",
    "shoulder_L", "upperarm_L", "lowerarm_L", "hand_L",
    "shoulder_R", "upperarm_R", "lowerarm_R", "hand_R",
    "upperleg_L", "lowerleg_L", "foot_L",
    "upperleg_R", "lowerleg_R", "foot_R",
]

# ----------------------------------------------------------------------------
# Scene / materials
# ----------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.armatures, bpy.data.actions):
        for block in list(coll):
            coll.remove(block)


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def make_mat(name, hex_val, rough=0.6, metal=0.0):
    h = hex_val.lstrip("#")
    rgb = [srgb_to_linear(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    m.diffuse_color = (rgb[0], rgb[1], rgb[2], 1.0)
    return m


MAT_NAMES = ["Skin", "Body", "Accent", "Hair", "Eyes"]
SKIN, BODY, ACCENT, HAIR, EYES = range(5)


def make_materials():
    return [
        make_mat("Skin", "#ffd7b8", 0.55),
        make_mat("Body", "#e23b3b", 0.5),
        make_mat("Accent", "#1f2a52", 0.55),
        make_mat("Hair", "#2a2140", 0.45),
        make_mat("Eyes", "#101528", 0.3),
    ]


# ----------------------------------------------------------------------------
# Mesh helpers
# ----------------------------------------------------------------------------
def limb_frame(origin, zdir):
    """Matrix mapping local (x, y, z) -> world; local +Z along zdir, local Y ~ world Y."""
    z = Vector(zdir).normalized()
    y = Vector((0, 1, 0))
    if abs(y.dot(z)) > 0.95:
        y = Vector((0, 0, 1))
    y = (y - z * y.dot(z)).normalized()
    x = y.cross(z).normalized()
    m = Matrix((
        (x.x, y.x, z.x, origin[0]),
        (x.y, y.y, z.y, origin[1]),
        (x.z, y.z, z.z, origin[2]),
        (0, 0, 0, 1),
    ))
    return m


def loft(bm, rings, segs, mat_fn, tf=None, cap_start=True, cap_end=True, phase=0.0):
    """
    rings: list of (z, rx, ry[, cx, cy]) in local frame. Builds an elliptical loft.
    mat_fn(band_index, ring_a, ring_b) -> material index.
    """
    tf = tf or Matrix.Identity(4)
    vrings = []
    for r in rings:
        z, rx, ry = r[0], r[1], r[2]
        cx = r[3] if len(r) > 3 else 0.0
        cy = r[4] if len(r) > 4 else 0.0
        ring = []
        for i in range(segs):
            a = phase + 2.0 * math.pi * i / segs
            p = Vector((cx + math.cos(a) * rx, cy + math.sin(a) * ry, z))
            ring.append(bm.verts.new(tf @ p))
        vrings.append(ring)
    faces = []
    for k in range(len(vrings) - 1):
        ra, rb = vrings[k], vrings[k + 1]
        mi = mat_fn(k, rings[k], rings[k + 1])
        for i in range(segs):
            j = (i + 1) % segs
            f = bm.faces.new((ra[i], ra[j], rb[j], rb[i]))
            f.material_index = mi
            faces.append(f)
    if cap_start:
        r = rings[0]
        c = bm.verts.new(tf @ Vector((r[3] if len(r) > 3 else 0, r[4] if len(r) > 4 else 0, r[0])))
        mi = mat_fn(0, rings[0], rings[min(1, len(rings) - 1)])
        for i in range(segs):
            j = (i + 1) % segs
            f = bm.faces.new((vrings[0][j], vrings[0][i], c))
            f.material_index = mi
    if cap_end:
        r = rings[-1]
        c = bm.verts.new(tf @ Vector((r[3] if len(r) > 3 else 0, r[4] if len(r) > 4 else 0, r[0])))
        mi = mat_fn(len(rings) - 2, rings[-2], rings[-1])
        for i in range(segs):
            j = (i + 1) % segs
            f = bm.faces.new((vrings[-1][i], vrings[-1][j], c))
            f.material_index = mi
    return faces


def new_object(name, bm, mats, rigid_group=None, subsurf=1):
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    if rigid_group:
        vg = obj.vertex_groups.new(name=rigid_group)
        vg.add(list(range(len(me.vertices))), 1.0, "REPLACE")
    if subsurf > 0:
        mod = obj.modifiers.new("Subsurf", "SUBSURF")
        mod.levels = subsurf
        mod.render_levels = subsurf
        bpy.context.view_layer.objects.active = obj
        for o in bpy.context.selected_objects:
            o.select_set(False)
        obj.select_set(True)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()
    return obj


# ----------------------------------------------------------------------------
# Body part builders
# ----------------------------------------------------------------------------
def head_point(nx, ny, nz):
    """Exact chibi_fighter.glb `Head` cage formula (pre-subsurf L2)."""
    rx, ry, rz = 11.75, 11.30, 10.88
    x, y, z = nx * rx, ny * ry, nz * rz
    front = max(0.0, -ny)
    cheek = math.exp(-((nz + 0.22) / 0.34) ** 2) * (abs(nx) ** 1.2) * (0.4 + 0.6 * front)
    x *= 1.0 + 0.055 * cheek
    y -= 0.34 * cheek * front
    if nz < -0.25:
        jaw_t = min(1.0, (-nz - 0.25) / 0.75)
        x *= 1.0 - 0.16 * (jaw_t ** 1.35)
        chin_center = math.exp(-(nx / 0.42) ** 2)
        z -= 0.48 * (jaw_t ** 1.5) * chin_center * (0.35 + 0.65 * front)
        y -= 0.24 * (jaw_t ** 1.4) * chin_center * front
    brow = math.exp(-((nz - 0.30) / 0.22) ** 2) * (front ** 1.5)
    y -= 0.26 * brow * (0.7 + 0.3 * math.cos(nx * math.pi))
    back_top = max(0.0, ny) * max(0.0, nz + 0.15)
    y += 0.38 * back_top
    z += 0.22 * back_top
    return Vector((x, y, z))


def build_head(mats):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)
    for v in bm.verts:
        p = v.co.normalized()
        v.co = head_point(p.x, p.y, p.z) + HEAD_CENTER
    for f in bm.faces:
        f.material_index = SKIN
    return new_object("Head", bm, mats, rigid_group="RIGID_head", subsurf=2)


def surface_point(bvh, direction, inset=0.0):
    d = Vector(direction).normalized()
    hit = bvh.ray_cast(HEAD_CENTER, d)
    if hit[0] is None:
        return HEAD_CENTER + d * 10.0
    return hit[0] - d * inset


def build_hair(mats, head_obj):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(head_obj, depsgraph)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)
    for v in bm.verts:
        p = v.co.normalized()
        v.co = head_point(p.x, p.y, p.z) * 1.085 + HEAD_CENTER + Vector((0, 0.25, 0.55))
        v.tag = False
        v.normal_update()
    # Remove faces below the hairline (high forehead in front, low nape behind)
    kill = []
    for f in bm.faces:
        c = (f.calc_center_median() - HEAD_CENTER)
        n = c.normalized()
        t = (1.0 - n.y) * 0.5  # 1 = front (-Y), 0 = back
        cut = -0.62 + (0.30 + 0.62) * t
        if n.z < cut:
            kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    for f in bm.faces:
        f.material_index = HAIR

    def spike(direction, length, radius, bend=(0, 0, 0)):
        d = Vector(direction).normalized()
        base = surface_point(bvh, d, inset=1.6)
        tip_dir = (d + Vector(bend)).normalized()
        tf = limb_frame(base, tip_dir)
        rings = [
            (0.0, radius, radius * 0.8),
            (length * 0.45, radius * 0.62, radius * 0.5),
            (length * 0.85, radius * 0.2, radius * 0.16),
            (length, radius * 0.05, radius * 0.05),
        ]
        loft(bm, rings, 6, lambda *a: HAIR, tf=tf, cap_start=True, cap_end=True)

    # Crown & back spikes (big swept-back anime spikes)
    spike((0.0, 0.25, 1.0), 13.0, 4.4, (0, 0.9, 0.1))
    spike((0.5, 0.4, 0.85), 12.0, 4.1, (0.35, 0.9, 0))
    spike((-0.5, 0.4, 0.85), 12.0, 4.1, (-0.35, 0.9, 0))
    spike((0.0, 1.0, 0.45), 12.5, 4.3, (0, 0.6, -0.15))
    spike((0.7, 0.8, 0.25), 10.5, 3.9, (0.35, 0.6, -0.3))
    spike((-0.7, 0.8, 0.25), 10.5, 3.9, (-0.35, 0.6, -0.3))
    spike((0.95, 0.2, 0.35), 8.5, 3.4, (0.45, 0.4, -0.5))
    spike((-0.95, 0.2, 0.35), 8.5, 3.4, (-0.45, 0.4, -0.5))
    spike((0.25, -0.15, 1.0), 10.0, 3.8, (0.2, 0.3, 0.3))
    spike((-0.25, -0.15, 1.0), 10.0, 3.8, (-0.2, 0.3, 0.3))
    # Front bangs falling over the forehead
    spike((0.0, -0.6, 0.8), 7.4, 2.9, (0, -0.8, -1.1))
    spike((0.45, -0.52, 0.75), 7.0, 2.7, (0.3, -0.8, -1.1))
    spike((-0.45, -0.52, 0.75), 7.0, 2.7, (-0.3, -0.8, -1.1))
    obj = new_object("Hair", bm, mats, rigid_group="RIGID_head", subsurf=1)
    return obj


def build_eyes(mats, head_obj):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(head_obj, depsgraph)
    bm = bmesh.new()
    for side in (1, -1):
        d = Vector((side * 0.36, -1.0, -0.06))
        p = surface_point(bvh, d, inset=0.45)
        tf = limb_frame(p, Vector((0, -1, 0)))
        # Tall anime eye (local x ~ world x, local y ~ world z)
        rings = [
            (0.0, 1.55, 2.25),
            (0.45, 1.5, 2.2),
            (0.8, 1.15, 1.75),
            (0.95, 0.4, 0.6),
        ]
        loft(bm, rings, 10, lambda *a: EYES, tf=tf, cap_start=True, cap_end=True)
    return new_object("Eyes", bm, mats, rigid_group="RIGID_head", subsurf=1)


def build_torso(mats):
    bm = bmesh.new()
    rings = [
        (11.2, 4.2, 3.2),
        (12.6, 6.9, 5.0),
        (14.6, 7.6, 5.6),
        (16.6, 7.6, 5.6),
        (17.3, 8.0, 6.0),   # shirt hem flare
        (19.4, 7.0, 5.3),
        (22.0, 7.6, 5.7),
        (24.6, 8.5, 6.1),
        (26.6, 8.7, 6.0),
        (28.0, 7.4, 5.2),
        (28.9, 4.6, 3.9),
        (29.8, 3.5, 3.3),
        (32.6, 3.3, 3.1),
    ]

    def mat_fn(k, a, b):
        top = b[0]
        if top <= 16.65:
            return ACCENT
        if top <= 28.05:
            return BODY
        return SKIN

    loft(bm, rings, 12, mat_fn)
    # Belt band (Accent) sitting cleanly proud of waist with zero back z-fighting
    belt_rings = [(16.5, 8.2, 6.2), (16.9, 8.55, 6.55), (17.9, 8.45, 6.45), (18.3, 7.9, 5.95)]
    loft(bm, belt_rings, 12, lambda *a: ACCENT, cap_start=False, cap_end=False)
    return new_object("Torso", bm, mats, subsurf=1)


def build_arm(mats, side, sfx):
    bm = bmesh.new()
    sh = Vector(BONES["upperarm_" + sfx][0])
    tf = limb_frame(sh, arm_dir(side))
    rings = [
        (-1.8, 2.2, 2.2),
        (0.0, 3.1, 3.0),
        (1.6, 3.2, 3.1),
        (3.4, 2.9, 2.8),
        (4.5, 2.85, 2.75),
        (4.9, 2.55, 2.45),
        (6.0, 2.45, 2.4),
        (7.6, 2.45, 2.35),
        (9.6, 2.2, 2.15),
        (10.1, 2.55, 2.5),
        (11.2, 2.6, 2.55),
        (11.6, 2.0, 2.0),
    ]

    def mat_fn(k, a, b):
        top = b[0]
        if top <= 4.55:
            return BODY
        if top <= 9.65:
            return SKIN
        return ACCENT

    loft(bm, rings, 8, mat_fn, tf=tf)
    return new_object("Arm" + sfx, bm, mats, subsurf=1)


def build_fist(mats, side, sfx):
    bm = bmesh.new()
    wr = Vector(BONES["hand_" + sfx][0])
    tf = limb_frame(wr, arm_dir(side))
    rings = [
        (-0.4, 1.7, 1.7),
        (0.3, 2.7, 2.5),
        (1.3, 3.15, 3.0),
        (2.6, 3.25, 3.1),
        (3.7, 2.85, 2.7),
        (4.3, 1.7, 1.6),
    ]
    loft(bm, rings, 8, lambda *a: ACCENT, tf=tf)
    # Thumb nub
    thumb_base = tf @ Vector((0, -2.3, 1.6))
    ttf = limb_frame(thumb_base, (tf.to_3x3() @ Vector((0, -0.6, 1))).normalized())
    loft(bm, [(0, 1.1, 1.0), (1.2, 1.05, 0.95), (2.0, 0.6, 0.55)], 6, lambda *a: ACCENT, tf=ttf)
    return new_object("Fist" + sfx, bm, mats, rigid_group="RIGID_hand_" + sfx, subsurf=1)


def build_leg(mats, side, sfx):
    bm = bmesh.new()
    hip = Vector(BONES["upperleg_" + sfx][0])
    tf = limb_frame(hip, Vector((0, 0, -1)))
    rings = [
        (-1.8, 2.6, 2.6),
        (0.0, 3.5, 3.5),
        (2.0, 3.6, 3.6),
        (4.0, 3.15, 3.2),
        (5.4, 2.9, 3.0),
        (6.8, 2.8, 2.9),
        (8.4, 2.7, 2.7),
        (9.8, 2.75, 2.75),
        (10.8, 2.3, 2.3),
    ]
    loft(bm, rings, 8, lambda *a: ACCENT, tf=tf)
    return new_object("Leg" + sfx, bm, mats, subsurf=1)


def build_boot(mats, side, sfx):
    bm = bmesh.new()
    x = side * 4.5
    rings = [
        (6.8, 3.15, 3.25, x, 0.3),
        (6.2, 3.45, 3.55, x, 0.2),
        (4.0, 3.5, 3.9, x, -0.4),
        (2.2, 3.75, 5.3, x, -1.7),
        (0.9, 3.85, 5.8, x, -2.1),
        (0.0, 3.4, 5.2, x, -2.0),
    ]

    def mat_fn(k, a, b):
        return ACCENT if k == 0 else BODY

    loft(bm, rings, 12, mat_fn, phase=math.pi / 12)
    return new_object("Boot" + sfx, bm, mats, rigid_group="RIGID_foot_" + sfx, subsurf=1)


# ----------------------------------------------------------------------------
# Armature + skinning
# ----------------------------------------------------------------------------
def build_armature():
    arm = bpy.data.armatures.new("FighterRig")
    obj = bpy.data.objects.new("FighterArmature", arm)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    for o in bpy.context.selected_objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for name in BONE_ORDER:
        head, tail, parent = BONES[name]
        eb = arm.edit_bones.new(name)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        eb.roll = 0.0
        eb.use_deform = True
        if parent:
            eb.parent = arm.edit_bones[parent]
            eb.use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-9, ab.dot(ab))))
    return (p - (a + ab * t)).length


def skin_mesh(mesh_obj, arm_obj):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    mesh_obj.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    me = mesh_obj.data
    vgs = mesh_obj.vertex_groups
    bone_names = set(BONE_ORDER)
    idx_to_name = {vg.index: vg.name for vg in vgs}
    for name in BONE_ORDER:
        if name not in vgs:
            vgs.new(name=name)
    idx_to_name = {vg.index: vg.name for vg in vgs}
    name_to_vg = {vg.name: vg for vg in vgs}

    rigid_map = {
        "RIGID_head": "head",
        "RIGID_hand_L": "hand_L", "RIGID_hand_R": "hand_R",
        "RIGID_foot_L": "foot_L", "RIGID_foot_R": "foot_R",
    }
    segs = {n: (Vector(BONES[n][0]), Vector(BONES[n][1])) for n in BONE_ORDER}

    unsolved = 0
    final = []
    for v in me.vertices:
        weights = {}
        rigid = None
        for g in v.groups:
            nm = idx_to_name.get(g.group)
            if nm in rigid_map and g.weight > 0.5:
                rigid = rigid_map[nm]
            elif nm in bone_names and g.weight > 1e-4:
                weights[nm] = g.weight
        if rigid:
            weights = {rigid: 1.0}
        elif sum(weights.values()) < 1e-3:
            unsolved += 1
            ds = sorted(((seg_dist(v.co, a, b), n) for n, (a, b) in segs.items()))[:2]
            w0 = 1.0 / max(1e-3, ds[0][0]) ** 4
            w1 = 1.0 / max(1e-3, ds[1][0]) ** 4
            weights = {ds[0][1]: w0, ds[1][1]: w1}
        top = sorted(weights.items(), key=lambda kv: -kv[1])[:4]
        s = sum(w for _, w in top)
        final.append([(n, w / s) for n, w in top])

    # Rewrite all bone groups cleanly
    for name in BONE_ORDER:
        name_to_vg[name].remove(list(range(len(me.vertices))))
    for vi, lst in enumerate(final):
        for n, w in lst:
            if w > 1e-4:
                name_to_vg[n].add([vi], w, "REPLACE")
    for rg in list(rigid_map.keys()):
        if rg in vgs:
            vgs.remove(vgs[rg])
    print(f"[skin] vertices={len(me.vertices)} nearest-bone fallback={unsolved}")


# ----------------------------------------------------------------------------
# Pose authoring
# ----------------------------------------------------------------------------
def E(rx=0.0, ry=0.0, rz=0.0):
    """Armature-axis rotation: Y applied first, then X, then Z."""
    return Euler((math.radians(rx), math.radians(ry), math.radians(rz)), "YXZ").to_quaternion()


def arm_q(side, fwd, out, yaw):
    # fwd: + swings arm forward; out: abduction from hanging; yaw: + rotates inward
    return E(-fwd, side * (ARM_REST_OUT - out), -side * yaw)


def elbow_q(side, bend):
    axis = Vector((CA, 0.0, side * SA))
    return Quaternion(axis, math.radians(-bend))


def leg_q(side, fwd, out, yaw):
    return E(-fwd, -side * out, side * yaw)


NEUTRAL = {
    "hips": {"loc": (0, 0, 0), "rot": (0, 0, 0), "pivot": None},
    "spine": (0, 0, 0), "chest": (0, 0, 0), "neck": (0, 0, 0), "head": (0, 0, 0),
    "shL": (0, 0, 0), "shR": (0, 0, 0),
    "armL": (0, 8, 0, 12), "armR": (0, 8, 0, 12),
    "handL": (0, 0, 0), "handR": (0, 0, 0),
    "legL": (0, 3, 0, 0, 0), "legR": (0, 3, 0, 0, 0),
}


def P(base=None, **kw):
    import copy
    p = copy.deepcopy(base if base is not None else NEUTRAL)
    for k, v in kw.items():
        if k == "hips":
            hp = dict(p["hips"])
            hp.update(v)
            p["hips"] = hp
        else:
            p[k] = v
    return p


def mirror(p):
    import copy
    m = copy.deepcopy(p)
    m["armL"], m["armR"] = p["armR"], p["armL"]
    m["legL"], m["legR"] = p["legR"], p["legL"]
    m["handL"], m["handR"] = p["handR"], p["handL"]
    sl, sr = p["shR"], p["shL"]
    m["shL"] = (sl[0], -sl[1], -sl[2])
    m["shR"] = (sr[0], -sr[1], -sr[2])
    for k in ("spine", "chest", "neck", "head"):
        a = p[k]
        m[k] = (a[0], -a[1], -a[2])
    h = p["hips"]
    m["hips"] = {
        "loc": (-h["loc"][0], h["loc"][1], h["loc"][2]),
        "rot": (h["rot"][0], -h["rot"][1], -h["rot"][2]),
        "pivot": h.get("pivot"),
    }
    return m


def pose_quats(p):
    q = {}
    hr = p["hips"]["rot"]
    q["hips"] = E(*hr)
    for k in ("spine", "chest", "neck", "head"):
        q[k] = E(*p[k])
    q["shoulder_L"] = E(*p["shL"])
    q["shoulder_R"] = E(*p["shR"])
    for sfx, side in (("L", 1), ("R", -1)):
        fwd, out, yaw, bend = p["arm" + sfx]
        q["upperarm_" + sfx] = arm_q(side, fwd, out, yaw)
        q["lowerarm_" + sfx] = elbow_q(side, bend)
        hx, hy, hz = p["hand" + sfx]
        q["hand_" + sfx] = E(hx, side * hy, side * hz)
        lf, lo, ly, knee, foot = p["leg" + sfx]
        q["upperleg_" + sfx] = leg_q(side, lf, lo, ly)
        q["lowerleg_" + sfx] = E(knee, 0, 0)
        q["foot_" + sfx] = E(foot, 0, 0)
    return q


class Keyer:
    def __init__(self, arm_obj):
        self.obj = arm_obj
        self.rest = {}
        for b in arm_obj.data.bones:
            self.rest[b.name] = b.matrix_local.to_quaternion()
        self.hips_head = Vector(BONES["hips"][0])
        for pb in arm_obj.pose.bones:
            pb.rotation_mode = "QUATERNION"

    def begin(self, name, ground=None):
        """ground: 'snap' keeps the lowest foot planted on the floor, 'floor' only prevents sinking."""
        self.ground = ground
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        self.obj.animation_data_create()
        self.obj.animation_data.action = act
        self.prev = {}
        self.action = act
        return act

    def key(self, frame, p):
        q = pose_quats(p)
        for name in BONE_ORDER:
            r = self.rest[name]
            ql = r.inverted() @ q[name] @ r
            ql.normalize()
            pv = self.prev.get(name)
            if pv is not None and pv.dot(ql) < 0:
                ql.negate()
            self.prev[name] = ql.copy()
            pb = self.obj.pose.bones[name]
            pb.rotation_quaternion = ql
            pb.keyframe_insert("rotation_quaternion", frame=frame, group=name)
        hp = p["hips"]
        loc = Vector(hp["loc"])
        if hp.get("pivot") is not None:
            c = Vector(hp["pivot"]) - self.hips_head
            loc += c - (q["hips"] @ c)
        r = self.rest["hips"]
        pbh = self.obj.pose.bones["hips"]
        pbh.location = r.inverted() @ loc
        mode = p.get("ground", self.ground)
        if mode:
            minz = self.lowest_sole()
            if mode == "snap" or (mode == "floor" and minz < 0.0):
                loc.z -= minz
                pbh.location = r.inverted() @ loc
        pbh.keyframe_insert("location", frame=frame, group="hips")

    def lowest_sole(self):
        """FK-evaluate the pose and return the lowest boot toe/heel height."""
        bpy.context.view_layer.update()
        lo = 1e9
        for sfx, side in (("L", 1), ("R", -1)):
            pb = self.obj.pose.bones["foot_" + sfx]
            rest_inv = self.obj.data.bones["foot_" + sfx].matrix_local.inverted()
            for pt in ((side * 4.5, -7.2, 0.0), (side * 4.5, 2.2, 0.0),
                       (side * 7.6, -2.5, 0.0), (side * 1.4, -2.5, 0.0)):
                w = pb.matrix @ (rest_inv @ Vector(pt))
                lo = min(lo, w.z)
        return lo

    def end(self, cyclic=False):
        act = self.action
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
                kp.handle_left_type = "AUTO_CLAMPED"
                kp.handle_right_type = "AUTO_CLAMPED"
            fc.update()
        track = self.obj.animation_data.nla_tracks.new()
        track.name = act.name
        strip = track.strips.new(act.name, int(act.frame_range[0]), act)
        strip.name = act.name
        track.mute = True
        self.obj.animation_data.action = None


# ----------------------------------------------------------------------------
# Animation library (snappy anime timing @ 30 fps)
# ----------------------------------------------------------------------------
GUARD = P(
    hips={"loc": (0, 0.3, -1.1), "rot": (0, 0, 6)},
    spine=(6, 0, -4), chest=(4, 0, -6), neck=(-2, 0, 2), head=(-6, 0, 4),
    shL=(0, 0, -4), shR=(0, 0, 4),
    armL=(52, 10, 18, 112), armR=(40, 14, 14, 120),
    handL=(-10, 0, 0), handR=(-10, 0, 0),
    legL=(14, 7, 6, 24, -8), legR=(-10, 7, 10, 20, 2),
)


def build_actions(k):
    acts = []

    # ---- idle (loop, 1.2 s): springy fighting-stance bounce + breathing ----
    k.begin("idle", ground='snap')
    down = P(GUARD,
             hips={"loc": (0, 0.3, -2.3), "rot": (0, 0, 7)},
             spine=(9, 0, -4), chest=(6, 0, -6), head=(-9, 0, 4),
             armL=(48, 11, 18, 120), armR=(36, 15, 14, 128),
             legL=(20, 7, 6, 36, -14), legR=(-4, 7, 10, 32, -6))
    up = P(GUARD, hips={"loc": (0, 0.3, -0.6), "rot": (0, 0, 5)}, chest=(3, 0, -5),
           armL=(54, 10, 18, 108), armR=(42, 13, 14, 116))
    k.key(0, GUARD)
    k.key(9, down)
    k.key(18, up)
    k.key(27, down)
    k.key(36, GUARD)
    k.end(cyclic=True)
    acts.append("idle")

    # ---- run (loop, 0.53 s): hard forward lean, big arm pump ----
    k.begin("run", ground='snap')
    lean = dict(spine=(16, 0, 0), chest=(8, 0, 0), neck=(-6, 0, 0), head=(-10, 0, 0))
    c1 = P(hips={"loc": (0, 0, -1.6), "rot": (4, 0, -8)}, **lean,
           armL=(-45, 12, 0, 95), armR=(62, 10, 10, 105),
           legL=(48, 3, 0, 22, -10), legR=(-38, 3, 0, 75, 25))
    p1 = P(hips={"loc": (0, 0, 0.6), "rot": (4, 0, 0)}, **lean,
           armL=(5, 10, 0, 100), armR=(10, 10, 5, 100),
           legL=(0, 3, 0, 18, 0), legR=(18, 3, 0, 105, 20))
    k.key(0, c1)
    k.key(4, p1)
    k.key(8, mirror(c1))
    k.key(12, mirror(p1))
    k.key(16, c1)
    k.end(cyclic=True)
    acts.append("run")

    # ---- jump (0.4 s, clamp): stretch takeoff -> overshoot -> anime tuck ----
    k.begin("jump", ground='floor')
    stretch = P(hips={"loc": (0, 0, 1.5)}, spine=(-6, 0, 0), chest=(-4, 0, 0), head=(-10, 0, 0),
                armL=(150, 18, 0, 20), armR=(-30, 30, 0, 30),
                legL=(-5, 3, 0, 8, 30), legR=(-12, 3, 0, 14, 35))
    tuck = P(hips={"loc": (0, 0, 1.0), "rot": (6, 0, 0)}, spine=(8, 0, 0), chest=(6, 0, 0), head=(-4, 0, 0),
             armL=(70, 26, 10, 110), armR=(30, 40, 0, 80),
             legL=(78, 6, 0, 115, 10), legR=(20, 6, 0, 70, 20))
    k.key(0, P(GUARD, hips={"loc": (0, 0.3, -3.2)}, spine=(14, 0, 0), legL=(26, 7, 6, 50, -18), legR=(10, 7, 6, 46, -14)))
    k.key(2, stretch)
    k.key(5, P(tuck, legL=(88, 6, 0, 125, 12), armL=(78, 26, 10, 118)))
    k.key(12, tuck)
    k.end()
    acts.append("jump")

    # ---- fall (loop, 0.67 s): arms up for balance, legs dangling ----
    k.begin("fall")
    f1 = P(hips={"loc": (0, 0, 0.5)}, spine=(-4, 0, 0), head=(6, 0, 0),
           armL=(40, 62, 0, 40), armR=(30, 66, 0, 48),
           legL=(22, 6, 0, 40, 25), legR=(-6, 6, 0, 20, 30))
    f2 = P(f1, armL=(46, 54, 0, 52), armR=(36, 58, 0, 58),
           legL=(14, 6, 0, 30, 30), legR=(2, 6, 0, 32, 25))
    k.key(0, f1)
    k.key(10, f2)
    k.key(20, f1)
    k.end(cyclic=True)
    acts.append("fall")

    # ---- punch1 (0.3 s): snap jab with lead (+X / weapon) hand ----
    k.begin("punch1", ground='snap')
    k.key(0, GUARD)
    k.key(2, P(GUARD, hips={"loc": (0, 0.6, -1.6), "rot": (0, 0, 14)}, chest=(2, 0, 10),
               armL=(30, 12, 10, 135)))
    k.key(4, P(GUARD, hips={"loc": (0, -1.2, -1.4), "rot": (4, 0, -12)}, spine=(10, 0, -8), chest=(6, 0, -22),
               head=(-10, 0, 14), armL=(96, 2, 10, -4), shL=(0, 0, -14), legL=(26, 7, 6, 30, -10)))
    k.key(5, P(GUARD, hips={"loc": (0, -1.0, -1.4), "rot": (4, 0, -10)}, spine=(10, 0, -8), chest=(6, 0, -18),
               head=(-10, 0, 12), armL=(90, 4, 10, 4), shL=(0, 0, -12), legL=(24, 7, 6, 30, -10)))
    k.key(9, GUARD)
    k.end()
    acts.append("punch1")

    # ---- punch2 (0.33 s): cross with rear hand, hips drive ----
    k.begin("punch2", ground='snap')
    k.key(0, GUARD)
    k.key(2, P(GUARD, hips={"loc": (0, 0.8, -1.8), "rot": (0, 0, -12)}, chest=(2, 0, -14),
               armR=(28, 14, 8, 138)))
    k.key(5, P(GUARD, hips={"loc": (0, -1.6, -1.6), "rot": (6, 0, 22)}, spine=(12, 0, 10), chest=(8, 0, 26),
               head=(-12, 0, -18), armR=(98, 0, 14, -4), shR=(0, 0, 14), armL=(40, 18, 10, 125),
               legR=(-18, 7, 20, 22, 10), legL=(22, 7, 6, 32, -10)))
    k.key(6, P(GUARD, hips={"loc": (0, -1.4, -1.6), "rot": (6, 0, 19)}, spine=(12, 0, 9), chest=(8, 0, 22),
               head=(-12, 0, -15), armR=(92, 2, 14, 4), shR=(0, 0, 12), armL=(42, 18, 10, 122),
               legR=(-18, 7, 20, 22, 10), legL=(22, 7, 6, 32, -10)))
    k.key(10, GUARD)
    k.end()
    acts.append("punch2")

    # ---- punch3 (0.47 s): crouch -> rising uppercut finisher ----
    k.begin("punch3", ground='floor')
    crouch = P(GUARD, hips={"loc": (0, 0.4, -4.6), "rot": (0, 0, 20)}, spine=(20, 0, 6), chest=(10, 0, 12),
               head=(-16, 0, 0), armL=(8, 14, 0, 95), armR=(48, 16, 14, 125),
               legL=(42, 9, 6, 70, -20), legR=(6, 9, 10, 60, -14))
    rise = P(GUARD, hips={"loc": (0, -0.6, 2.4), "rot": (-4, 0, -22)}, spine=(-14, 6, -10), chest=(-8, 4, -18),
             head=(-18, 0, 8), armL=(172, 4, 6, 18), shL=(0, -10, -10), armR=(-20, 30, 0, 80),
             legL=(10, 7, 6, 10, 20), legR=(-16, 7, 10, 8, 30))
    k.key(0, GUARD)
    k.key(3, crouch)
    k.key(6, rise)
    k.key(8, P(rise, hips={"loc": (0, -0.6, 2.8), "rot": (-6, 0, -24)}, armL=(178, 2, 6, 10)))
    k.key(14, GUARD)
    k.end()
    acts.append("punch3")

    # ---- kick (0.47 s): chambered roundhouse with the lead leg ----
    k.begin("kick", ground='snap')
    chamber = P(GUARD, hips={"loc": (0, 0.6, -0.6), "rot": (0, 0, 24)}, spine=(-4, -14, 10), chest=(0, -6, 6),
                armL=(30, 40, 10, 100), armR=(20, 50, 0, 90),
                legL=(82, 28, 0, 118, 20), legR=(-4, 6, 20, 22, 0))
    ext = P(GUARD, hips={"loc": (0, 0.4, 0.4), "rot": (0, 0, -38)}, spine=(-6, -26, -12), chest=(-2, -10, -8),
            head=(-4, 18, 18), armL=(-20, 60, 0, 40), armR=(40, 62, 0, 60),
            legL=(88, 44, 0, 2, 32), legR=(-6, 6, 30, 12, 8))
    k.key(0, GUARD)
    k.key(3, chamber)
    k.key(6, ext)
    k.key(8, P(ext, legL=(92, 46, 0, 0, 34), hips={"loc": (0, 0.4, 0.4), "rot": (0, 0, -42)}))
    k.key(11, P(chamber, hips={"loc": (0, 0.3, -1.0), "rot": (0, 0, 10)}))
    k.key(14, GUARD)
    k.end()
    acts.append("kick")

    # ---- smash (0.73 s): huge overhead wind-up -> double-fist slam ----
    k.begin("smash", ground='snap')
    wind = P(GUARD, hips={"loc": (0, 0.8, 0.6), "rot": (0, 0, 0)}, spine=(-16, 0, 0), chest=(-10, 0, 0),
             head=(-14, 0, 0), armL=(165, 22, 20, 45), armR=(165, 22, 20, 45),
             shL=(0, 0, -6), shR=(0, 0, 6), legL=(6, 9, 6, 10, 10), legR=(-6, 9, 6, 12, 10))
    slam = P(GUARD, hips={"loc": (0, -1.5, -5.4), "rot": (10, 0, 0)}, spine=(30, 0, 0), chest=(18, 0, 0),
             head=(-24, 0, 0), armL=(64, 8, 22, 8), armR=(64, 8, 22, 8),
             legL=(48, 10, 6, 80, -26), legR=(-14, 10, 8, 58, 6))
    k.key(0, GUARD)
    k.key(5, wind)
    k.key(8, P(wind, armL=(172, 24, 22, 52), armR=(172, 24, 22, 52), spine=(-20, 0, 0)))
    k.key(11, slam)
    k.key(13, P(slam, hips={"loc": (0, -1.5, -6.2), "rot": (12, 0, 0)}, spine=(36, 0, 0)))
    k.key(22, GUARD)
    k.end()
    acts.append("smash")

    # ---- hurt (0.33 s): violent snap-back recoil then partial recover ----
    k.begin("hurt", ground='snap')
    snap = P(GUARD, hips={"loc": (0, 2.2, -1.6), "rot": (-10, 0, 0)}, spine=(-22, 0, 6), chest=(-14, 0, 4),
             head=(-24, 8, 0), armL=(-6, 48, 0, 34), armR=(4, 54, 0, 40),
             legL=(22, 9, 6, 30, -10), legR=(-14, 9, 6, 28, 6))
    k.key(0, GUARD)
    k.key(2, snap)
    k.key(5, P(snap, spine=(-16, 0, 4), head=(-14, 6, 0)))
    k.key(10, P(GUARD, hips={"loc": (0, 1.0, -1.8), "rot": (-4, 0, 0)}, spine=(-4, 0, 2), head=(-6, 0, 0),
                armL=(30, 26, 10, 90), armR=(26, 28, 10, 96)))
    k.end()
    acts.append("hurt")

    # ---- dodge (0.4 s): tucked forward roll (360 deg around body centre) ----
    k.begin("dodge", ground='floor')
    tuckp = dict(spine=(32, 0, 0), chest=(24, 0, 0), neck=(10, 0, 0), head=(22, 0, 0),
                 armL=(60, 12, 10, 125), armR=(60, 12, 10, 125),
                 legL=(100, 6, 0, 140, 20), legR=(100, 6, 0, 140, 20))
    piv = (0, 0, 16.0)
    k.key(0, P(GUARD, hips={"loc": (0, 0, -3.5)}, spine=(22, 0, 0), legL=(40, 7, 6, 70, -20), legR=(24, 7, 6, 64, -14)))
    k.key(2, P(hips={"loc": (0, 0, -5.5), "rot": (40, 0, 0), "pivot": piv}, **tuckp))
    k.key(4, P(hips={"loc": (0, 0, -5.5), "rot": (130, 0, 0), "pivot": piv}, **tuckp))
    k.key(6, P(hips={"loc": (0, 0, -5.5), "rot": (220, 0, 0), "pivot": piv}, **tuckp))
    k.key(8, P(hips={"loc": (0, 0, -5.0), "rot": (310, 0, 0), "pivot": piv}, **tuckp))
    k.key(10, P(GUARD, hips={"loc": (0, 0, -3.0), "rot": (366, 0, 0), "pivot": piv}, spine=(18, 0, 0),
                legL=(36, 7, 6, 60, -18), legR=(20, 7, 6, 56, -12)))
    k.key(12, P(GUARD, hips={"loc": (0, 0.3, -1.1), "rot": (360, 0, 6), "pivot": piv}))
    k.end()
    acts.append("dodge")

    # ---- victory (loop, 1.0 s): heroic fist pump + hop ----
    k.begin("victory", ground='floor')
    vA = P(hips={"loc": (0, 0, 0.8), "rot": (0, 0, -10)}, spine=(-6, 0, -6), chest=(-6, 0, -8),
           head=(-14, -6, -8), armL=(172, 14, 0, 12), shL=(0, -8, 0),
           armR=(-12, 38, -20, 105), handR=(0, 0, 20),
           legL=(4, 8, 8, 6, 6), legR=(-6, 10, 14, 8, 4))
    vB = P(vA, hips={"loc": (0, 0, -1.6), "rot": (0, 0, -8)}, armL=(150, 18, 0, 72),
           spine=(2, 0, -4), legL=(12, 8, 8, 26, -8), legR=(2, 10, 14, 24, -6))
    k.key(0, vA)
    k.key(7, vB)
    k.key(15, vA)
    k.key(22, vB)
    k.key(30, vA)
    k.end(cyclic=True)
    acts.append("victory")

    # ---- ko (1.0 s, clamp): knees buckle -> collapse backward -> bounce ----
    k.begin("ko", ground='floor')
    k.key(0, P(GUARD, hips={"loc": (0, 1.2, -1.6), "rot": (-6, 0, 0)}, spine=(-12, 0, 0), head=(-18, 0, 0)))
    k.key(6, P(hips={"loc": (0, 0.6, -4.6), "rot": (4, 0, 6)}, spine=(22, 4, 0), chest=(10, 0, 0), head=(26, 10, 0),
               armL=(10, 20, 0, 30), armR=(6, 24, 0, 36),
               legL=(30, 12, 10, 70, -10), legR=(24, 12, 6, 64, -10)))
    k.key(14, P(hips={"loc": (0, 3.0, -6.0), "rot": (-60, 0, 10)}, spine=(-8, 0, 0), head=(-20, 10, 0),
                armL=(40, 70, 0, 30), armR=(30, 74, 0, 34),
                legL=(30, 12, 10, 50, 20), legR=(10, 12, 6, 30, 20)))
    k.key(20, P(hips={"loc": (0, 3.4, -4.4), "rot": (-92, 0, 12)}, spine=(2, 0, 0), neck=(10, 0, 0), head=(10, 18, 0),
                armL=(80, 86, 0, 20), armR=(70, 88, 0, 26),
                legL=(-8, 14, 12, 34, 30), legR=(-2, 12, 8, 8, 30)))
    k.key(24, P(hips={"loc": (0, 3.4, -2.8), "rot": (-86, 0, 12)}, spine=(-2, 0, 0), neck=(6, 0, 0), head=(4, 18, 0),
                armL=(84, 88, 0, 26), armR=(74, 90, 0, 30),
                legL=(-4, 14, 12, 40, 30), legR=(4, 12, 8, 14, 30)))
    k.key(30, P(hips={"loc": (0, 3.4, -4.4), "rot": (-92, 0, 12)}, spine=(2, 0, 0), neck=(10, 0, 0), head=(12, 20, 0),
                armL=(80, 86, 0, 20), armR=(70, 88, 0, 26),
                legL=(-8, 14, 12, 34, 30), legR=(-2, 12, 8, 8, 30)))
    k.end()
    acts.append("ko")

    # ---- guard (loop, 0.67 s): crossed forearm X-brace (extra state) ----
    k.begin("guard", ground='snap')
    g1 = P(hips={"loc": (0, 0.6, -3.6), "rot": (0, 0, 0)}, spine=(14, 0, 0), chest=(8, 0, 0), head=(4, 0, 0),
           armL=(70, 2, 40, 128), armR=(66, 2, 44, 132), shL=(0, 0, -8), shR=(0, 0, 8),
           legL=(30, 12, 8, 56, -16), legR=(-6, 12, 10, 44, 0))
    g2 = P(g1, hips={"loc": (0, 0.6, -4.0)}, spine=(16, 0, 0))
    k.key(0, g1)
    k.key(10, g2)
    k.key(20, g1)
    k.end(cyclic=True)
    acts.append("guard")
    return acts


# ----------------------------------------------------------------------------
# Main
# ----------------------------------------------------------------------------
def main():
    clear_scene()
    scene = bpy.context.scene
    scene.render.fps = FPS
    mats = make_materials()

    head = build_head(mats)
    parts = [head, build_hair(mats, head), build_eyes(mats, head), build_torso(mats)]
    for sfx, side in (("L", 1), ("R", -1)):
        parts += [build_arm(mats, side, sfx), build_fist(mats, side, sfx),
                  build_leg(mats, side, sfx), build_boot(mats, side, sfx)]

    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[3]
    bpy.ops.object.join()
    body = bpy.context.view_layer.objects.active
    body.name = "FighterMesh"
    body.data.name = "FighterMesh"
    # Ensure exactly the 5 slots in canonical order
    assert [m.name for m in body.data.materials][:5] == MAT_NAMES, [m.name for m in body.data.materials]

    arm_obj = build_armature()
    skin_mesh(body, arm_obj)

    keyer = Keyer(arm_obj)
    acts = build_actions(keyer)
    # rest pose for export
    for pb in arm_obj.pose.bones:
        pb.rotation_quaternion = Quaternion()
        pb.location = Vector()
    scene.frame_set(0)

    os.makedirs(OUT_DIR, exist_ok=True)
    for o in bpy.context.selected_objects:
        o.select_set(False)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_texcoords=False,
        export_normals=True,
        export_tangents=False,
        export_colors=False,
        export_materials="EXPORT",
        export_skins=True,
        export_all_influences=False,
        export_def_bones=True,
        export_morph=False,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_frame_step=1,
        export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=False,
        export_anim_single_armature=True,
        export_reset_pose_bones=True,
        export_current_frame=False,
        export_cameras=False,
        export_lights=False,
    )
    size = os.path.getsize(OUT_GLB)
    print(f"[OK] Exported {OUT_GLB} ({size / 1024:.1f} KB) verts={len(body.data.vertices)} actions={acts}")


if __name__ == "__main__":
    main()
