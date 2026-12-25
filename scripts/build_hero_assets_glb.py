#!/usr/bin/env python3
"""
Blender 4.0 Headless Master 3D Sculpting Pipeline for GetAmped v2 Hero Assets.

Generates two compact, richly sculpted glTF 2.0 binary (.glb) asset packs with
applied Catmull-Clark Subdivision, smooth shading, weighted normals, clean UVs,
identity transforms, 1 single THREE.Mesh per node, and baked multi-tone COLOR_0
vertex colors:

  1. public/models/headgear.glb (< 280 KB)
     - 11 sculpted anime/hero headgear & wing meshes pivoted cleanly at Head Center
       (0, 0, 0) matching Head radius ~10.2 units (+Y up, +Z front in glTF),
       except ValkyrieWings pivoted at upper-back (0, 0, 0) extending +/-X, -Z:
       SpikyHair, SuperSpikyHair, StrawHat, MechaHelm, BatCowl, ValkyrieHelm,
       VikingHelm, ReaperHood, KitsuneMask, CyberVisor, ValkyrieWings

  2. public/models/arena_props.glb (< 260 KB)
     - 7 sculpted 3D arena landmark props pivoted cleanly at base y = 0 (+Y up, +Z front):
       ColosseumPillar, ToriiGate, StoneLantern, MagmaTurbine, ShipCannon,
       SciFiPylon, CyberBillboard

Coordinate convention:
  Blender (+X right, -Y front, +Z up) -> glTF/Three.js (+X right, +Y up, +Z front)
  via export_yup=True.

Usage:
  blender --background --python scripts/build_hero_assets_glb.py
"""

import math
import os

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
OUT_DIR = os.path.join(PROJECT_ROOT, "public", "models")
HEADGEAR_GLB = os.path.join(OUT_DIR, "headgear.glb")
ARENA_PROPS_GLB = os.path.join(OUT_DIR, "arena_props.glb")


# =============================================================================
# Core Scene, Material, Color & Sculpting Helpers
# =============================================================================


def clear_scene():
    """Reset the Blender scene to a clean empty state."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb_to_linear(c):
    """Convert an sRGB channel (0..1) to linear space for Blender color attributes."""
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_col(hex_val, alpha=1.0):
    """Convert 0xRRGGBB integer to Blender linear (r, g, b, a) tuple."""
    r = ((hex_val >> 16) & 0xFF) / 255.0
    g = ((hex_val >> 8) & 0xFF) / 255.0
    b = (hex_val & 0xFF) / 255.0
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), alpha)


def lerp_col(c0, c1, t):
    """Linearly interpolate two RGBA color tuples."""
    t = max(0.0, min(1.0, t))
    return (
        c0[0] + (c1[0] - c0[0]) * t,
        c0[1] + (c1[1] - c0[1]) * t,
        c0[2] + (c1[2] - c0[2]) * t,
        c0[3] + (c1[3] - c0[3]) * t,
    )


def make_vcolor_material(name, metallic=0.18, roughness=0.40):
    """Create a single Principled BSDF material driven by vertex color layer 'Col'."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def get_color_layer(bm):
    """Return or create the 'Col' loop color layer on bm."""
    cl = bm.loops.layers.color.get("Col")
    if cl is None:
        cl = bm.loops.layers.color.new("Col")
    return cl


def paint_faces(bm, faces, rgba):
    """Assign a uniform linear RGBA vertex color to every loop of the given faces."""
    if rgba is None:
        return
    cl = get_color_layer(bm)
    for f in faces:
        if f.is_valid:
            for loop in f.loops:
                loop[cl] = rgba


def paint_vert_map(bm, faces, vert_colors):
    """
    Assign smooth per-vertex linear RGBA colors across all loops of faces.
    Sharing identical colors across all loops meeting at a vertex avoids redundant
    glTF vertex duplication and produces silky continuous gradients under Subsurf!
    """
    cl = get_color_layer(bm)
    for f in faces:
        if f.is_valid:
            for loop in f.loops:
                c = vert_colors.get(loop.vert)
                if c is not None:
                    loop[cl] = c


def create_object_from_bmesh(name, bm, mat):
    """Finalize bmesh normals, build Blender Object linked to scene, and free bmesh."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    if len(mesh.color_attributes) > 0:
        mesh.color_attributes.active_color_index = 0
        mesh.color_attributes.render_color_index = 0

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def assign_uvs(obj, mode="cylindrical_front"):
    """Generate clean continuous UVs (minimal seam splitting for compact glTF)."""
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data

    verts = mesh.vertices
    if not verts:
        return
    xs = [v.co.x for v in verts]
    ys = [v.co.y for v in verts]
    zs = [v.co.z for v in verts]
    x_min, x_max = min(xs), max(xs)
    y_min, y_max = min(ys), max(ys)
    z_min, z_max = min(zs), max(zs)
    x_span = max(x_max - x_min, 1e-4)
    y_span = max(y_max - y_min, 1e-4)
    z_span = max(z_max - z_min, 1e-4)

    for poly in mesh.polygons:
        for li in poly.loop_indices:
            v = verts[mesh.loops[li].vertex_index].co
            if mode == "planar_top":
                uv_layer[li].uv = ((v.x - x_min) / x_span, (v.y - y_min) / y_span)
            else:
                # Continuous planar front projection avoids cylindrical UV wrap seam duplication!
                uv_layer[li].uv = ((v.x - x_min) / x_span, (v.z - z_min) / z_span)


def finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=70.0,
                  ground_to_zero=False):
    """Apply Catmull-Clark Subdivision, smooth shading, weighted normals, grounding, and UVs."""
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    if subsurf_levels > 0:
        sub = obj.modifiers.new(name="Subsurf", type="SUBSURF")
        sub.levels = subsurf_levels
        sub.render_levels = subsurf_levels
        sub.uv_smooth = "PRESERVE_CORNERS"
        bpy.ops.object.modifier_apply(modifier=sub.name)

    mesh = obj.data
    # Shift vertices so base rests flush at z = 0 (glTF y = 0) after Subsurf shrinkage
    if ground_to_zero and len(mesh.vertices) > 0:
        z_min = min(v.co.z for v in mesh.vertices)
        if abs(z_min) > 1e-6:
            for v in mesh.vertices:
                v.co.z -= z_min

    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    if hasattr(mesh, "use_auto_smooth"):
        mesh.use_auto_smooth = True
        mesh.auto_smooth_angle = math.radians(auto_smooth_deg)

    wn = obj.modifiers.new(name="WeightedNormal", type="WEIGHTED_NORMAL")
    wn.keep_sharp = True
    wn.weight = 50
    bpy.ops.object.modifier_apply(modifier=wn.name)

    assign_uvs(obj, mode=uv_mode)
    if len(mesh.color_attributes) > 0:
        mesh.color_attributes.active_color_index = 0
        mesh.color_attributes.render_color_index = 0
    mesh.update()
    obj.select_set(False)
    return obj


def add_box(bm, size, center=(0, 0, 0), rot_euler=(0, 0, 0), color=None):
    """Add a clean 6-quad box (smoothly rounded/beveled by Subsurf) painted with color."""
    mat = Matrix.Translation(Vector(center)) @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    scale_m = Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat @ scale_m)
    faces = list({f for v in ret["verts"] for f in v.link_faces})
    paint_faces(bm, faces, color)
    return faces


def add_cylinder(bm, r1, r2, depth, segments=8, center=(0, 0, 0), rot_euler=(0, 0, 0), color=None):
    """Add a smooth cylinder/cone part painted with linear RGBA vertex color."""
    mat = Matrix.Translation(Vector(center)) @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    ret = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segments,
        radius1=r1, radius2=r2, depth=depth, matrix=mat,
    )
    faces = list({f for v in ret["verts"] for f in v.link_faces})
    paint_faces(bm, faces, color)
    return faces


def add_torus(bm, major_r, minor_r, major_seg=8, minor_seg=4, center=(0, 0, 0),
              rot_euler=(0, 0, 0), arc_angle=2.0 * math.pi, color=None):
    """Add a clean quad torus or partial torus ring into bm."""
    mat = Matrix.Translation(Vector(center)) @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    closed = abs(arc_angle - 2.0 * math.pi) < 1e-4
    ring_count = major_seg if closed else major_seg + 1
    rings = []
    for i in range(ring_count):
        theta = (arc_angle * i) / major_seg
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(minor_seg):
            phi = (2.0 * math.pi * j) / minor_seg
            cp, sp = math.cos(phi), math.sin(phi)
            r = major_r + minor_r * cp
            ring.append(bm.verts.new(mat @ Vector((r * ct, r * st, minor_r * sp))))
        rings.append(ring)

    faces = []
    for i in range(major_seg):
        r0 = rings[i]
        r1 = rings[(i + 1) % len(rings)]
        for j in range(minor_seg):
            jn = (j + 1) % minor_seg
            faces.append(bm.faces.new((r0[j], r1[j], r1[jn], r0[jn])))

    if not closed:
        for idx, flip in [(0, True), (-1, False)]:
            r = rings[idx]
            faces.append(bm.faces.new(list(reversed(r)) if flip else r))

    paint_faces(bm, faces, color)
    return faces


def add_curved_tube(bm, points, radii, n_seg=4, flatten=(1.0, 1.0),
                    color_start=None, color_end=None, close_start=True, close_end=True,
                    pointed_tip=True, matrix=None):
    """
    Sweep an n_seg-sided tapered sculpted tube along a 3D spline polyline with smooth
    per-vertex gradient coloring (zero vertex splitting along gradient!).
    """
    pts = [Vector(p) for p in points]
    if matrix is not None:
        pts = [matrix @ p for p in pts]
    n_pts = len(pts)
    assert n_pts >= 2 and len(radii) == n_pts

    tangents = []
    for k in range(n_pts):
        if k == 0:
            t = pts[1] - pts[0]
        elif k == n_pts - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[k + 1] - pts[k - 1]
        if t.length < 1e-6:
            t = Vector((0, 0, 1))
        tangents.append(t.normalized())

    up_ref = Vector((0, 0, 1)) if abs(tangents[0].z) < 0.92 else Vector((1, 0, 0))
    n_vec = tangents[0].cross(up_ref).normalized()
    b_vec = tangents[0].cross(n_vec).normalized()

    rings = []
    vert_cols = {}
    for k in range(n_pts):
        if k > 0:
            q = tangents[k - 1].rotation_difference(tangents[k])
            n_vec = (q @ n_vec).normalized()
            b_vec = tangents[k].cross(n_vec).normalized()

        t_col = k / max(1, n_pts - 1)
        col_k = lerp_col(color_start, color_end, t_col) if (color_start and color_end) else color_start
        r = max(radii[k], 0.02)
        if pointed_tip and k == n_pts - 1 and radii[k] < 0.25:
            rings.append(None)
            continue

        ring = []
        for i in range(n_seg):
            ang = (2.0 * math.pi * i) / n_seg + (math.pi / n_seg)
            ca, sa = math.cos(ang) * flatten[0], math.sin(ang) * flatten[1]
            v = bm.verts.new(pts[k] + (n_vec * ca + b_vec * sa) * r)
            vert_cols[v] = col_k
            ring.append(v)
        rings.append(ring)

    faces = []
    for k in range(n_pts - 1):
        r0 = rings[k]
        r1 = rings[k + 1]
        if r0 is None:
            continue
        if r1 is None:
            v_tip = bm.verts.new(pts[k + 1])
            vert_cols[v_tip] = color_end or color_start
            for i in range(n_seg):
                j = (i + 1) % n_seg
                faces.append(bm.faces.new((r0[i], r0[j], v_tip)))
        else:
            for i in range(n_seg):
                j = (i + 1) % n_seg
                faces.append(bm.faces.new((r0[i], r0[j], r1[j], r1[i])))

    if close_start and rings[0] is not None:
        faces.append(bm.faces.new(list(reversed(rings[0]))))
    if close_end and rings[-1] is not None:
        faces.append(bm.faces.new(rings[-1]))

    paint_vert_map(bm, faces, vert_cols)
    return faces


def build_lathe(bm, profile, segments=8, axis="Z", close_start=True, close_end=True,
                color_fn=None, matrix=None, smooth_vcol=True):
    """
    Revolve a 2D profile [(radius, height), ...] around Z or -Y (glTF +Z).
    When smooth_vcol=True, assigns colors per vertex ring to prevent glTF vertex duplication!
    """
    ring_verts = []
    valid_profile = []
    vert_cols = {}
    for k, (r, h) in enumerate(profile):
        r_c = max(r, 0.005)
        valid_profile.append((r_c, h))
        col_k = color_fn(h, k) if (color_fn is not None and smooth_vcol) else None
        ring = []
        for i in range(segments):
            ang = (2.0 * math.pi * i) / segments
            ca, sa = math.cos(ang), math.sin(ang)
            co = Vector((r_c * ca, r_c * sa, h)) if axis == "Z" else Vector((r_c * ca, -h, r_c * sa))
            if matrix is not None:
                co = matrix @ co
            v = bm.verts.new(co)
            if col_k is not None:
                vert_cols[v] = col_k
            ring.append(v)
        ring_verts.append(ring)

    faces = []
    for k in range(len(ring_verts) - 1):
        r0, r1 = ring_verts[k], ring_verts[k + 1]
        h_mid = 0.5 * (valid_profile[k][1] + valid_profile[k + 1][1])
        rf = []
        for i in range(segments):
            j = (i + 1) % segments
            f = bm.faces.new((r0[i], r0[j], r1[j], r1[i]) if axis == "Z" else (r0[j], r0[i], r1[i], r1[j]))
            rf.append(f)
            faces.append(f)
        if color_fn is not None and not smooth_vcol:
            paint_faces(bm, rf, color_fn(h_mid, k))

    if close_start:
        r0 = ring_verts[0]
        h0 = valid_profile[0][1]
        f = bm.faces.new(list(reversed(r0)) if axis == "Z" else r0)
        faces.append(f)
        if color_fn is not None and not smooth_vcol:
            paint_faces(bm, [f], color_fn(h0, 0))

    if close_end:
        rt = ring_verts[-1]
        ht = valid_profile[-1][1]
        f = bm.faces.new(rt if axis == "Z" else list(reversed(rt)))
        faces.append(f)
        if color_fn is not None and not smooth_vcol:
            paint_faces(bm, [f], color_fn(ht, len(valid_profile) - 1))

    if smooth_vcol and color_fn is not None:
        paint_vert_map(bm, faces, vert_cols)

    return faces


def add_cap_shell(bm, rx, ry, rz, center=(0, 0, 0), theta_max=math.pi * 0.58,
                  seg_u=8, seg_v=2, front_lift=0.0, back_drop=0.0,
                  color_top=None, color_rim=None):
    """
    Build a smooth closed dome cap shell fitting cleanly over the chibi Head (~10.2 radius),
    using smooth per-vertex gradient coloring for ultra-compact glTF vertex counts.
    """
    cx, cy, cz = center
    rings = []
    vert_cols = {}
    for iv in range(seg_v + 1):
        t = iv / seg_v
        theta = 0.12 + t * (theta_max - 0.12)
        st, ct = math.sin(theta), math.cos(theta)
        col_iv = lerp_col(color_top, color_rim, t) if (color_top and color_rim) else color_top
        ring = []
        for iu in range(seg_u):
            phi = (2.0 * math.pi * iu) / seg_u - math.pi / 2.0
            cp, sp = math.cos(phi), math.sin(phi)
            front = max(0.0, -sp)
            back = max(0.0, sp)
            x = cx + rx * st * cp
            y = cy + ry * st * sp
            z = cz + rz * ct + (front_lift * (front ** 1.4) - back_drop * (back ** 1.3)) * (t ** 1.3)
            v = bm.verts.new(Vector((x, y, z)))
            vert_cols[v] = col_iv
            ring.append(v)
        rings.append(ring)

    faces = [bm.faces.new(rings[0])]
    for iv in range(seg_v):
        r0, r1 = rings[iv], rings[iv + 1]
        for iu in range(seg_u):
            iun = (iu + 1) % seg_u
            faces.append(bm.faces.new((r0[iun], r0[iu], r1[iu], r1[iun])))
    faces.append(bm.faces.new(list(reversed(rings[-1]))))

    paint_vert_map(bm, faces, vert_cols)
    return faces


# =============================================================================
# PART 1: SCULPTED HEADGEAR & WINGS PACK (public/models/headgear.glb, < 280 KB)
# =============================================================================


def build_spiky_hair(mat):
    """
    SpikyHair: Layered dynamic swept anime spiky hair locks (back, sides, bangs framing
    forehead without covering eyes/faceDecal at +Z glTF / -Y Blender!).
    """
    bm = bmesh.new()
    c_root = hex_col(0x94A3B8)
    c_mid  = hex_col(0xE2E8F0)
    c_tip  = hex_col(0xFFFFFF)

    add_cap_shell(bm, rx=11.0, ry=10.8, rz=10.5, center=(0.0, 0.35, 0.45),
                  theta_max=math.pi * 0.56, seg_u=8, seg_v=2,
                  front_lift=3.4, back_drop=4.5, color_top=c_mid, color_rim=c_root)

    locks = [
        # Crown swept hero spikes
        ([(0.0, -1.0, 9.2), (0.0, 2.2, 13.8), (0.0, 6.8, 17.6)], [3.6, 2.4, 0.1], (1.15, 0.72)),
        ([(-4.4, -0.8, 8.6), (-6.8, 1.8, 13.2), (-9.6, 5.2, 16.4)], [3.2, 2.1, 0.1], (1.1, 0.72)),
        ([( 4.4, -0.8, 8.6), ( 6.8, 1.8, 13.2), ( 9.6, 5.2, 16.4)], [3.2, 2.1, 0.1], (1.1, 0.72)),
        # Rear dynamic anime hair fan
        ([(0.0, 6.4, 7.6), (0.0, 11.4, 8.8), (0.0, 15.8, 6.6)], [3.5, 2.3, 0.1], (1.15, 0.7)),
        ([(-5.2, 5.8, 6.4), (-8.8, 10.2, 6.8), (-12.0, 13.4, 3.8)], [3.0, 1.9, 0.1], (1.1, 0.7)),
        ([( 5.2, 5.8, 6.4), ( 8.8, 10.2, 6.8), ( 12.0, 13.4, 3.8)], [3.0, 1.9, 0.1], (1.1, 0.7)),
        # Outer side wing spikes
        ([(-8.8, 1.0, 4.6), (-12.4, 3.6, 4.0), (-14.8, 6.4, 1.4)], [2.7, 1.7, 0.1], (1.0, 0.72)),
        ([( 8.8, 1.0, 4.6), ( 12.4, 3.6, 4.0), ( 14.8, 6.4, 1.4)], [2.7, 1.7, 0.1], (1.0, 0.72)),
        # Forehead bangs strictly above eyes (z >= +4.5)
        ([(-4.6, -7.2, 8.6), (-5.8, -10.2, 6.8), (-6.6, -10.8, 4.5)], [2.1, 1.4, 0.08], (1.15, 0.58)),
        ([(-0.6, -7.8, 9.0), (-1.0, -10.7, 7.2), (-1.4, -11.1, 4.8)], [2.2, 1.45, 0.08], (1.15, 0.58)),
        ([( 3.8, -7.4, 8.8), ( 4.8, -10.4, 7.0), ( 5.6, -10.9, 4.6)], [2.1, 1.4, 0.08], (1.15, 0.58)),
        # Cheek sideburns framing face well outside eyes (|x| >= 9.0)
        ([(-8.9, -4.6, 4.6), (-10.2, -6.2, 1.2), (-9.6, -6.8, -2.6)], [1.8, 1.2, 0.08], (0.65, 1.15)),
        ([( 8.9, -4.6, 4.6), ( 10.2, -6.2, 1.2), ( 9.6, -6.8, -2.6)], [1.8, 1.2, 0.08], (0.65, 1.15)),
    ]
    for pts, rads, flat in locks:
        add_curved_tube(bm, pts, rads, n_seg=3, flatten=flat,
                        color_start=c_root, color_end=c_tip, close_start=True, pointed_tip=True)

    obj = create_object_from_bmesh("SpikyHair", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=75.0)


def build_super_spiky_hair(mat):
    """
    SuperSpikyHair: Blazing upright golden Super-Aura spiky hair crown!
    Dramatic towering upward-flaring golden flame spikes + sharp brow bangs clearing eyes.
    """
    bm = bmesh.new()
    c_amber = hex_col(0xD97706)
    c_gold  = hex_col(0xFACC15)
    c_blaze = hex_col(0xFEF9C3)

    add_cap_shell(bm, rx=11.0, ry=10.8, rz=10.6, center=(0.0, 0.35, 0.55),
                  theta_max=math.pi * 0.55, seg_u=8, seg_v=2,
                  front_lift=3.6, back_drop=3.8, color_top=c_gold, color_rim=c_amber)

    spikes = [
        ([(0.0, 0.2, 9.6), (0.0, 1.6, 17.6), (0.0, 3.6, 25.2)], [4.3, 2.8, 0.1], (1.1, 0.82)),
        ([(-4.4, -0.4, 9.0), (-6.8, 0.8, 16.2), (-8.8, 2.6, 22.8)], [3.7, 2.4, 0.1], (1.05, 0.8)),
        ([( 4.4, -0.4, 9.0), ( 6.8, 0.8, 16.2), ( 8.8, 2.6, 22.8)], [3.7, 2.4, 0.1], (1.05, 0.8)),
        ([(-8.0, 0.6, 6.8), (-12.2, 2.2, 11.4), (-15.4, 4.4, 15.8)], [3.1, 2.0, 0.1], (1.0, 0.78)),
        ([( 8.0, 0.6, 6.8), ( 12.2, 2.2, 11.4), ( 15.4, 4.4, 15.8)], [3.1, 2.0, 0.1], (1.0, 0.78)),
        ([(0.0, 6.2, 8.2), (0.0, 10.6, 13.8), (0.0, 14.4, 18.8)], [3.8, 2.4, 0.1], (1.1, 0.78)),
        ([(-5.2, 5.4, 7.2), (-8.4, 9.4, 11.6), (-11.2, 12.6, 15.4)], [3.2, 2.0, 0.1], (1.0, 0.78)),
        ([( 5.2, 5.4, 7.2), ( 8.4, 9.4, 11.6), ( 11.2, 12.6, 15.4)], [3.2, 2.0, 0.1], (1.0, 0.78)),
        ([(0.0, -7.8, 9.2), (0.0, -10.8, 7.2), (0.0, -11.3, 4.6)], [2.1, 1.35, 0.08], (1.1, 0.58)),
        ([(-4.6, -7.0, 8.8), (-5.8, -10.0, 7.0), (-6.6, -10.5, 4.6)], [2.0, 1.3, 0.08], (1.1, 0.58)),
        ([( 4.6, -7.0, 8.8), ( 5.8, -10.0, 7.0), ( 6.6, -10.5, 4.6)], [2.0, 1.3, 0.08], (1.1, 0.58)),
    ]
    for pts, rads, flat in spikes:
        add_curved_tube(bm, pts, rads, n_seg=3, flatten=flat,
                        color_start=c_amber, color_end=c_blaze, close_start=True, pointed_tip=True)

    obj = create_object_from_bmesh("SuperSpikyHair", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=75.0)


def build_straw_hat(mat):
    """
    StrawHat: Smooth lathe-turned woven curved-brim captain straw hat with crimson band
    sitting cleanly at top of head (y_gltf ~ +5.8..+13.8!).
    """
    bm = bmesh.new()
    c_shadow = hex_col(0xB45309)
    c_warm   = hex_col(0xEAB308)
    c_straw  = hex_col(0xFACC15)
    c_sun    = hex_col(0xFDE047)
    c_band   = hex_col(0xDC2626)

    hat_mat = Matrix.Translation(Vector((0.0, 0.45, 7.8))) @ Euler((-0.10, 0.0, 0.0), "XYZ").to_matrix().to_4x4()

    profile = [
        ( 8.8,  0.0),   # Inner hatband lip
        (14.0, -0.75),  # Underside curved brim
        (19.0, -0.35),  # Outer brim curled edge
        (18.8,  0.30),  # Outer woven brim top rim
        (14.4,  0.28),  # Top mid curved brim
        (11.3,  0.65),  # Base of crimson ribbon band
        (11.1,  2.75),  # Top of crimson ribbon band
        ( 9.6,  4.50),  # Rounded straw crown curve
        ( 5.8,  6.15),  # Upper crown dome
    ]

    def hat_col(h, k):
        if k <= 1:
            return c_shadow
        if k in (2, 3):
            return c_warm
        if k in (5, 6):
            return c_band
        if k >= 8:
            return c_sun
        return c_straw

    build_lathe(bm, profile, segments=10, axis="Z", close_start=True, close_end=True,
                color_fn=hat_col, matrix=hat_mat, smooth_vcol=True)

    obj = create_object_from_bmesh("StrawHat", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_top", auto_smooth_deg=75.0)


def build_mecha_helm(mat):
    """
    MechaHelm: Sculpted crimson-gold full robotic visor helmet dome with swept-back
    wing ear fins & glowing cyan eye-slit visor!
    """
    bm = bmesh.new()
    c_crimson = hex_col(0xB91C1C)
    c_dark_r  = hex_col(0x7F1D1D)
    c_gold    = hex_col(0xFACC15)
    c_gold_d  = hex_col(0xD97706)
    c_cyan    = hex_col(0x38BDF8)

    add_cap_shell(bm, rx=11.3, ry=11.1, rz=11.2, center=(0.0, 0.15, 0.15),
                  theta_max=math.pi * 0.78, seg_u=8, seg_v=2,
                  front_lift=0.0, back_drop=1.6, color_top=c_crimson, color_rim=c_dark_r)

    add_box(bm, size=(13.6, 2.8, 12.2), center=(0.0, -9.85, 0.1), rot_euler=(0.04, 0.0, 0.0), color=c_gold)
    add_box(bm, size=(10.2, 2.2, 3.6), center=(0.0, -10.25, -5.6), rot_euler=(-0.18, 0.0, 0.0), color=c_crimson)
    add_box(bm, size=(3.4, 15.8, 3.2), center=(0.0, 0.6, 10.6), rot_euler=(-0.10, 0.0, 0.0), color=c_crimson)
    add_box(bm, size=(2.0, 6.4, 2.2), center=(0.0, -8.8, 7.6), rot_euler=(0.35, 0.0, 0.0), color=c_gold_d)

    for side in (-1.0, 1.0):
        add_box(bm, size=(4.4, 1.2, 1.55), center=(side * 3.55, -11.15, 2.15),
                rot_euler=(0.0, side * -0.10, side * 0.14), color=c_cyan)
        add_cylinder(bm, r1=3.2, r2=2.7, depth=2.0, segments=6,
                     center=(side * 11.2, -0.2, 1.2), rot_euler=(0.0, math.pi / 2.0, 0.0), color=c_gold)
        add_curved_tube(
            bm,
            [(side * 11.2, 0.6, 2.4), (side * 12.8, 5.2, 6.2), (side * 13.8, 10.4, 10.8)],
            [2.4, 1.75, 0.12], n_seg=3, flatten=(0.45, 1.25),
            color_start=c_crimson, color_end=c_gold, pointed_tip=True,
        )

    obj = create_object_from_bmesh("MechaHelm", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=72.0)


def build_bat_cowl(mat):
    """
    BatCowl: Sculpted matte obsidian vigilante cowl covering crown/brow & cheeks
    with sharp tall pointed bat-ears and narrow white eye slits!
    """
    bm = bmesh.new()
    c_obs   = hex_col(0x09090B)
    c_slate = hex_col(0x1E293B)
    c_eye   = hex_col(0xF8FAFC)

    add_cap_shell(bm, rx=11.2, ry=11.0, rz=10.9, center=(0.0, 0.25, 0.4),
                  theta_max=math.pi * 0.62, seg_u=8, seg_v=2,
                  front_lift=0.6, back_drop=4.8, color_top=c_slate, color_rim=c_obs)

    add_box(bm, size=(15.4, 3.4, 4.6), center=(0.0, -9.55, 3.8), rot_euler=(0.14, 0.0, 0.0), color=c_obs)
    add_box(bm, size=(2.6, 2.6, 4.8), center=(0.0, -10.35, 1.4), rot_euler=(0.12, 0.0, 0.0), color=c_obs)
    for side in (-1.0, 1.0):
        add_box(bm, size=(3.8, 9.2, 7.6), center=(side * 9.5, -3.2, -1.6),
                rot_euler=(0.0, side * 0.12, side * 0.18), color=c_obs)
        add_box(bm, size=(4.0, 1.0, 1.3), center=(side * 3.6, -10.95, 2.35),
                rot_euler=(0.0, side * 0.12, side * 0.14), color=c_eye)
        add_curved_tube(
            bm,
            [(side * 7.6, 0.4, 7.6), (side * 8.1, 0.8, 14.8), (side * 8.4, 1.4, 21.8)],
            [2.85, 1.65, 0.08], n_seg=3, flatten=(0.68, 1.15),
            color_start=c_obs, color_end=c_slate, pointed_tip=True,
        )

    obj = create_object_from_bmesh("BatCowl", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=72.0)


def build_valkyrie_helm(mat):
    """
    ValkyrieHelm: Sculpted gleaming silver-gold Nordic battle helm with nasal crown
    & swept-back multi-feather golden side wings! Clears eyes cleanly.
    """
    bm = bmesh.new()
    c_silver = hex_col(0xE2E8F0)
    c_steel  = hex_col(0x94A3B8)
    c_gold   = hex_col(0xFBBF24)
    c_gold_h = hex_col(0xFEF08A)
    c_sapph  = hex_col(0x1D4ED8)
    c_cyan   = hex_col(0x38BDF8)

    add_cap_shell(bm, rx=11.1, ry=10.9, rz=10.6, center=(0.0, 0.25, 0.6),
                  theta_max=math.pi * 0.56, seg_u=8, seg_v=2,
                  front_lift=2.8, back_drop=3.8, color_top=c_silver, color_rim=c_steel)

    add_torus(bm, major_r=10.9, minor_r=1.35, major_seg=8, minor_seg=3,
              center=(0.0, 0.2, 5.2), color=c_gold)
    add_box(bm, size=(2.4, 16.4, 3.6), center=(0.0, 0.4, 11.2), rot_euler=(-0.08, 0.0, 0.0), color=c_gold)
    add_box(bm, size=(2.2, 2.0, 5.2), center=(0.0, -10.85, 3.2), rot_euler=(0.14, 0.0, 0.0), color=c_gold)
    add_box(bm, size=(1.9, 1.4, 2.2), center=(0.0, -11.55, 5.6), rot_euler=(0.0, math.pi / 4.0, 0.0), color=c_cyan)
    add_curved_tube(
        bm,
        [(0.0, 1.6, 12.2), (0.0, 6.2, 16.2), (0.0, 11.8, 17.8)],
        [2.6, 2.1, 0.12], n_seg=3, flatten=(0.62, 1.15),
        color_start=c_sapph, color_end=c_cyan, pointed_tip=True,
    )

    for side in (-1.0, 1.0):
        add_cylinder(bm, r1=2.2, r2=1.8, depth=1.6, segments=6,
                     center=(side * 10.8, 0.4, 5.8), rot_euler=(0.0, math.pi / 2.0, 0.0), color=c_gold)
        feathers = [
            ([(side * 10.8, 0.8, 6.4), (side * 14.8, 4.6, 11.8), (side * 17.8, 9.6, 17.2)], [1.9, 1.45, 0.08]),
            ([(side * 10.8, 1.6, 5.4), (side * 14.6, 6.0, 8.6),  (side * 17.2, 11.0, 12.2)], [1.75, 1.3, 0.08]),
            ([(side * 10.6, 2.2, 4.4), (side * 13.8, 6.4, 5.6),  (side * 15.8, 10.6, 7.6)],  [1.55, 1.15, 0.08]),
        ]
        for pts, rads in feathers:
            add_curved_tube(bm, pts, rads, n_seg=3, flatten=(0.38, 1.35),
                            color_start=c_gold, color_end=c_gold_h, pointed_tip=True)

    obj = create_object_from_bmesh("ValkyrieHelm", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=72.0)


def build_viking_helm(mat):
    """
    VikingHelm: Riveted bronze-iron Viking dome with sweeping thick curved ivory horns!
    Clears eyes cleanly at front.
    """
    bm = bmesh.new()
    c_bronze = hex_col(0xB45309)
    c_iron   = hex_col(0x44403C)
    c_brass  = hex_col(0xF59E0B)
    c_ivory  = hex_col(0xFEF3C7)
    c_tip    = hex_col(0x57331A)

    add_cap_shell(bm, rx=11.1, ry=10.9, rz=10.4, center=(0.0, 0.2, 0.6),
                  theta_max=math.pi * 0.55, seg_u=8, seg_v=2,
                  front_lift=2.8, back_drop=3.2, color_top=c_bronze, color_rim=c_iron)

    add_torus(bm, major_r=10.95, minor_r=1.45, major_seg=8, minor_seg=3,
              center=(0.0, 0.15, 5.15), color=c_iron)
    add_box(bm, size=(2.6, 20.6, 2.2), center=(0.0, 0.2, 10.6), color=c_iron)
    add_box(bm, size=(20.6, 2.6, 2.2), center=(0.0, 0.2, 10.6), color=c_iron)
    add_box(bm, size=(2.5, 1.9, 4.4), center=(0.0, -10.95, 3.4), rot_euler=(0.12, 0.0, 0.0), color=c_bronze)

    for ang_deg in (-48, -20, 20, 48):
        ang = math.radians(ang_deg)
        add_box(bm, size=(1.1, 1.1, 1.1),
                center=(math.sin(ang) * 11.75, -math.cos(ang) * 11.55, 5.25), color=c_brass)

    for side in (-1.0, 1.0):
        add_cylinder(bm, r1=2.9, r2=2.5, depth=2.2, segments=6,
                     center=(side * 10.6, 0.0, 6.2), rot_euler=(0.0, math.pi / 2.0, 0.0), color=c_iron)
        horn_pts = [
            (side * 10.4,  0.0,  6.2),
            (side * 15.2, -0.8,  7.5),
            (side * 18.8, -2.0, 11.2),
            (side * 19.4, -2.8, 15.6),
            (side * 17.6, -3.2, 19.4),
        ]
        add_curved_tube(bm, horn_pts, [2.7, 2.35, 1.8, 1.1, 0.10], n_seg=4,
                        color_start=c_ivory, color_end=c_tip, pointed_tip=True)

    obj = create_object_from_bmesh("VikingHelm", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=72.0)


def build_reaper_hood(mat):
    """
    ReaperHood: Overhanging angled dark phantom hood with symmetric sculpted cloth folds
    framing a shadowy front opening and spectral cyan eye slits!
    """
    bm = bmesh.new()
    c_hood   = hex_col(0x1E1B4B)
    c_fold   = hex_col(0x312E81)
    c_shadow = hex_col(0x020617)
    c_cyan   = hex_col(0x22D3EE)

    n_u = 8
    hood_stations = [
        (-11.8,  2.2, 10.6,  8.8, 0.60, c_fold),
        ( -6.8,  2.6, 11.8, 10.4, 0.80, c_hood),
        ( -0.4,  2.8, 12.2, 11.0, 0.85, c_hood),
        (  6.2,  3.8, 11.2, 10.2, 0.70, c_hood),
        ( 12.0,  7.4,  7.0,  6.2, 0.45, c_fold),
        ( 16.4, 11.2,  2.2,  2.0, 0.15, c_fold),
    ]
    rings = []
    vert_cols = {}
    for y_c, z_c, rx, rz, f_amp, col in hood_stations:
        ring = []
        for i in range(n_u):
            ang = (2.0 * math.pi * i) / n_u
            ca, sa = math.cos(ang), math.sin(ang)
            fold = f_amp * math.cos(ang * 4.0)
            x = ca * (rx + fold * 0.55)
            z = z_c + sa * (rz + fold * 0.45)
            if sa < -0.3:
                x *= 0.90
                z += 1.2 * (-sa - 0.3)
            v = bm.verts.new(Vector((x, y_c, z)))
            vert_cols[v] = col
            ring.append(v)
        rings.append(ring)

    faces = []
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(n_u):
            j = (i + 1) % n_u
            faces.append(bm.faces.new((r0[i], r0[j], r1[j], r1[i])))

    v_peak = bm.verts.new(Vector((0.0, 18.0, 12.4)))
    vert_cols[v_peak] = c_fold
    for i in range(n_u):
        j = (i + 1) % n_u
        faces.append(bm.faces.new((rings[-1][i], rings[-1][j], v_peak)))

    inner_ring = []
    for v in rings[0]:
        vi = bm.verts.new(Vector((v.co.x * 0.80, v.co.y + 2.6, (v.co.z - 2.2) * 0.80 + 2.2)))
        vert_cols[vi] = c_shadow
        inner_ring.append(vi)
    for i in range(n_u):
        j = (i + 1) % n_u
        faces.append(bm.faces.new((rings[0][j], rings[0][i], inner_ring[i], inner_ring[j])))
    faces.append(bm.faces.new(list(reversed(inner_ring))))
    paint_vert_map(bm, faces, vert_cols)

    add_box(bm, size=(13.6, 1.1, 1.0), center=(0.0, -12.15, 10.0), color=c_cyan)
    for side in (-1.0, 1.0):
        add_box(bm, size=(4.2, 0.9, 1.5), center=(side * 3.6, -10.35, 2.2),
                rot_euler=(0.0, side * 0.24, side * 0.10), color=c_cyan)

    obj = create_object_from_bmesh("ReaperHood", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=75.0)


def build_kitsune_mask(mat):
    """
    KitsuneMask: Ornate white-and-crimson sculpted Japanese fox mask with pointed ears
    tilted rakishly on the upper-left forehead! Clears eyes cleanly.
    """
    bm = bmesh.new()
    c_white   = hex_col(0xF8FAFC)
    c_ivory   = hex_col(0xE2E8F0)
    c_crimson = hex_col(0xDC2626)
    c_gold    = hex_col(0xFBBF24)
    c_ink     = hex_col(0x0F172A)

    add_torus(bm, major_r=10.65, minor_r=0.95, major_seg=8, minor_seg=3,
              center=(0.0, 0.15, 6.4), color=c_crimson)

    m_mask = (
        Matrix.Translation(Vector((3.4, -8.30, 9.6)))
        @ Euler((0.46, 0.26, -0.30), "XYZ").to_matrix().to_4x4()
    )

    def add_mask_box(size, pos, rot=(0, 0, 0), col=c_white):
        local = Matrix.Translation(Vector(pos)) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m_mask @ local)
        paint_faces(bm, list({f for v in ret["verts"] for f in v.link_faces}), col)

    add_mask_box((10.4, 2.3, 8.2), (0.0, 0.0, 0.2), col=c_white)
    add_curved_tube(
        bm,
        [(0.0, -0.6, -1.2), (0.0, -2.5, -3.8), (0.0, -3.5, -5.6)],
        [3.4, 2.1, 0.18], n_seg=3, flatten=(1.2, 0.8),
        color_start=c_white, color_end=c_ivory, pointed_tip=True, matrix=m_mask,
    )

    add_mask_box((2.2, 0.9, 2.2), (0.0, -1.2, 2.8), rot=(0.0, math.pi / 4.0, 0.0), col=c_crimson)
    add_mask_box((1.3, 0.9, 1.3), (0.0, -1.35, 2.8), rot=(0.0, math.pi / 4.0, 0.0), col=c_gold)

    for side in (-1.0, 1.0):
        add_mask_box((3.2, 0.85, 1.0), (side * 2.55, -1.25, 0.6), rot=(0.0, side * -0.28, 0.0), col=c_ink)
        add_mask_box((2.7, 0.8, 0.85), (side * 3.1, -1.2, -1.35), rot=(0.0, side * 0.20, 0.0), col=c_crimson)
        add_curved_tube(
            bm,
            [(side * 3.8, 0.1, 3.6), (side * 4.5, -0.1, 7.6), (side * 5.0, -0.2, 11.4)],
            [2.45, 1.55, 0.10], n_seg=3, flatten=(0.95, 0.65),
            color_start=c_white, color_end=c_white, pointed_tip=True, matrix=m_mask,
        )
        add_curved_tube(
            bm,
            [(side * 3.8, -0.75, 4.0), (side * 4.35, -0.85, 7.0), (side * 4.7, -0.8, 9.6)],
            [1.35, 0.85, 0.08], n_seg=3, flatten=(0.9, 0.55),
            color_start=c_crimson, color_end=c_crimson, pointed_tip=True, matrix=m_mask,
        )

    obj = create_object_from_bmesh("KitsuneMask", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=72.0)


def build_cyber_visor(mat):
    """
    CyberVisor: Sleek curved glowing cyan holographic cyber-goggles wrapped cleanly
    across brow + spiky dark hair tuft!
    """
    bm = bmesh.new()
    c_hair_d = hex_col(0x0F172A)
    c_hair_l = hex_col(0x334155)
    c_frame  = hex_col(0x1E293B)
    c_trim   = hex_col(0x64748B)
    c_cyan   = hex_col(0x22D3EE)
    c_bright = hex_col(0x67E8F9)

    add_cap_shell(bm, rx=10.8, ry=10.7, rz=10.3, center=(0.0, 0.25, 0.55),
                  theta_max=math.pi * 0.52, seg_u=8, seg_v=2,
                  front_lift=2.8, back_drop=3.4, color_top=c_hair_l, color_rim=c_hair_d)

    tufts = [
        ([(0.0, -1.6, 9.4), (0.0, 1.8, 14.2), (0.0, 6.2, 17.8)], [3.2, 2.0, 0.1]),
        ([(-3.8, -1.0, 8.8), (-5.2, 2.2, 13.0), (-6.8, 6.0, 15.8)], [2.7, 1.7, 0.1]),
        ([( 3.8, -1.0, 8.8), ( 5.2, 2.2, 13.0), ( 6.8, 6.0, 15.8)], [2.7, 1.7, 0.1]),
        ([(0.0, 5.6, 7.2), (0.0, 10.0, 8.4), (0.0, 13.6, 6.4)], [2.9, 1.8, 0.1]),
    ]
    for pts, rads in tufts:
        add_curved_tube(bm, pts, rads, n_seg=3, flatten=(1.05, 0.72),
                        color_start=c_hair_d, color_end=c_hair_l, pointed_tip=True)

    arc_n = 5
    def make_visor_arc(r_in, r_out, z_bot, z_top, col_mid, col_edge):
        rings = []
        vcols = {}
        for k in range(arc_n):
            t = k / (arc_n - 1)
            ang = math.radians(-76.0 + 152.0 * t)
            sx, sy = math.sin(ang), -math.cos(ang)
            c = col_mid if 1 <= k <= arc_n - 2 else col_edge
            vs = [
                bm.verts.new(Vector((sx * r_in,  sy * r_in,  z_bot))),
                bm.verts.new(Vector((sx * r_out, sy * r_out, z_bot))),
                bm.verts.new(Vector((sx * r_out, sy * r_out, z_top))),
                bm.verts.new(Vector((sx * r_in,  sy * r_in,  z_top))),
            ]
            for v in vs:
                vcols[v] = c
            rings.append(vs)
        faces = []
        for k in range(arc_n - 1):
            r0, r1 = rings[k], rings[k + 1]
            for j in range(4):
                jn = (j + 1) % 4
                faces.append(bm.faces.new((r0[j], r1[j], r1[jn], r0[jn])))
        faces.append(bm.faces.new(list(reversed(rings[0]))))
        faces.append(bm.faces.new(rings[-1]))
        paint_vert_map(bm, faces, vcols)

    make_visor_arc(10.0, 11.45, 0.4, 4.7, c_frame, c_trim)
    make_visor_arc(10.8, 11.95, 1.05, 4.05, c_bright, c_cyan)

    for side in (-1.0, 1.0):
        add_cylinder(bm, r1=2.1, r2=1.8, depth=1.6, segments=6,
                     center=(side * 11.1, -1.6, 2.55), rot_euler=(0.0, math.pi / 2.0, 0.0), color=c_trim)
        add_box(bm, size=(1.9, 1.5, 1.5), center=(side * 11.3, -1.6, 2.55), color=c_cyan)

    obj = create_object_from_bmesh("CyberVisor", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=72.0)


def build_valkyrie_wings(mat):
    """
    ValkyrieWings: Pair of sculpted layered multi-feather celestial back wings!
    Pivoted cleanly at upper-back (0, 0, 0), extending +/-X and -Z in glTF (+Y in Blender).
    """
    bm = bmesh.new()
    c_gold   = hex_col(0xFBBF24)
    c_gold_d = hex_col(0xD97706)
    c_white  = hex_col(0xF8FAFC)
    c_silver = hex_col(0xCBD5E1)
    c_cyan   = hex_col(0x38BDF8)

    add_box(bm, size=(5.0, 2.4, 5.2), center=(0.0, 1.0, 0.0), color=c_gold)

    for side in (-1.0, 1.0):
        spine_pts = [
            (side * 1.8,  1.2,  0.8),
            (side * 9.5,  4.8,  8.6),
            (side * 18.5, 7.6, 13.6),
            (side * 24.0, 9.4, 15.2),
        ]
        add_curved_tube(bm, spine_pts, [1.8, 1.45, 1.05, 0.2], n_seg=3,
                        color_start=c_gold_d, color_end=c_gold, pointed_tip=True)

        primary = [
            ([(side * 15.0, 6.4, 11.8), (side * 22.8, 9.6, 15.4), (side * 28.6, 12.2, 18.6)], [2.1, 1.5, 0.1]),
            ([(side * 13.0, 5.8,  9.6), (side * 21.4, 9.2, 10.6), (side * 27.2, 12.0, 11.4)], [2.1, 1.5, 0.1]),
            ([(side * 10.6, 4.9,  7.0), (side * 18.8, 8.2,  5.4), (side * 24.4, 10.8,  3.8)], [2.0, 1.45, 0.1]),
            ([(side *  8.0, 4.0,  4.0), (side * 15.2, 7.0,  0.4), (side * 20.0,  9.4, -3.2)], [1.9, 1.35, 0.1]),
            ([(side *  5.6, 3.0,  1.2), (side * 11.2, 5.6, -4.0), (side * 14.8,  7.8, -8.8)], [1.75, 1.2, 0.1]),
        ]
        for pts, rads in primary:
            add_curved_tube(bm, pts, rads, n_seg=3, flatten=(1.35, 0.34),
                            color_start=c_white, color_end=c_cyan, pointed_tip=True)

        coverts = [
            ([(side * 10.2, 4.4, 8.2), (side * 16.0, 6.8, 8.6),  (side * 20.4, 8.6,  8.8)], [1.75, 1.2, 0.08]),
            ([(side *  7.8, 3.5, 5.6), (side * 13.2, 5.8, 3.6),  (side * 17.2, 7.4,  1.6)], [1.65, 1.15, 0.08]),
            ([(side *  5.2, 2.5, 2.6), (side *  9.6, 4.4, -0.8), (side * 12.6, 6.0, -4.0)], [1.55, 1.05, 0.08]),
        ]
        for pts, rads in coverts:
            add_curved_tube(bm, pts, rads, n_seg=3, flatten=(1.30, 0.34),
                            color_start=c_silver, color_end=c_white, pointed_tip=True)

    obj = create_object_from_bmesh("ValkyrieWings", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=75.0)


def generate_headgear_glb():
    """Build and export public/models/headgear.glb (11 sculpted meshes, < 280 KB)."""
    clear_scene()

    mat_hair  = make_vcolor_material("HeadgearHairMat",  metallic=0.06, roughness=0.44)
    mat_armor = make_vcolor_material("HeadgearArmorMat", metallic=0.58, roughness=0.26)
    mat_cloth = make_vcolor_material("HeadgearClothMat", metallic=0.04, roughness=0.62)
    mat_wing  = make_vcolor_material("HeadgearWingMat",  metallic=0.35, roughness=0.30)

    items = [
        build_spiky_hair(mat_hair),
        build_super_spiky_hair(mat_hair),
        build_straw_hat(mat_cloth),
        build_mecha_helm(mat_armor),
        build_bat_cowl(mat_cloth),
        build_valkyrie_helm(mat_armor),
        build_viking_helm(mat_armor),
        build_reaper_hood(mat_cloth),
        build_kitsune_mask(mat_armor),
        build_cyber_visor(mat_armor),
        build_valkyrie_wings(mat_wing),
    ]

    for obj in items:
        obj.location = (0.0, 0.0, 0.0)
        obj.rotation_euler = (0.0, 0.0, 0.0)
        obj.scale = (1.0, 1.0, 1.0)

    os.makedirs(OUT_DIR, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=HEADGEAR_GLB,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_colors=True,
        export_attributes=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=False,
        export_animations=False,
    )
    print(f"[OK] Exported {HEADGEAR_GLB} ({len(items)} meshes)")


# =============================================================================
# PART 2: SCULPTED ARENA LANDMARKS PACK (public/models/arena_props.glb, < 260 KB)
# All 7 arena props pivoted cleanly at base y = 0.00 in glTF (z = 0 in Blender).
# =============================================================================


def build_colosseum_pillar(mat):
    """
    ColosseumPillar: Fluted classical stone column with stepped capital & glowing
    golden fire-brazier top (height ~62 units, base y = 0).
    """
    bm = bmesh.new()
    c_marble = hex_col(0xF1F5F9)
    c_stone  = hex_col(0xCBD5E1)
    c_shadow = hex_col(0x94A3B8)
    c_gold   = hex_col(0xFBBF24)
    c_bronze = hex_col(0x44403C)
    c_fire_o = hex_col(0xF59E0B)
    c_fire_y = hex_col(0xFEF08A)

    add_box(bm, size=(19.2, 19.2, 3.0), center=(0.0, 0.0, 1.5), color=c_shadow)
    add_box(bm, size=(16.2, 16.2, 2.4), center=(0.0, 0.0, 4.2), color=c_stone)
    add_torus(bm, major_r=6.8, minor_r=1.25, major_seg=8, minor_seg=3, center=(0.0, 0.0, 6.4), color=c_gold)

    # Fluted classical stone column shaft (10 alternating ridge/groove ribs -> Subsurf L1 = 20 smooth ribs!)
    n_flute = 10
    z_levels = [7.4, 28.0, 48.4]
    r_levels = [6.65, 6.20, 5.75]
    rings = []
    vcols = {}
    for z_val, r_base in zip(z_levels, r_levels):
        ring = []
        for i in range(n_flute):
            ang = (2.0 * math.pi * i) / n_flute
            r = r_base * (1.07 if i % 2 == 0 else 0.88)
            v = bm.verts.new(Vector((r * math.cos(ang), r * math.sin(ang), z_val)))
            vcols[v] = c_marble if i % 2 == 0 else c_stone
            ring.append(v)
        rings.append(ring)

    s_faces = []
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(n_flute):
            j = (i + 1) % n_flute
            s_faces.append(bm.faces.new((r0[i], r0[j], r1[j], r1[i])))
    s_faces.append(bm.faces.new(list(reversed(rings[0]))))
    s_faces.append(bm.faces.new(rings[-1]))
    paint_vert_map(bm, s_faces, vcols)

    add_torus(bm, major_r=6.1, minor_r=0.95, major_seg=6, minor_seg=3, center=(0.0, 0.0, 48.6), color=c_gold)
    add_cylinder(bm, r1=6.1, r2=8.6, depth=3.6, segments=6, center=(0.0, 0.0, 50.8), color=c_marble)
    add_box(bm, size=(17.6, 17.6, 2.4), center=(0.0, 0.0, 53.6), color=c_marble)

    brazier_prof = [
        (4.2, 54.6),
        (7.8, 56.2),
        (8.6, 58.2),
        (6.4, 57.2),
        (3.2, 56.6),
    ]
    build_lathe(bm, brazier_prof, segments=6, axis="Z",
                color_fn=lambda h, k: c_gold if k == 2 else c_bronze, smooth_vcol=True)

    flames = [
        ([(0.0, 0.0, 56.4), (0.3, -0.2, 60.4), (0.0, 0.0, 64.0)], [3.6, 2.2, 0.1]),
        ([(-2.8, -1.6, 56.8), (-3.8, -2.0, 59.6), (-4.2, -2.2, 61.8)], [2.0, 1.2, 0.08]),
        ([( 2.8,  1.6, 56.8), ( 3.8,  2.0, 59.6), ( 4.2,  2.2, 61.8)], [2.0, 1.2, 0.08]),
    ]
    for pts, rads in flames:
        add_curved_tube(bm, pts, rads, n_seg=3, color_start=c_fire_o, color_end=c_fire_y, pointed_tip=True)

    obj = create_object_from_bmesh("ColosseumPillar", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=75.0, ground_to_zero=True)


def build_torii_gate(mat):
    """
    ToriiGate: Traditional curved Japanese crimson-and-black Torii shrine gate
    (height ~92 units, width ~88 units, base y = 0).
    """
    bm = bmesh.new()
    c_crim  = hex_col(0xDC2626)
    c_darkr = hex_col(0x991B1B)
    c_black = hex_col(0x111827)
    c_gold  = hex_col(0xFACC15)

    for side in (-1.0, 1.0):
        add_cylinder(bm, r1=6.8, r2=5.8, depth=10.8, segments=6,
                     center=(side * 25.5, 0.0, 5.4), color=c_black)
        add_cylinder(bm, r1=5.1, r2=4.5, depth=70.0, segments=6,
                     center=(side * 24.4, 0.0, 44.8), rot_euler=(0.0, side * -0.025, 0.0), color=c_crim)
        add_cylinder(bm, r1=5.2, r2=5.2, depth=3.4, segments=6,
                     center=(side * 23.6, 0.0, 77.8), color=c_black)

    add_box(bm, size=(72.0, 4.8, 5.4), center=(0.0, 0.0, 62.5), color=c_crim)
    for side in (-1.0, 1.0):
        add_box(bm, size=(2.6, 6.0, 6.6), center=(side * 35.8, 0.0, 62.5), color=c_black)

    add_box(bm, size=(4.8, 4.4, 15.0), center=(0.0, 0.0, 71.0), color=c_crim)
    add_box(bm, size=(9.6, 6.2, 13.0), center=(0.0, -0.4, 70.8), color=c_gold)
    add_box(bm, size=(7.2, 6.6, 10.4), center=(0.0, -0.55, 70.8), color=c_black)

    # Sweeping upturned curved upper lintel (5 control stations -> Subsurf L1 = 9 silky stations!)
    beam_xs = [-44.8, -24.0, 0.0, 24.0, 44.8]
    shimaki_pts, kasagi_pts = [], []
    for x in beam_xs:
        u = abs(x) / 44.8
        curve_z = 7.4 * (u ** 2.2)
        shimaki_pts.append((x, 0.0, 80.2 + curve_z))
        kasagi_pts.append((x, 0.0, 84.4 + curve_z * 1.06))

    def loft_curved_beam(pts, hw_y, hh_z, col_main, col_tip):
        rings = []
        vcols = {}
        for idx, (x, y, z) in enumerate(pts):
            u = abs(x) / 44.8
            sy = hw_y * (1.0 + 0.18 * u)
            sz = hh_z * (1.0 + 0.14 * u)
            c = col_tip if (idx == 0 or idx == len(pts) - 1) else col_main
            ring = [
                bm.verts.new(Vector((x, y - sy, z - sz))),
                bm.verts.new(Vector((x, y + sy, z - sz))),
                bm.verts.new(Vector((x, y + sy * 1.15, z + sz))),
                bm.verts.new(Vector((x, y - sy * 1.15, z + sz))),
            ]
            for v in ring:
                vcols[v] = c
            rings.append(ring)
        faces = []
        for k in range(len(rings) - 1):
            r0, r1 = rings[k], rings[k + 1]
            for j in range(4):
                jn = (j + 1) % 4
                faces.append(bm.faces.new((r0[j], r1[j], r1[jn], r0[jn])))
        faces.append(bm.faces.new(list(reversed(rings[0]))))
        faces.append(bm.faces.new(rings[-1]))
        paint_vert_map(bm, faces, vcols)

    loft_curved_beam(shimaki_pts, hw_y=3.4, hh_z=2.3, col_main=c_crim, col_tip=c_darkr)
    loft_curved_beam(kasagi_pts,  hw_y=5.0, hh_z=2.4, col_main=c_black, col_tip=c_gold)

    obj = create_object_from_bmesh("ToriiGate", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=72.0, ground_to_zero=True)


def build_stone_lantern(mat):
    """
    StoneLantern: Sculpted traditional Japanese pagoda stone dojo lantern (Toro)
    with glowing warm amber core window (height ~42 units, base y = 0).
    """
    bm = bmesh.new()
    c_gran  = hex_col(0x94A3B8)
    c_dark  = hex_col(0x64748B)
    c_moss  = hex_col(0x4D7C0F)
    c_amber = hex_col(0xF59E0B)
    c_glow  = hex_col(0xFEF08A)

    base_prof = [
        (8.6,  0.0),
        (8.0,  3.4),
        (4.1,  7.0),
        (3.8, 13.0),
        (4.7, 14.2),
        (4.0, 18.4),
        (7.6, 22.0),
        (6.4, 22.8),
    ]
    build_lathe(
        bm, base_prof, segments=6, axis="Z",
        color_fn=lambda h, k: c_moss if k in (1, 6) else (c_dark if k in (0, 4) else c_gran),
        smooth_vcol=True,
    )

    add_cylinder(bm, r1=4.5, r2=4.5, depth=7.8, segments=6, center=(0.0, 0.0, 26.6), color=c_glow)
    add_torus(bm, major_r=4.6, minor_r=0.55, major_seg=6, minor_seg=3, center=(0.0, 0.0, 26.6), color=c_amber)
    for i in range(4):
        ang = (math.pi * 0.25) + (math.pi * 0.5) * i
        add_box(bm, size=(1.65, 1.65, 8.4),
                center=(math.cos(ang) * 5.25, math.sin(ang) * 5.25, 26.6),
                rot_euler=(0.0, 0.0, ang), color=c_dark)

    roof_prof = [
        ( 6.8, 30.4),
        (12.2, 32.0),
        ( 8.6, 35.0),
        ( 3.6, 37.6),
        ( 3.9, 38.8),
        ( 2.4, 40.8),
        ( 0.4, 42.4),
    ]
    build_lathe(
        bm, roof_prof, segments=6, axis="Z",
        color_fn=lambda h, k: c_moss if k == 1 else (c_dark if k in (0, 3) else c_gran),
        smooth_vcol=True,
    )

    obj = create_object_from_bmesh("StoneLantern", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=75.0, ground_to_zero=True)


def build_magma_turbine(mat):
    """
    MagmaTurbine: Industrial beveled dark-steel volcanic reactor core with hazard trim
    & glowing molten magma vent slats (height ~58 units, base y = 0).
    """
    bm = bmesh.new()
    c_steel  = hex_col(0x1E293B)
    c_armor  = hex_col(0x334155)
    c_dark   = hex_col(0x0F172A)
    c_hazard = hex_col(0xFACC15)
    c_lava   = hex_col(0xEA580C)
    c_magma  = hex_col(0xFEF08A)

    core_prof = [
        (15.2,  0.0),
        (14.4,  5.2),
        (13.5,  8.8),
        (13.5, 11.4),
        (10.5, 13.0),
        (10.4, 41.2),
        (13.5, 42.6),
        (13.5, 45.4),
        ( 9.8, 54.6),
        (10.8, 56.6),
        ( 8.0, 58.4),
    ]

    def core_col(h, k):
        if k in (2, 3, 6, 7):
            return c_hazard
        if k in (4, 5):
            return c_lava
        if k >= 9:
            return c_magma
        return c_steel if k in (0, 1, 8) else c_dark

    build_lathe(bm, core_prof, segments=6, axis="Z", color_fn=core_col, smooth_vcol=True)

    for z_slat in (21.5, 32.5):
        add_torus(bm, major_r=10.8, minor_r=1.35, major_seg=6, minor_seg=3,
                  center=(0.0, 0.0, z_slat), color=c_magma)

    for i in range(4):
        ang = (math.pi * 0.25) + (math.pi * 0.5) * i
        ca, sa = math.cos(ang), math.sin(ang)
        add_box(bm, size=(4.2, 5.4, 34.0), center=(ca * 12.2, sa * 12.2, 27.0),
                rot_euler=(0.0, 0.0, ang), color=c_armor)
        add_box(bm, size=(4.6, 7.2, 11.5), center=(ca * 14.8, sa * 14.8, 5.2),
                rot_euler=(0.0, -0.26, ang), color=c_steel)

    obj = create_object_from_bmesh("MagmaTurbine", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=72.0, ground_to_zero=True)


def build_ship_cannon(mat):
    """
    ShipCannon: Cast-iron pirate deck cannon mounted on beveled wooden naval carriage
    with 4 iron-rimmed wheels (length ~44 units, base y = 0, aiming +Z glTF / -Y Blender).
    """
    bm = bmesh.new()
    c_iron   = hex_col(0x1E293B)
    c_gun    = hex_col(0x334155)
    c_bronze = hex_col(0xD97706)
    c_gold   = hex_col(0xFBBF24)
    c_wood   = hex_col(0x78350F)
    c_oak    = hex_col(0x92400E)
    c_darkw  = hex_col(0x451A03)

    wheel_prof = [
        (3.4, -1.6),
        (4.6, -1.2),
        (4.6,  1.2),
        (3.4,  1.6),
    ]
    for sx in (-1.0, 1.0):
        for sy in (-10.2, 9.2):
            w_mat = Matrix.Translation(Vector((sx * 9.8, sy, 4.6))) @ Euler((0.0, math.pi / 2.0, 0.0), "XYZ").to_matrix().to_4x4()
            build_lathe(bm, wheel_prof, segments=6, axis="Z",
                        color_fn=lambda h, k: c_iron if k in (1, 2) else c_oak,
                        matrix=w_mat, smooth_vcol=True)

    for sy in (-10.2, 9.2):
        add_box(bm, size=(20.6, 3.2, 3.2), center=(0.0, sy, 4.8), color=c_darkw)
    add_box(bm, size=(15.4, 24.4, 2.4), center=(0.0, -0.6, 7.0), color=c_wood)

    for sx in (-1.0, 1.0):
        add_box(bm, size=(2.8, 22.8, 6.2), center=(sx * 7.2, -0.2, 10.6), color=c_oak)
        add_box(bm, size=(2.8, 15.2, 4.6), center=(sx * 7.2, -4.0, 14.8), color=c_wood)

    cannon_mat = Matrix.Translation(Vector((0.0, -1.8, 15.6))) @ Euler((0.14, 0.0, 0.0), "XYZ").to_matrix().to_4x4()
    barrel_prof = [
        (1.6, -21.4),  # Cascabel breech knob tip
        (2.8, -19.2),  # Cascabel ball
        (6.8, -16.2),  # Bronze breech ring
        (6.2, -14.0),
        (6.5,  -3.2),  # Mid bronze reinforcing ring
        (5.5,  -1.8),
        (5.6,  11.6),  # Chase bronze ring
        (4.7,  13.2),
        (4.8,  19.0),  # Muzzle neck
        (6.5,  21.4),  # Flared cannon muzzle astragal
        (5.6,  22.6),  # Muzzle face rim
        (3.6,  18.5),  # Recessed bore interior
    ]

    def barrel_col(h, k):
        if k in (0, 1, 2, 4, 6):
            return c_gold if k == 4 else c_bronze
        return c_gun if k in (3, 5, 7, 9) else c_iron

    build_lathe(bm, barrel_prof, segments=6, axis="Y_FWD",
                color_fn=barrel_col, matrix=cannon_mat, smooth_vcol=True)

    add_cylinder(bm, r1=2.1, r2=2.1, depth=18.2, segments=6,
                 center=(0.0, -4.8, 15.8), rot_euler=(0.0, math.pi / 2.0, 0.0), color=c_iron)

    obj = create_object_from_bmesh("ShipCannon", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=75.0, ground_to_zero=True)


def build_scifi_pylon(mat):
    """
    SciFiPylon: Futuristic angled titanium orbital energy spire with glowing cyan
    plasma rings (height ~68 units, base y = 0).
    """
    bm = bmesh.new()
    c_tit   = hex_col(0xE2E8F0)
    c_slate = hex_col(0x475569)
    c_dark  = hex_col(0x0F172A)
    c_cyan  = hex_col(0x22D3EE)
    c_glow  = hex_col(0x67E8F9)

    spire_prof = [
        (14.4,  0.0),
        (13.2,  4.4),
        ( 6.4,  8.4),
        ( 4.6, 36.0),
        ( 2.8, 60.0),
        ( 1.2, 68.4),
    ]
    build_lathe(
        bm, spire_prof, segments=6, axis="Z",
        color_fn=lambda h, k: c_glow if k >= 4 else (c_cyan if k in (2, 3) else (c_slate if k == 1 else c_dark)),
        smooth_vcol=True,
    )

    for i in range(3):
        ang = (2.0 * math.pi * i) / 3.0 + math.pi / 6.0
        ca, sa = math.cos(ang), math.sin(ang)
        fin_pts = [
            (ca * 13.0, sa * 13.0,  2.2),
            (ca *  9.4, sa *  9.4, 24.5),
            (ca *  6.2, sa *  6.2, 49.0),
            (ca *  3.2, sa *  3.2, 69.0),
        ]
        add_curved_tube(bm, fin_pts, [3.6, 2.8, 2.0, 0.2], n_seg=3, flatten=(0.65, 1.35),
                        color_start=c_slate, color_end=c_tit, pointed_tip=True)

    for z_ring, r_maj, r_min in ((21.5, 10.6, 1.15), (37.5, 8.6, 1.05), (53.0, 6.6, 0.95)):
        add_torus(bm, major_r=r_maj, minor_r=r_min, major_seg=8, minor_seg=3,
                  center=(0.0, 0.0, z_ring), color=c_glow)

    obj = create_object_from_bmesh("SciFiPylon", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=75.0, ground_to_zero=True)


def build_cyber_billboard(mat):
    """
    CyberBillboard: Sleek rooftop neon pylon beacon tower with angled holographic frame
    (height ~72 units, base y = 0, holographic display facing +Z glTF / -Y Blender).
    """
    bm = bmesh.new()
    c_dark   = hex_col(0x0F172A)
    c_steel  = hex_col(0x1E293B)
    c_slate  = hex_col(0x334155)
    c_cyan   = hex_col(0x22D3EE)
    c_holo   = hex_col(0x38BDF8)
    c_pink   = hex_col(0xEC4899)
    c_bright = hex_col(0xF472B6)

    add_box(bm, size=(24.0, 14.0, 4.2), center=(0.0, 0.0, 2.1), color=c_dark)
    add_box(bm, size=(19.0, 10.6, 3.2), center=(0.0, 0.0, 5.4), color=c_steel)

    for sx in (-1.0, 1.0):
        add_box(bm, size=(3.8, 4.8, 34.0), center=(sx * 6.8, 1.2, 23.0),
                rot_euler=(0.0, sx * -0.06, 0.0), color=c_steel)
        add_box(bm, size=(1.1, 5.3, 28.0), center=(sx * 8.4, 1.2, 23.0),
                rot_euler=(0.0, sx * -0.06, 0.0), color=c_cyan)
    add_box(bm, size=(14.4, 3.4, 2.8), center=(0.0, 1.2, 21.0), color=c_pink)

    m_board = Matrix.Translation(Vector((0.0, -1.6, 48.0))) @ Euler((-0.14, 0.0, 0.0), "XYZ").to_matrix().to_4x4()

    def add_b_box(size, pos, col):
        local = Matrix.Translation(Vector(pos)) @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
        ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m_board @ local)
        paint_faces(bm, list({f for v in ret["verts"] for f in v.link_faces}), col)

    add_b_box((38.6, 3.6, 2.8), (0.0, 0.0,  12.0), c_dark)
    add_b_box((38.6, 3.6, 2.8), (0.0, 0.0, -12.0), c_dark)
    add_b_box(( 2.8, 3.6, 22.0), (-18.0, 0.0, 0.0), c_dark)
    add_b_box(( 2.8, 3.6, 22.0), ( 18.0, 0.0, 0.0), c_dark)

    for sx in (-1.0, 1.0):
        add_b_box((6.4, 4.1, 1.6), (sx * 16.2, -0.3,  13.2), c_pink)
        add_b_box((6.4, 4.1, 1.6), (sx * 16.2, -0.3, -13.2), c_cyan)

    add_b_box((33.4, 1.4, 21.2), (0.0, 0.2, 0.0), c_holo)
    add_b_box((26.0, 1.8,  3.2), (0.0, -0.25,  4.8), c_bright)
    add_b_box((20.0, 1.8,  2.2), (-2.0, -0.25, -2.8), c_pink)

    add_cylinder(bm, r1=2.4, r2=0.8, depth=10.5, segments=6, center=(0.0, 0.6, 65.5), color=c_slate)
    add_box(bm, size=(2.6, 2.6, 2.6), center=(0.0, 0.6, 71.6),
            rot_euler=(math.pi / 4.0, math.pi / 4.0, 0.0), color=c_bright)

    obj = create_object_from_bmesh("CyberBillboard", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="planar_front", auto_smooth_deg=72.0, ground_to_zero=True)


def generate_arena_props_glb():
    """Build and export public/models/arena_props.glb (7 sculpted arena props, < 260 KB)."""
    clear_scene()

    mat_stone = make_vcolor_material("ArenaStoneMat", metallic=0.06, roughness=0.58)
    mat_wood  = make_vcolor_material("ArenaWoodMat",  metallic=0.14, roughness=0.45)
    mat_metal = make_vcolor_material("ArenaMetalMat", metallic=0.55, roughness=0.28)

    props = [
        build_colosseum_pillar(mat_stone),
        build_torii_gate(mat_wood),
        build_stone_lantern(mat_stone),
        build_magma_turbine(mat_metal),
        build_ship_cannon(mat_wood),
        build_scifi_pylon(mat_metal),
        build_cyber_billboard(mat_metal),
    ]

    for obj in props:
        obj.location = (0.0, 0.0, 0.0)
        obj.rotation_euler = (0.0, 0.0, 0.0)
        obj.scale = (1.0, 1.0, 1.0)

    os.makedirs(OUT_DIR, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=ARENA_PROPS_GLB,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_colors=True,
        export_attributes=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=False,
        export_animations=False,
    )
    print(f"[OK] Exported {ARENA_PROPS_GLB} ({len(props)} meshes)")


def main():
    generate_headgear_glb()
    generate_arena_props_glb()
    print("[DONE] All hero headgear & arena prop GLB assets built successfully.")


if __name__ == "__main__":
    main()
