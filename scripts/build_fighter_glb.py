#!/usr/bin/env python3
"""
Blender 4.0 Headless 3D Sculpted GLB Pipeline for GetAmped v2.

Generates two lightweight, stylized Chibi-Anime glTF 2.0 binary (.glb) asset packs:
  1. public/models/chibi_fighter.glb (< 300 KB)
     - Separate cleanly named sculpted body parts centered at their local pivot origins:
       Head, EarL, EarR, Torso, Belt, ArmL, ArmR, GloveL, GloveR,
       LegL, LegR, BootL, BootR, Cape
     - Applied Catmull-Clark Subdivision Surface (levels=2), smooth shading,
       weighted clean normals, and clean UVs (single material per mesh so Three.js
       GLTFLoader keeps each part as a single THREE.Mesh ready for per-skin materials).
  2. public/models/weapons.glb (< 200 KB)
     - Separate cleanly named sculpted stylized weapons centered at their grip pivot:
       Scythe, Mjolnir, Shield, RocketPod, Katana, Bat, Hammer, Bottle
     - Chamfered/beveled, lathe-turned, and stylized silhouettes with per-part baked
       COLOR_0 vertex colors on a single PBR material per weapon so Three.js
       GLTFLoader keeps each weapon as one crisp multi-tone THREE.Mesh.

Coordinate convention:
  Blender (+X right, -Y front, +Z up) -> glTF/Three.js (+X right, +Y up, +Z front)
  via export_yup=True.

Usage:
  blender --background --python scripts/build_fighter_glb.py
"""

import math
import os

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
OUT_DIR = os.path.join(PROJECT_ROOT, "public", "models")
FIGHTER_GLB = os.path.join(OUT_DIR, "chibi_fighter.glb")
WEAPONS_GLB = os.path.join(OUT_DIR, "weapons.glb")


# =============================================================================
# Scene & Mesh Utility Helpers
# =============================================================================


def clear_scene():
    """Reset the Blender scene to a clean empty state."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_material(name, base_color=(0.92, 0.92, 0.94, 1.0), metallic=0.05, roughness=0.45, use_vcolor=False):
    """Create a clean Principled BSDF material (optionally driven by vertex colors)."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness

    if use_vcolor:
        vcol = nt.nodes.new("ShaderNodeVertexColor")
        vcol.layer_name = "Col"
        nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])

    return mat


def srgb_to_linear(c):
    """Convert an sRGB channel (0..1) to linear space for Blender color attributes."""
    if c <= 0.04045:
        return c / 12.92
    return ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear_rgba(hex_val, alpha=1.0):
    """Convert 0xRRGGBB integer to Blender linear (r, g, b, a) tuple."""
    r = ((hex_val >> 16) & 0xFF) / 255.0
    g = ((hex_val >> 8) & 0xFF) / 255.0
    b = (hex_val & 0xFF) / 255.0
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), alpha)


def paint_faces(bm, faces, rgba):
    """Assign a linear RGBA vertex color to every loop of the given bmesh faces."""
    color_layer = bm.loops.layers.color.get("Col")
    if color_layer is None:
        color_layer = bm.loops.layers.color.new("Col")
    for f in faces:
        for loop in f.loops:
            loop[color_layer] = rgba


def create_object_from_bmesh(name, bm, mat=None):
    """Finalize bmesh normals, build a Blender Object linked to scene, and free bmesh."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    # Activate vertex color attribute for Blender 4.0 glTF COLOR_0 export if present
    if len(mesh.color_attributes) > 0:
        mesh.color_attributes.active_color_index = 0
        mesh.color_attributes.render_color_index = 0

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if mat is not None:
        obj.data.materials.append(mat)
    return obj


def assign_uvs(obj, mode="cylindrical_front", scale=1.0):
    """Generate clean UVs on the mesh."""
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data

    verts = mesh.vertices
    if not verts:
        return
    zs = [v.co.z for v in verts]
    xs = [v.co.x for v in verts]
    ys = [v.co.y for v in verts]
    z_min, z_max = min(zs), max(zs)
    z_span = max(z_max - z_min, 1e-4)
    x_min, x_max = min(xs), max(xs)
    x_span = max(x_max - x_min, 1e-4)
    y_min, y_max = min(ys), max(ys)
    y_span = max(y_max - y_min, 1e-4)

    for poly in mesh.polygons:
        for li in poly.loop_indices:
            v = verts[mesh.loops[li].vertex_index].co
            if mode == "spherical_front":
                # Front is -Y in Blender (+Z in glTF) -> u = 0.5 at (x=0, y<0)
                ang = math.atan2(v.x, -v.y)
                u = 0.5 + (ang / (2.0 * math.pi))
                r = max(v.length, 1e-4)
                val = max(-1.0, min(1.0, v.z / r))
                v_coord = 0.5 + math.asin(val) / math.pi
                uv_layer[li].uv = (u, v_coord)
            elif mode == "cylindrical_front":
                # u = 0.5 faces front (-Y Blender / +Z glTF) cleanly for torsoTex
                ang = math.atan2(v.x, -v.y)
                u = 0.5 + (ang / (2.0 * math.pi))
                v_coord = (v.z - z_min) / z_span
                uv_layer[li].uv = (u, v_coord)
            elif mode == "planar_front":
                u = (v.x - x_min) / x_span
                v_coord = (v.z - z_min) / z_span
                uv_layer[li].uv = (u, v_coord)
            elif mode == "planar_top":
                u = (v.x - x_min) / x_span
                v_coord = (v.y - y_min) / y_span
                uv_layer[li].uv = (u, v_coord)
            else:
                n = poly.normal
                ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
                if az >= ax and az >= ay:
                    u = (v.x - x_min) / x_span
                    v_coord = (v.y - y_min) / y_span
                elif ay >= ax and ay >= az:
                    u = (v.x - x_min) / x_span
                    v_coord = (v.z - z_min) / z_span
                else:
                    u = (v.y - y_min) / y_span
                    v_coord = (v.z - z_min) / z_span
                uv_layer[li].uv = (u * scale, v_coord * scale)


def finalize_mesh(obj, subsurf_levels=2, bevel_width=0.0, bevel_segments=1,
                  uv_mode="cylindrical_front", weighted_normals=True,
                  auto_smooth_deg=60.0):
    """Apply optional bevel, Subdivision Surface, smooth shading, weighted normals, and UVs."""
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)

    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    if bevel_width > 0.0:
        bev = obj.modifiers.new(name="Bevel", type="BEVEL")
        bev.width = bevel_width
        bev.segments = bevel_segments
        bev.limit_method = "ANGLE"
        bev.angle_limit = math.radians(32.0)
        bev.harden_normals = False
        bpy.ops.object.modifier_apply(modifier=bev.name)

    if subsurf_levels > 0:
        sub = obj.modifiers.new(name="Subsurf", type="SUBSURF")
        sub.levels = subsurf_levels
        sub.render_levels = subsurf_levels
        sub.uv_smooth = "PRESERVE_CORNERS"
        bpy.ops.object.modifier_apply(modifier=sub.name)

    mesh = obj.data
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    if hasattr(mesh, "use_auto_smooth"):
        mesh.use_auto_smooth = True
        mesh.auto_smooth_angle = math.radians(auto_smooth_deg)

    if weighted_normals:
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


def loft_rings(bm, rings, close_bottom=True, close_top=True, cap_pole_offset=(0.0, 0.0)):
    """
    Loft a sequence of equal-length vertex-coordinate rings into clean quad strips.
    rings: list of lists of (x, y, z) tuples, ordered CCW when viewed from +Z.
    Uses clean single n-gon caps when pole offset is zero (or low-vert quads for 4-seg),
    and crisp center-pole caps when domed cap_pole_offset != 0.
    """
    n_seg = len(rings[0])
    ring_verts = []
    for ring in rings:
        assert len(ring) == n_seg
        ring_verts.append([bm.verts.new(Vector(p)) for p in ring])

    created_faces = []
    for r_idx in range(len(ring_verts) - 1):
        r0 = ring_verts[r_idx]
        r1 = ring_verts[r_idx + 1]
        for i in range(n_seg):
            j = (i + 1) % n_seg
            created_faces.append(bm.faces.new((r0[i], r0[j], r1[j], r1[i])))

    if close_bottom:
        r0 = ring_verts[0]
        if abs(cap_pole_offset[0]) < 1e-4:
            created_faces.append(bm.faces.new(list(reversed(r0))))
        else:
            center = sum((v.co for v in r0), Vector()) / n_seg
            center.z += cap_pole_offset[0]
            vc = bm.verts.new(center)
            for i in range(n_seg):
                j = (i + 1) % n_seg
                created_faces.append(bm.faces.new((r0[j], r0[i], vc)))

    if close_top:
        rt = ring_verts[-1]
        if abs(cap_pole_offset[1]) < 1e-4:
            created_faces.append(bm.faces.new(rt))
        else:
            center = sum((v.co for v in rt), Vector()) / n_seg
            center.z += cap_pole_offset[1]
            vc = bm.verts.new(center)
            for i in range(n_seg):
                j = (i + 1) % n_seg
                created_faces.append(bm.faces.new((rt[i], rt[j], vc)))

    return created_faces


def build_lathe(bm, profile, segments=12, axis="Z", close_start=True, close_end=True,
                color_fn=None):
    """
    Revolve a 2D profile [(radius, height), ...] around an axis ('Z' or 'Y_FWD').
    When axis == 'Y_FWD', height maps along -Y (glTF +Z forward!) and cross-section is in XZ.
    """
    ring_verts = []
    valid_profile = []
    for r, h in profile:
        r_clamped = max(r, 0.001)
        valid_profile.append((r_clamped, h))
        ring = []
        for i in range(segments):
            ang = (2.0 * math.pi * i) / segments
            ca, sa = math.cos(ang), math.sin(ang)
            if axis == "Z":
                co = Vector((r_clamped * ca, r_clamped * sa, h))
            else:
                co = Vector((r_clamped * ca, -h, r_clamped * sa))
            ring.append(bm.verts.new(co))
        ring_verts.append(ring)

    faces = []
    for k in range(len(ring_verts) - 1):
        r0 = ring_verts[k]
        r1 = ring_verts[k + 1]
        h_mid = 0.5 * (valid_profile[k][1] + valid_profile[k + 1][1])
        ring_faces = []
        for i in range(segments):
            j = (i + 1) % segments
            if axis == "Z":
                f = bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
            else:
                f = bm.faces.new((r0[j], r0[i], r1[i], r1[j]))
            ring_faces.append(f)
            faces.append(f)
        if color_fn is not None:
            paint_faces(bm, ring_faces, color_fn(h_mid, k))

    if close_start:
        r0 = ring_verts[0]
        h0 = valid_profile[0][1]
        vc = bm.verts.new(Vector((0, 0, h0)) if axis == "Z" else Vector((0, -h0, 0)))
        cap_f = []
        for i in range(segments):
            j = (i + 1) % segments
            f = bm.faces.new((r0[j], r0[i], vc)) if axis == "Z" else bm.faces.new((r0[i], r0[j], vc))
            cap_f.append(f)
            faces.append(f)
        if color_fn is not None:
            paint_faces(bm, cap_f, color_fn(h0, 0))

    if close_end:
        rt = ring_verts[-1]
        ht = valid_profile[-1][1]
        vc = bm.verts.new(Vector((0, 0, ht)) if axis == "Z" else Vector((0, -ht, 0)))
        cap_f = []
        for i in range(segments):
            j = (i + 1) % segments
            f = bm.faces.new((rt[i], rt[j], vc)) if axis == "Z" else bm.faces.new((rt[j], rt[i], vc))
            cap_f.append(f)
            faces.append(f)
        if color_fn is not None:
            paint_faces(bm, cap_f, color_fn(ht, len(valid_profile) - 1))

    return faces


def add_chamfered_box(bm, size, center=(0, 0, 0), rot_euler=(0, 0, 0), bevel_amt=0.0,
                      bevel_segs=1, color=None):
    """Add a beveled box primitive into bm, optionally painted with linear RGBA vertex color."""
    mat = Matrix.Translation(Vector(center)) @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    scale_m = Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat @ scale_m)
    verts = ret["verts"]
    edges = list({e for v in verts for e in v.link_edges})
    faces = list({f for v in verts for f in v.link_faces})

    if bevel_amt > 0.0:
        bev_ret = bmesh.ops.bevel(
            bm,
            geom=edges,
            offset=bevel_amt,
            segments=bevel_segs,
            affect="EDGES",
            clamp_overlap=True,
            profile=0.5,
        )
        all_v = set(verts) | set(bev_ret.get("verts", []))
        faces = [f for f in {f for v in all_v if v.is_valid for f in v.link_faces} if f.is_valid]

    if color is not None:
        paint_faces(bm, faces, color)
    return faces


def add_cylinder_part(bm, radius1, radius2, depth, segments=10, center=(0, 0, 0),
                      rot_euler=(0, 0, 0), color=None, bevel_caps=0.0):
    """Add a smooth cylinder/cone part into bm with optional end-cap bevel."""
    mat = Matrix.Translation(Vector(center)) @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius1,
        radius2=radius2,
        depth=depth,
        matrix=mat,
    )
    verts = ret["verts"]
    faces = list({f for v in verts for f in v.link_faces})

    if bevel_caps > 0.0:
        cap_edges = [
            e for e in {e for v in verts for e in v.link_edges}
            if len(e.link_faces) == 2
            and abs(e.link_faces[0].normal.dot(e.link_faces[1].normal)) < 0.5
        ]
        if cap_edges:
            bev_ret = bmesh.ops.bevel(
                bm,
                geom=cap_edges,
                offset=bevel_caps,
                segments=1,
                affect="EDGES",
                clamp_overlap=True,
            )
            all_v = set(verts) | set(bev_ret.get("verts", []))
            faces = [f for f in {f for v in all_v if v.is_valid for f in v.link_faces} if f.is_valid]

    if color is not None:
        paint_faces(bm, faces, color)
    return faces


def add_torus_part(bm, major_r, minor_r, major_seg=12, minor_seg=6, center=(0, 0, 0),
                   rot_euler=(0, 0, 0), arc_angle=2.0 * math.pi, color=None):
    """Add a clean torus or partial torus ring into bm."""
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
            local = Vector((r * ct, r * st, minor_r * sp))
            ring.append(bm.verts.new(mat @ local))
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
            vc = bm.verts.new(sum((v.co for v in r), Vector()) / len(r))
            for j in range(minor_seg):
                jn = (j + 1) % minor_seg
                faces.append(bm.faces.new((r[jn], r[j], vc) if flip else (r[j], r[jn], vc)))

    if color is not None:
        paint_faces(bm, faces, color)
    return faces


# =============================================================================
# PART 1: STYLIZED CHIBI-ANIME FIGHTER BUILDERS (chibi_fighter.glb)
# All 14 parts use applied Subdivision Surface (levels=2) + smooth shading +
# weighted normals + clean UVs, tuned to stay super lightweight (< 300 KB total!).
# =============================================================================


def build_head(mat):
    """
    Sculpted smooth anime chibi head:
    - All-quad spherified cube base (cuts=2 -> 54 quads -> Subsurf L2 = 864 quads, zero pole pinch!)
    - Pre-compensated for Catmull-Clark volume shrinkage so final glTF size matches
      scene3d.js (~21.1 W x 19.6 H x 20.3 D) cleanly for faceDecal overlay!
    - Rounded cranium, full cute anime cheeks, subtle tapered jawline & chin, soft brow ridge.
    """
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)

    for v in bm.verts:
        p = v.co.normalized()
        nx, ny, nz = p.x, p.y, p.z

        # Compensate ~11% Catmull-Clark cage shrinkage so final surface matches ~10.6 x 9.8 x 10.2
        rx = 11.75
        ry = 11.30
        rz = 10.88

        x = nx * rx
        y = ny * ry
        z = nz * rz

        front = max(0.0, -ny)
        # Soft rounded anime cheeks on lower-mid front sides
        cheek = math.exp(-((nz + 0.22) / 0.34) ** 2) * (abs(nx) ** 1.2) * (0.4 + 0.6 * front)
        x *= 1.0 + 0.055 * cheek
        y -= 0.34 * cheek * front

        # Subtle tapered anime jawline & cute chin
        if nz < -0.25:
            jaw_t = min(1.0, (-nz - 0.25) / 0.75)
            x *= 1.0 - 0.16 * (jaw_t ** 1.35)
            chin_center = math.exp(-(nx / 0.42) ** 2)
            z -= 0.48 * (jaw_t ** 1.5) * chin_center * (0.35 + 0.65 * front)
            y -= 0.24 * (jaw_t ** 1.4) * chin_center * front

        # Soft brow ridge above eyes
        brow = math.exp(-((nz - 0.30) / 0.22) ** 2) * (front ** 1.5)
        y -= 0.26 * brow * (0.7 + 0.3 * math.cos(nx * math.pi))

        # Rounded back-top cranium fullness
        back_top = max(0.0, ny) * max(0.0, nz + 0.15)
        y += 0.38 * back_top
        z += 0.22 * back_top

        v.co = Vector((x, y, z))

    obj = create_object_from_bmesh("Head", bm, mat)
    return finalize_mesh(obj, subsurf_levels=2, uv_mode="spherical_front", auto_smooth_deg=70.0)


def build_ear(name, side, mat):
    """
    Sculpted stylized chibi ear (side = -1 for EarL on -X, +1 for EarR on +X).
    Clean 10-quad sculpted cage -> Subsurf L2 = 160 quads (~320 tris), zero bloat!
    Centered at local pivot (0, 0, 0) with rounded outer helix & subtle inner concha dimple.
    """
    bm = bmesh.new()
    # Build a sculpted 2-loop ear cage (6 outer + inner concha cup)
    bmesh.ops.create_cube(bm, size=2.0)
    # Subdivide vertically once for upper helix vs lower lobe contour (10 quads total)
    horiz_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1.0]
    bmesh.ops.subdivide_edges(bm, edges=horiz_edges, cuts=1)

    for v in bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        # Compensate subsurf shrinkage for final size ~2.8 W x 4.5 H x 3.6 D
        x = nx * 1.95
        y = ny * 2.35
        z = nz * 2.95

        # Fuller top helix, cute tapered bottom earlobe
        taper = 1.0 + 0.18 * nz
        y *= taper
        x *= 0.90 + 0.14 * nz

        # Sweep outer helix slightly backward (+Y)
        if nx * side > 0.0:
            y += 0.55
            # Slight inner concha tuck at middle-front (-Y, z=0)
            if ny < 0.0 and abs(nz) < 0.2:
                y += 0.65
                x -= side * 0.28

        v.co = Vector((x, y, z))

    obj = create_object_from_bmesh(name, bm, mat)
    return finalize_mesh(obj, subsurf_levels=2, uv_mode="spherical_front", auto_smooth_deg=70.0)


def build_torso(mat):
    """
    Tapered athletic chibi jacket/chest sculpt with collar lapel and rounded shoulders!
    Clean 8-sided x 5-ring cage + collar recess -> Subsurf L2 = ~672 quads (silky smooth!).
    Centered at local pivot (0, 0, 0), UVs aligned so u=0.5 faces +Z front in Three.js.
    """
    bm = bmesh.new()
    n_seg = 8

    # (z, rx, ry, y_shift, chest_bulge, shoulder_lift, collar_open)
    levels = [
        (-8.6, 6.8, 5.5,  0.10, 0.00, 0.00, 0.00),  # Bottom jacket hem / hip base
        (-4.6, 7.1, 5.7,  0.02, 0.14, 0.00, 0.00),  # Athletic tapered waist
        ( 2.4, 9.5, 6.8, -0.22, 0.68, 0.42, 0.00),  # Broad athletic hero chest
        ( 7.4, 8.3, 6.0, -0.05, 0.22, 0.72, 0.00),  # Rounded hero shoulder yoke
        (10.5, 5.8, 5.1,  0.22, 0.00, 0.00, 1.00),  # Raised turned-up anime jacket collar lapel
    ]

    rings = []
    for z_val, rx, ry, y_off, chest_b, sh_lift, col_open in levels:
        ring = []
        for i in range(n_seg):
            ang = (2.0 * math.pi * i) / n_seg - math.pi / 2.0
            ca, sa = math.cos(ang), math.sin(ang)
            front = max(0.0, -sa)
            back = max(0.0, sa)
            side_amt = abs(ca)

            x = ca * rx
            y = sa * ry + y_off
            z = z_val

            if chest_b > 0.0:
                pec = (front ** 1.35) * (0.65 + 0.35 * math.sin(side_amt * math.pi))
                y -= chest_b * pec
                y += chest_b * 0.35 * (back ** 1.5)

            if sh_lift > 0.0:
                z += sh_lift * (side_amt ** 2.0)
                x *= 1.0 + 0.06 * sh_lift * (side_amt ** 2.0)

            if col_open > 0.0:
                z += col_open * (0.75 * back - 1.75 * (front ** 1.7))
                x *= 1.0 + 0.08 * col_open * side_amt
                y -= 0.45 * col_open * front

            ring.append((x, y, z))
        rings.append(ring)

    inner_neck = [
        (math.cos((2.0 * math.pi * i) / n_seg - math.pi / 2.0) * 4.0,
         math.sin((2.0 * math.pi * i) / n_seg - math.pi / 2.0) * 3.7 + 0.15,
         8.3)
        for i in range(n_seg)
    ]
    rings.append(inner_neck)

    loft_rings(bm, rings, close_bottom=True, close_top=True, cap_pole_offset=(0.0, 0.0))

    obj = create_object_from_bmesh("Torso", bm, mat)
    return finalize_mesh(obj, subsurf_levels=2, uv_mode="cylindrical_front", auto_smooth_deg=70.0)


def build_torso_mecha(mat):
    """
    TorsoMecha: Beveled futuristic Iron-Reactor chest armor plate with recessed glowing
    circular chest core rim & angular layered shoulder pauldrons!
    Same pivot (0,0,0) and envelope as Torso; single mesh, cylindrical_front UVs.
    """
    bm = bmesh.new()
    n_seg = 8

    # Core armored mecha cuirass loft (angular broad chest, tapered armored abdomen)
    levels = [
        (-8.4, 6.7, 5.4,  0.10, 0.00, 0.00),  # Armored pelvis/waist hem
        (-4.4, 6.8, 5.5,  0.05, 0.10, 0.00),  # Tapered reactor waist
        ( 1.6, 9.6, 6.9, -0.35, 0.95, 0.45),  # Bold faceted mecha pectoral cuirass
        ( 6.8, 8.7, 6.1, -0.10, 0.35, 0.70),  # Upper clavicle armor plate
        ( 9.8, 5.7, 5.1,  0.15, 0.00, 0.00),  # Raised armored tech neck collar
    ]
    rings = []
    for z_val, rx, ry, y_off, chest_b, sh_lift in levels:
        ring = []
        for i in range(n_seg):
            ang = (2.0 * math.pi * i) / n_seg - math.pi / 2.0
            ca, sa = math.cos(ang), math.sin(ang)
            front = max(0.0, -sa)
            back = max(0.0, sa)
            side_amt = abs(ca)

            x = ca * rx
            y = sa * ry + y_off
            z = z_val
            if chest_b > 0.0:
                y -= chest_b * (front ** 1.25)
                y += chest_b * 0.42 * (back ** 1.4)
            if sh_lift > 0.0:
                z += sh_lift * (side_amt ** 1.8)
            ring.append((x, y, z))
        rings.append(ring)

    inner_neck = [
        (math.cos((2.0 * math.pi * i) / n_seg - math.pi / 2.0) * 4.1,
         math.sin((2.0 * math.pi * i) / n_seg - math.pi / 2.0) * 3.8 + 0.15,
         8.0)
        for i in range(n_seg)
    ]
    rings.append(inner_neck)
    loft_rings(bm, rings, close_bottom=True, close_top=True, cap_pole_offset=(0.0, 0.0))

    # Beveled sculpted front chest armor carapace & stepped abs plate
    add_chamfered_box(bm, size=(12.4, 2.3, 7.8), center=(0.0, -5.85, 2.55),
                      rot_euler=(0.10, 0.0, 0.0), bevel_amt=0.0)
    add_chamfered_box(bm, size=(7.8, 1.5, 3.9), center=(0.0, -5.45, -3.55),
                      rot_euler=(-0.08, 0.0, 0.0), bevel_amt=0.0)

    # Recessed circular chest reactor housing rim + inner glowing core disc (-Y front / +Z glTF)
    add_torus_part(bm, major_r=3.05, minor_r=0.76, major_seg=8, minor_seg=4,
                   center=(0.0, -6.95, 2.65), rot_euler=(math.pi / 2.0, 0.0, 0.0))
    add_cylinder_part(bm, radius1=2.35, radius2=2.05, depth=0.75, segments=8,
                      center=(0.0, -6.68, 2.65), rot_euler=(math.pi / 2.0, 0.0, 0.0))

    # Angular layered shoulder pauldrons (+/-X) + sleek rear thruster armor pods (+Y)
    for side in (-1.0, 1.0):
        add_chamfered_box(bm, size=(5.6, 8.8, 3.0), center=(side * 9.0, -0.1, 6.85),
                          rot_euler=(0.0, side * 0.42, side * -0.10), bevel_amt=0.0)
        add_chamfered_box(bm, size=(4.5, 7.4, 2.2), center=(side * 10.2, 0.1, 4.35),
                          rot_euler=(0.0, side * 0.72, side * -0.08), bevel_amt=0.0)
        add_chamfered_box(bm, size=(3.3, 2.5, 6.4), center=(side * 3.55, 5.75, 2.9),
                          rot_euler=(-0.18, 0.0, side * -0.12), bevel_amt=0.0)

    obj = create_object_from_bmesh("TorsoMecha", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="cylindrical_front", auto_smooth_deg=54.0)


def build_torso_ninja(mat):
    """
    TorsoNinja: High-collar stealth shinobi combat vest with sculpted cross-chest straps
    & dynamic collar flaps!
    Same pivot (0,0,0) and envelope as Torso; single mesh, cylindrical_front UVs.
    """
    bm = bmesh.new()
    n_seg = 8

    # Fitted stealth shinobi vest with dramatic high wrap-around collar
    levels = [
        (-8.4, 6.6, 5.3,  0.10, 0.00, 0.00),  # Fitted tunic hem
        (-4.5, 6.7, 5.4,  0.04, 0.10, 0.00),  # Lean shinobi waist
        ( 2.0, 8.9, 6.4, -0.18, 0.55, 0.00),  # Athletic padded combat vest chest
        ( 7.0, 8.1, 5.9, -0.02, 0.18, 0.00),  # Shoulder yoke
        (10.8, 6.3, 5.7,  0.22, 0.00, 1.00),  # High upturned shinobi collar rim
    ]
    rings = []
    for z_val, rx, ry, y_off, chest_b, col_flag in levels:
        ring = []
        for i in range(n_seg):
            ang = (2.0 * math.pi * i) / n_seg - math.pi / 2.0
            ca, sa = math.cos(ang), math.sin(ang)
            front = max(0.0, -sa)
            back = max(0.0, sa)
            side_amt = abs(ca)

            x = ca * rx
            y = sa * ry + y_off
            z = z_val
            if chest_b > 0.0:
                y -= chest_b * (front ** 1.35)
                y += chest_b * 0.30 * (back ** 1.4)
            if col_flag > 0.0:
                # High wrap-around collar on sides & back, sharp V-notch drop in front
                z += 0.90 * back + 0.60 * side_amt - 3.15 * (front ** 1.65)
                x *= 1.0 + 0.12 * side_amt
                y += 0.50 * back - 0.35 * front
            ring.append((x, y, z))
        rings.append(ring)

    inner_neck = [
        (math.cos((2.0 * math.pi * i) / n_seg - math.pi / 2.0) * 4.2,
         math.sin((2.0 * math.pi * i) / n_seg - math.pi / 2.0) * 3.9 + 0.18,
         8.1)
        for i in range(n_seg)
    ]
    rings.append(inner_neck)
    loft_rings(bm, rings, close_bottom=True, close_top=True, cap_pole_offset=(0.0, 0.0))

    # Sculpted Cross-Chest X-Harness Straps (front -Y and back +Y) + dynamic collar & shoulder flaps
    for side in (-1.0, 1.0):
        add_chamfered_box(bm, size=(2.2, 1.25, 16.6), center=(0.0, -6.15, 0.35),
                          rot_euler=(0.04, side * 0.62, 0.0), bevel_amt=0.0)
        add_chamfered_box(bm, size=(2.1, 1.20, 16.0), center=(0.0, 5.70, 0.45),
                          rot_euler=(-0.04, side * 0.62, 0.0), bevel_amt=0.0)
        add_chamfered_box(bm, size=(3.6, 5.8, 4.5), center=(side * 5.8, -1.8, 9.2),
                          rot_euler=(0.24, side * -0.45, side * -0.32), bevel_amt=0.0)
        add_chamfered_box(bm, size=(4.4, 7.0, 1.6), center=(side * 8.6, 0.0, 6.1),
                          rot_euler=(0.0, side * 0.52, side * -0.06), bevel_amt=0.0)

    # Center front shinobi harness buckle clasp & kunai chest pouch accents
    add_chamfered_box(bm, size=(3.6, 1.45, 3.2), center=(0.0, -6.55, 0.9), bevel_amt=0.0)
    for side in (-1.0, 1.0):
        add_chamfered_box(bm, size=(2.5, 1.55, 3.2), center=(side * 4.5, -5.65, -4.4),
                          rot_euler=(0.0, 0.0, side * 0.18), bevel_amt=0.0)

    obj = create_object_from_bmesh("TorsoNinja", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="cylindrical_front", auto_smooth_deg=60.0)


def build_torso_hero(mat):
    """
    TorsoHero: Heroic sculpted chest plate with raised central diamond crest emblem
    & broad athletic cape-clasp shoulders!
    Same pivot (0,0,0) and envelope as Torso; single mesh, cylindrical_front UVs.
    """
    bm = bmesh.new()
    n_seg = 8

    # Broad V-taper heroic sculpted chest cuirass
    levels = [
        (-8.4, 6.6, 5.4,  0.08, 0.00, 0.00),  # Trim heroic waist hem
        (-4.5, 6.9, 5.6,  0.00, 0.18, 0.00),  # Tapered athletic abs
        ( 2.2, 9.9, 7.1, -0.30, 0.92, 0.55),  # Heroic broad pectoral breastplate
        ( 7.2, 9.0, 6.2, -0.06, 0.30, 0.85),  # Broad athletic cape-yoke shoulders
        ( 9.9, 5.6, 5.0,  0.18, 0.00, 0.00),  # Sculpted heroic neckline collar
    ]
    rings = []
    for z_val, rx, ry, y_off, chest_b, sh_lift in levels:
        ring = []
        for i in range(n_seg):
            ang = (2.0 * math.pi * i) / n_seg - math.pi / 2.0
            ca, sa = math.cos(ang), math.sin(ang)
            front = max(0.0, -sa)
            back = max(0.0, sa)
            side_amt = abs(ca)

            x = ca * rx
            y = sa * ry + y_off
            z = z_val
            if chest_b > 0.0:
                pec = (front ** 1.30) * (0.72 + 0.28 * math.sin(side_amt * math.pi))
                y -= chest_b * pec
                y += chest_b * 0.36 * (back ** 1.5)
            if sh_lift > 0.0:
                z += sh_lift * (side_amt ** 1.85)
                x *= 1.0 + 0.06 * sh_lift * (side_amt ** 1.9)
            ring.append((x, y, z))
        rings.append(ring)

    inner_neck = [
        (math.cos((2.0 * math.pi * i) / n_seg - math.pi / 2.0) * 4.0,
         math.sin((2.0 * math.pi * i) / n_seg - math.pi / 2.0) * 3.7 + 0.15,
         8.1)
        for i in range(n_seg)
    ]
    rings.append(inner_neck)
    loft_rings(bm, rings, close_bottom=True, close_top=True, cap_pole_offset=(0.0, 0.0))

    # Raised Central Sculpted Diamond Crest Emblem on front sternum (-Y Blender / +Z glTF)
    crest_outer = [
        Vector(( 0.0, -6.55,  5.55)),
        Vector(( 3.45, -6.30,  3.60)),
        Vector(( 2.45, -6.45,  0.85)),
        Vector(( 0.0, -6.60, -1.25)),
        Vector((-2.45, -6.45,  0.85)),
        Vector((-3.45, -6.30,  3.60)),
    ]
    crest_inner = [
        Vector(( 0.0, -7.45,  4.85)),
        Vector(( 2.55, -7.25,  3.30)),
        Vector(( 1.80, -7.35,  1.25)),
        Vector(( 0.0, -7.50, -0.35)),
        Vector((-1.80, -7.35,  1.25)),
        Vector((-2.55, -7.25,  3.30)),
    ]
    vo = [bm.verts.new(p) for p in crest_outer]
    vi = [bm.verts.new(p) for p in crest_inner]
    v_peak = bm.verts.new(Vector((0.0, -7.85, 2.35)))
    v_back = bm.verts.new(Vector((0.0, -5.85, 2.35)))
    for i in range(6):
        j = (i + 1) % 6
        bm.faces.new((vo[i], vo[j], vi[j], vi[i]))
        bm.faces.new((vi[i], vi[j], v_peak))
        bm.faces.new((vo[j], vo[i], v_back))

    # Broad athletic shoulder caps + Twin Sculpted Hero Cape-Clasp Medallions + cape yoke bar
    for side in (-1.0, 1.0):
        add_chamfered_box(bm, size=(5.4, 8.4, 3.2), center=(side * 9.0, -0.1, 6.75),
                          rot_euler=(0.0, side * 0.36, 0.0), bevel_amt=0.0)
        add_cylinder_part(bm, radius1=2.15, radius2=1.75, depth=1.25, segments=8,
                          center=(side * 5.65, -4.65, 7.15),
                          rot_euler=(math.pi / 2.0 - 0.32, 0.0, side * -0.25))

    add_chamfered_box(bm, size=(12.6, 2.3, 2.4), center=(0.0, 4.95, 7.45), bevel_amt=0.0)

    obj = create_object_from_bmesh("TorsoHero", bm, mat)
    return finalize_mesh(obj, subsurf_levels=1, uv_mode="cylindrical_front", auto_smooth_deg=62.0)


def build_belt(mat):
    """
    Sculpted contoured hero waist belt + beveled metallic buckle plate.
    Clean 6x4 oval belt strap + crisp buckle cage -> Subsurf L2 = ~576 quads (24-seg oval)!
    Centered at local pivot (0, 0, 0), buckle facing front (-Y Blender / +Z glTF).
    """
    bm = bmesh.new()

    major_seg = 6
    minor_seg = 4
    rx_band, ry_band = 8.45, 6.85
    thick = 1.28
    half_h = 1.85

    sec_pts = [
        ( 1.00, -1.00),
        ( 1.00,  1.00),
        (-0.85,  0.92),
        (-0.85, -0.92),
    ]
    rings = []
    for i in range(major_seg):
        ang = (2.0 * math.pi * i) / major_seg - math.pi / 2.0
        ca, sa = math.cos(ang), math.sin(ang)
        nx, ny = ca / rx_band, sa / ry_band
        nlen = math.hypot(nx, ny)
        nx, ny = nx / nlen, ny / nlen
        cx, cy = ca * rx_band, sa * ry_band

        ring = []
        for rad_o, z_o in sec_pts:
            ring.append(bm.verts.new(Vector((cx + nx * rad_o * thick, cy + ny * rad_o * thick, z_o * half_h))))
        rings.append(ring)

    for i in range(major_seg):
        r0 = rings[i]
        r1 = rings[(i + 1) % major_seg]
        for j in range(minor_seg):
            jn = (j + 1) % minor_seg
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))

    add_chamfered_box(bm, size=(5.8, 2.5, 4.4), center=(0.0, -7.05, 0.0), bevel_amt=0.0)
    add_chamfered_box(bm, size=(3.4, 1.4, 2.5), center=(0.0, -7.95, 0.0), bevel_amt=0.0)

    obj = create_object_from_bmesh("Belt", bm, mat)
    return finalize_mesh(obj, subsurf_levels=2, uv_mode="cylindrical_front", auto_smooth_deg=70.0)


def build_arm(name, side, mat):
    """
    Tapered muscular chibi upper-arm / sleeve mesh with smooth rounded shoulder cap.
    Clean 6-sided x 4-ring cage -> Subsurf L2 = ~336 quads (24 radial segments, silky smooth!).
    Pivot at shoulder joint center (0, 0, 0), hanging down -Z Blender (-Y glTF).
    """
    bm = bmesh.new()
    n_seg = 6

    levels = [
        ( 2.3, 2.85, 2.80, 0.00, 0.00),  # Rounded shoulder dome crown
        ( 0.4, 3.90, 3.80, 0.38, 0.42),  # Smooth deltoid shoulder cap
        (-2.6, 3.45, 3.40, 0.14, 0.22),  # Muscular bicep / rolled sleeve
        (-5.8, 2.85, 2.85, 0.00, 0.00),  # Rounded elbow/cuff cap
    ]

    rings = []
    for z_val, rx, ry, x_shift, m_bulge in levels:
        ring = []
        for i in range(n_seg):
            ang = (2.0 * math.pi * i) / n_seg
            ca, sa = math.cos(ang), math.sin(ang)
            out_fac = max(0.0, ca * side)
            front_fac = max(0.0, -sa)
            x = ca * rx + side * (x_shift + m_bulge * out_fac * 0.6)
            y = sa * ry - m_bulge * 0.45 * front_fac
            ring.append((x, y, z_val))
        rings.append(ring)

    loft_rings(bm, rings, close_bottom=True, close_top=True, cap_pole_offset=(0.0, 0.0))

    obj = create_object_from_bmesh(name, bm, mat)
    return finalize_mesh(obj, subsurf_levels=2, uv_mode="cylindrical_front", auto_smooth_deg=70.0)


def build_glove(name, side, mat):
    """
    Oversized expressive GetAmped/Brawlhalla stylized fighting glove/fist!
    Clean 6-sided x 5-ring sculpted fist + wrist cuff + plump thumb -> Subsurf L2 = ~528 quads!
    Pivot at center of fist (0, 0, 0). Knuckle ridge faces -Y Blender (+Z glTF).
    """
    bm = bmesh.new()
    n_seg = 6

    levels = [
        ( 4.8, 4.35, 4.15,  0.10, 0.00),  # Flared wrist cuff bevel lip
        ( 3.0, 3.40, 3.30,  0.05, 0.00),  # Wrist cuff cinch groove
        ( 0.8, 5.75, 6.05, -0.60, 1.05),  # Upper dorsal fist + bold knuckle ridge
        (-1.8, 5.65, 5.95, -0.65, 0.95),  # Main oversized fist & curled fingers
        (-4.4, 4.10, 4.15, -0.10, 0.00),  # Rounded bottom fist pad
    ]

    rings = []
    for z_val, rx, ry, y_off, k_ridge in levels:
        ring = []
        for i in range(n_seg):
            ang = (2.0 * math.pi * i) / n_seg - math.pi / 2.0
            ca, sa = math.cos(ang), math.sin(ang)
            front = max(0.0, -sa)
            x = ca * rx
            y = sa * ry + y_off

            if k_ridge > 0.0 and front > 0.25:
                y -= k_ridge * (front ** 1.35)
                x *= 1.0 + 0.09 * (front ** 1.4)

            ring.append((x, y, z_val))
        rings.append(ring)

    loft_rings(bm, rings, close_bottom=True, close_top=True, cap_pole_offset=(0.0, 0.0))

    thumb_mat = (
        Matrix.Translation(Vector((-side * 4.05, -3.45, -0.15)))
        @ Euler((0.25, side * 0.45, side * 0.35), "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((2.55, 3.35, 2.55, 1.0))
    )
    bmesh.ops.create_cube(bm, size=1.8, matrix=thumb_mat)

    obj = create_object_from_bmesh(name, bm, mat)
    return finalize_mesh(obj, subsurf_levels=2, uv_mode="spherical_front", auto_smooth_deg=70.0)


def build_leg(name, side, mat):
    """
    Tapered sculpted combat pants / thigh mesh.
    Clean 6-sided x 4-ring cage -> Subsurf L2 = ~336 quads!
    Pivot at hip joint center (0, 0, 0), hanging down -Z Blender (-Y glTF).
    """
    bm = bmesh.new()
    n_seg = 6

    levels = [
        ( 2.2, 3.30, 3.20, 0.00, 0.00),  # Hip joint dome
        (-0.4, 4.15, 4.05, 0.28, 0.35),  # Upper athletic thigh / combat pants
        (-3.4, 3.75, 3.90, 0.24, 0.38),  # Sculpted quad + combat pant taper
        (-6.5, 2.95, 2.95, 0.00, 0.00),  # Knee cuff cap
    ]

    rings = []
    for z_val, rx, ry, x_out, q_front in levels:
        ring = []
        for i in range(n_seg):
            ang = (2.0 * math.pi * i) / n_seg
            ca, sa = math.cos(ang), math.sin(ang)
            out_fac = max(0.0, ca * side)
            front_fac = max(0.0, -sa)
            x = ca * rx + side * x_out * out_fac
            y = sa * ry - q_front * front_fac
            ring.append((x, y, z_val))
        rings.append(ring)

    loft_rings(bm, rings, close_bottom=True, close_top=True, cap_pole_offset=(0.0, 0.0))

    obj = create_object_from_bmesh(name, bm, mat)
    return finalize_mesh(obj, subsurf_levels=2, uv_mode="cylindrical_front", auto_smooth_deg=70.0)


def build_boot(name, side, mat):
    """
    Chunky stylized hero combat boot with beveled thick sole, rounded heroic toe cap,
    and padded ankle cuff!
    Clean 6-sided x 4-ring sculpted boot + 6-sided x 3-ring cuff -> Subsurf L2 = ~576 quads!
    Pivot at boot center (0, 0, 0), toe pointing front (-Y Blender / +Z glTF).
    """
    bm = bmesh.new()

    contour_2d = [
        ( 0.00, -7.55),  # Front toe tip
        ( 4.75, -3.55),  # Right forefoot ball
        ( 4.25,  2.75),  # Right heel
        ( 0.00,  5.05),  # Back heel center
        (-4.25,  2.75),  # Left heel
        (-4.75, -3.55),  # Left forefoot ball
    ]
    contour_asym = []
    for cx, cy in contour_2d:
        if cx * side > 0 and cy < 0:
            cx *= 1.05
        elif cx * side < 0 and cy < -2.0:
            cx *= 0.96
        contour_asym.append((cx, cy))

    sole_levels = [
        (-4.65, 0.96, 0.96, 0.00),  # Bottom tread bevel
        (-3.20, 1.06, 1.05, 0.00),  # Thick midsole ledge
        (-0.55, 0.92, 0.94, 0.25),  # Plump hero boot vamp & toe cap dome
        ( 1.45, 0.72, 0.62, 1.35),  # Instep slope toward ankle
    ]
    sole_rings = []
    for z_val, sx, sy, y_shift in sole_levels:
        ring = []
        for cx, cy in contour_asym:
            z_mod = z_val
            if z_val > -1.0 and cy < -2.0:
                z_mod += 0.48 * ((-cy - 2.0) / 5.5)
            ring.append((cx * sx, cy * sy + y_shift, z_mod))
        sole_rings.append(ring)

    loft_rings(bm, sole_rings, close_bottom=True, close_top=True, cap_pole_offset=(0.0, 0.0))

    n_cuff = 6
    cuff_levels = [
        (0.95, 3.65, 3.75, 0.90),
        (2.60, 4.35, 4.45, 0.70),  # Padded chunky ankle cuff bulge
        (4.30, 3.95, 4.15, 0.60),  # Flared cuff lip with raised front tongue
    ]
    cuff_rings = []
    for z_val, rx, ry, y_off in cuff_levels:
        ring = []
        for i in range(n_cuff):
            ang = (2.0 * math.pi * i) / n_cuff - math.pi / 2.0
            ca, sa = math.cos(ang), math.sin(ang)
            front = max(0.0, -sa)
            z_loc = z_val + (0.75 * front if z_val > 3.0 else 0.0)
            ring.append((ca * rx, sa * ry + y_off, z_loc))
        cuff_rings.append(ring)

    loft_rings(bm, cuff_rings, close_bottom=True, close_top=True, cap_pole_offset=(0.0, 0.0))

    obj = create_object_from_bmesh(name, bm, mat)
    return finalize_mesh(obj, subsurf_levels=2, uv_mode="cylindrical_front", auto_smooth_deg=70.0)


def build_cape(mat):
    """
    Gently flared dynamic hero cape mesh with soft vertical folds & organic curved silhouette!
    Clean 5x4 watertight cloth ribbon -> Subsurf L2 = ~640 quads (crisp billowing hero folds!).
    Pivot at top shoulder-mount hinge (0, 0, 0) so cape.rotation.x billows cleanly from shoulders!
    """
    bm = bmesh.new()
    cols = 5
    rows = 4
    thickness = 0.80

    front_grid = []
    back_grid = []

    for r in range(rows):
        v = r / (rows - 1)
        half_w = 9.0 + 4.1 * (v ** 1.15)
        base_z = 0.35 - 23.0 * v
        billow_y = 0.20 + 5.6 * (v ** 1.35) + 0.95 * math.sin(v * math.pi)

        f_row = []
        b_row = []
        for c in range(cols):
            u = (c / (cols - 1)) * 2.0 - 1.0
            x = u * half_w
            arch_y = -1.65 * (u * u) * (1.0 - 0.55 * v)
            fold_amp = 0.22 + 1.45 * (v ** 1.2)
            fold_y = fold_amp * math.cos(u * math.pi * 2.0)
            hem_z = -0.95 * (v ** 1.5) * (1.0 - 0.75 * (u * u))
            shoulder_z = -0.55 * (1.0 - v) * (u * u)

            y = billow_y + arch_y + fold_y
            z = base_z + hem_z + shoulder_z
            t_local = thickness * (1.0 - 0.35 * v)
            f_row.append(bm.verts.new(Vector((x, y - 0.5 * t_local, z))))
            b_row.append(bm.verts.new(Vector((x, y + 0.5 * t_local, z))))

        front_grid.append(f_row)
        back_grid.append(b_row)

    for r in range(rows - 1):
        for c in range(cols - 1):
            bm.faces.new((front_grid[r][c], front_grid[r + 1][c], front_grid[r + 1][c + 1], front_grid[r][c + 1]))
            bm.faces.new((back_grid[r][c], back_grid[r][c + 1], back_grid[r + 1][c + 1], back_grid[r + 1][c]))

    for c in range(cols - 1):
        bm.faces.new((front_grid[0][c], front_grid[0][c + 1], back_grid[0][c + 1], back_grid[0][c]))
        bm.faces.new((front_grid[-1][c + 1], front_grid[-1][c], back_grid[-1][c], back_grid[-1][c + 1]))
    for r in range(rows - 1):
        bm.faces.new((front_grid[r + 1][0], front_grid[r][0], back_grid[r][0], back_grid[r + 1][0]))
        bm.faces.new((front_grid[r][-1], front_grid[r + 1][-1], back_grid[r + 1][-1], back_grid[r][-1]))

    obj = create_object_from_bmesh("Cape", bm, mat)
    return finalize_mesh(obj, subsurf_levels=2, uv_mode="planar_front", auto_smooth_deg=70.0)


def generate_fighter_glb():
    """Build and export public/models/chibi_fighter.glb."""
    clear_scene()

    skin_mat = make_pbr_material("SkinMat", base_color=(0.98, 0.84, 0.72, 1.0), metallic=0.0, roughness=0.52)
    torso_mat = make_pbr_material("TorsoMat", base_color=(0.92, 0.94, 0.98, 1.0), metallic=0.05, roughness=0.45)
    belt_mat = make_pbr_material("BeltMat", base_color=(0.85, 0.72, 0.28, 1.0), metallic=0.55, roughness=0.28)
    arm_mat = make_pbr_material("ArmMat", base_color=(0.90, 0.92, 0.96, 1.0), metallic=0.05, roughness=0.45)
    glove_mat = make_pbr_material("GloveMat", base_color=(0.94, 0.36, 0.28, 1.0), metallic=0.15, roughness=0.35)
    leg_mat = make_pbr_material("LegMat", base_color=(0.26, 0.32, 0.44, 1.0), metallic=0.05, roughness=0.50)
    boot_mat = make_pbr_material("BootMat", base_color=(0.88, 0.90, 0.94, 1.0), metallic=0.12, roughness=0.38)
    cape_mat = make_pbr_material("CapeMat", base_color=(0.86, 0.18, 0.22, 1.0), metallic=0.0, roughness=0.62)

    parts = [
        build_head(skin_mat),
        build_ear("EarL", -1, skin_mat),
        build_ear("EarR",  1, skin_mat),
        build_torso(torso_mat),
        build_torso_mecha(torso_mat),
        build_torso_ninja(torso_mat),
        build_torso_hero(torso_mat),
        build_belt(belt_mat),
        build_arm("ArmL", -1, arm_mat),
        build_arm("ArmR",  1, arm_mat),
        build_glove("GloveL", -1, glove_mat),
        build_glove("GloveR",  1, glove_mat),
        build_leg("LegL", -1, leg_mat),
        build_leg("LegR",  1, leg_mat),
        build_boot("BootL", -1, boot_mat),
        build_boot("BootR",  1, boot_mat),
        build_cape(cape_mat),
    ]

    for obj in parts:
        obj.location = (0.0, 0.0, 0.0)
        obj.rotation_euler = (0.0, 0.0, 0.0)
        obj.scale = (1.0, 1.0, 1.0)

    os.makedirs(OUT_DIR, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=FIGHTER_GLB,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_colors=False,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=False,
        export_animations=False,
    )
    print(f"[OK] Exported {FIGHTER_GLB} ({len(parts)} meshes)")


# =============================================================================
# PART 2: STYLIZED 3D WEAPON BUILDERS (weapons.glb, < 200 KB)
# Each weapon is a single cleanly named THREE.Mesh with COLOR_0 multi-tone styling!
# =============================================================================


def build_scythe(mat):
    """
    Soul Scythe: Curved aggressive reaping blade with beveled edge, ornate collar & wrapped shaft.
    Grip pivot at (0, 0, 0); shaft extends along -Y Blender (+Z glTF), crescent blade sweeps to +X.
    """
    bm = bmesh.new()
    c_obs = hex_to_linear_rgba(0x111827)
    c_teal = hex_to_linear_rgba(0x0E7490)
    c_wrap = hex_to_linear_rgba(0x334155)
    c_cyan = hex_to_linear_rgba(0x22D3EE)
    c_edge = hex_to_linear_rgba(0x67E8F9)

    # 1. Lathe-turned obsidian polearm shaft with ribbed grip wraps & spiked pommel
    shaft_profile = [
        (0.05, -13.2),
        (1.95, -10.0),
        (1.25,  -9.0),
        (1.22,  -4.0),
        (1.50,  -3.0),
        (1.25,  -1.6),
        (1.50,   0.0),  # Grip pivot
        (1.25,   1.6),
        (1.50,   2.8),
        (1.20,  15.4),
        (1.56,  16.6),  # Glowing cyan accent ring
        (1.22,  17.8),
        (1.34,  23.4),
        (2.15,  24.8),  # Ornate neck collar flare
        (1.85,  26.4),
    ]

    def shaft_color(h, _k):
        if h < -9.2:
            return c_teal
        if -3.6 <= h <= 3.0:
            return c_wrap
        if 15.8 <= h <= 17.5:
            return c_cyan
        if h > 23.8:
            return c_teal
        return c_obs

    build_lathe(bm, shaft_profile, segments=8, axis="Y_FWD", color_fn=shaft_color)

    # 2. Ornate chamfered blade socket collar & faceted diamond soul gem
    add_chamfered_box(bm, size=(3.6, 4.6, 3.8), center=(0.2, -25.0, 0.4),
                      bevel_amt=0.55, bevel_segs=1, color=c_obs)
    gem_mat = Matrix.Translation(Vector((0.4, -25.8, 1.6))) @ Matrix.Diagonal((1.65, 2.05, 1.65, 1.0))
    ret = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0, matrix=gem_mat)
    paint_faces(bm, list({f for v in ret["verts"] for f in v.link_faces}), c_cyan)

    # 3. Sweeping Sculpted Crescent Reaping Blade (11 smooth stations, sharp beveled inner edge!)
    blade_stations = [
        (-2.0, -26.2, 2.1, 0.70,  16.0),
        ( 0.8, -26.7, 4.2, 0.88,  -4.0),
        ( 4.0, -27.3, 5.2, 0.86, -15.0),
        ( 7.6, -27.0, 5.6, 0.82, -28.0),
        (11.4, -25.8, 5.4, 0.74, -40.0),
        (14.8, -23.6, 4.8, 0.65, -52.0),
        (17.8, -20.5, 4.1, 0.55, -65.0),
        (20.0, -16.8, 3.3, 0.44, -78.0),
        (21.4, -12.8, 2.3, 0.32, -90.0),
        (21.8,  -9.2, 1.2, 0.18, -100.0),
        (21.0,  -6.5, 0.25, 0.08, -110.0),
    ]

    blade_rings = []
    for sx, sy, width, half_t, deg in blade_stations:
        ang = math.radians(deg)
        dx, dy = math.sin(ang), math.cos(ang)
        p_spine = Vector((sx, sy, 0.0))
        p_up_sp = Vector((sx + dx * width * 0.26, sy + dy * width * 0.26,  half_t))
        p_up_ed = Vector((sx + dx * width * 0.74, sy + dy * width * 0.74,  half_t * 0.36))
        p_edge  = Vector((sx + dx * width,        sy + dy * width,         0.0))
        p_dn_ed = Vector((sx + dx * width * 0.74, sy + dy * width * 0.74, -half_t * 0.36))
        p_dn_sp = Vector((sx + dx * width * 0.26, sy + dy * width * 0.26, -half_t))
        blade_rings.append([bm.verts.new(p) for p in (p_spine, p_up_sp, p_up_ed, p_edge, p_dn_ed, p_dn_sp)])

    for k in range(len(blade_rings) - 1):
        r0, r1 = blade_rings[k], blade_rings[k + 1]
        for j in range(6):
            jn = (j + 1) % 6
            f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            paint_faces(bm, [f], c_obs if j in (0, 5) else (c_teal if j in (1, 4) else c_edge))

    for idx, flip in [(0, True), (-1, False)]:
        r = blade_rings[idx]
        vc = bm.verts.new(sum((v.co for v in r), Vector()) / len(r))
        for j in range(6):
            jn = (j + 1) % 6
            f = bm.faces.new((r[jn], r[j], vc) if flip else (r[j], r[jn], vc))
            paint_faces(bm, [f], c_obs if idx == 0 else c_edge)

    obj = create_object_from_bmesh("Scythe", bm, mat)
    return finalize_mesh(obj, subsurf_levels=0, uv_mode="planar_front", auto_smooth_deg=55.0)


def build_mjolnir(mat):
    """
    Mjolnir: Chamfered mythic Thunder Warhammer head with rune trim ridges & pommel ring.
    Grip pivot at (0, 0, 0); handle along +Z Blender (+Y glTF), striking faces along +/-Y Blender (+/-Z glTF).
    """
    bm = bmesh.new()
    c_leather = hex_to_linear_rgba(0x78350F)
    c_uru = hex_to_linear_rgba(0x94A3B8)
    c_dark = hex_to_linear_rgba(0x334155)
    c_violet = hex_to_linear_rgba(0xA855F7)
    c_bolt = hex_to_linear_rgba(0x38BDF8)

    handle_profile = [
        (1.65, -11.4),
        (2.20, -10.6),
        (2.15,  -9.5),
        (1.42,  -8.6),
        (1.70,  -6.6),
        (1.42,  -4.4),
        (1.70,  -2.2),
        (1.42,   0.0),
        (1.70,   2.2),
        (1.48,   3.6),
        (2.35,   4.8),
        (2.10,   5.4),
    ]

    def h_color(z, _k):
        return c_uru if (z < -9.0 or z > 3.8) else c_leather

    build_lathe(bm, handle_profile, segments=8, axis="Z", color_fn=h_color)

    # Pommel ring at bottom (z = -13.2)
    add_torus_part(bm, major_r=2.1, minor_r=0.45, major_seg=10, minor_seg=5,
                   center=(0.0, 0.0, -13.2), rot_euler=(math.pi / 2.0, 0.0, 0.0), color=c_leather)

    # Heavy Chamfered Mythic Warhammer Head (45-deg Uru chamfers)
    add_chamfered_box(bm, size=(9.8, 15.8, 9.2), center=(0.0, 0.0, 9.8),
                      bevel_amt=1.45, bevel_segs=1, color=c_uru)
    add_chamfered_box(bm, size=(7.2, 13.0, 1.3), center=(0.0, 0.0, 14.55),
                      bevel_amt=0.32, bevel_segs=1, color=c_dark)
    add_chamfered_box(bm, size=(7.2, 13.0, 1.1), center=(0.0, 0.0, 5.15),
                      bevel_amt=0.28, bevel_segs=1, color=c_dark)

    # Stepped beveled striking face plates & glowing violet rune frames
    for s in (-1.0, 1.0):
        add_chamfered_box(bm, size=(7.4, 1.25, 6.9), center=(0.0, s * 8.10, 9.8),
                          bevel_amt=0.30, bevel_segs=1, color=c_dark)
        add_chamfered_box(bm, size=(5.6, 0.65, 5.1), center=(0.0, s * 8.65, 9.8),
                          bevel_amt=0.0, color=c_violet)

    # Raised rune trim ridges on flanks (+/-X)
    for s in (-1.0, 1.0):
        add_chamfered_box(bm, size=(0.85, 11.4, 2.3), center=(s * 4.95, 0.0, 9.8),
                          bevel_amt=0.18, bevel_segs=1, color=c_bolt)
        for dy in (-4.2, 4.2):
            add_chamfered_box(bm, size=(0.95, 1.2, 5.6), center=(s * 4.88, dy, 9.8),
                              bevel_amt=0.0, color=c_dark)

    obj = create_object_from_bmesh("Mjolnir", bm, mat)
    return finalize_mesh(obj, subsurf_levels=0, uv_mode="cylindrical_front", auto_smooth_deg=58.0)


def build_shield(mat):
    """
    Vibranium Disc Shield: Concave beveled circular shield with concentric raised armor rings
    & crisp 5-pointed central star boss!
    Flat in XY (Blender) -> XZ (glTF), convex outer face toward +Z Blender (+Y glTF).
    """
    bm = bmesh.new()
    c_red = hex_to_linear_rgba(0xDC2626)
    c_silver = hex_to_linear_rgba(0xE2E8F0)
    c_blue = hex_to_linear_rgba(0x0284C7)
    c_cyan = hex_to_linear_rgba(0x38BDF8)
    c_dark = hex_to_linear_rgba(0x1E293B)

    n_seg = 18
    profile_pts = [
        ( 0.01,  2.15, c_blue),
        ( 3.95,  1.95, c_blue),
        ( 4.15,  1.62, c_red),
        ( 6.15,  1.42, c_red),
        ( 6.35,  1.15, c_silver),
        ( 8.35,  0.88, c_silver),
        ( 8.55,  0.52, c_red),
        (10.45,  0.02, c_red),
        (10.85, -0.32, c_cyan),
        (10.85, -0.78, c_cyan),
        (10.20, -1.05, c_dark),
        ( 6.20,  0.05, c_dark),
        ( 0.01,  0.75, c_dark),
    ]

    rings = []
    for r, z, _col in profile_pts:
        ring = [
            bm.verts.new(Vector((r * math.cos(2.0 * math.pi * i / n_seg),
                                 r * math.sin(2.0 * math.pi * i / n_seg), z)))
            for i in range(n_seg)
        ]
        rings.append(ring)

    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        col = profile_pts[k + 1][2] if k == 0 else profile_pts[k][2]
        if k in (7, 8):
            col = c_cyan
        elif k >= 9:
            col = c_dark
        for i in range(n_seg):
            j = (i + 1) % n_seg
            f = bm.faces.new((r0[j], r0[i], r1[i], r1[j]))
            paint_faces(bm, [f], col)

    # Crisp Beveled 5-Pointed Central Star Boss on convex front face (+Z)
    star_outer_r, star_inner_r = 3.25, 1.32
    star_z_base, star_z_peak = 1.88, 2.62
    ring_base, ring_top = [], []
    for i in range(10):
        ang = (math.pi * 2.0 * i) / 10.0 - math.pi / 2.0
        r = star_outer_r if (i % 2 == 0) else star_inner_r
        ring_base.append(bm.verts.new(Vector((r * math.cos(ang), r * math.sin(ang), star_z_base))))
        ring_top.append(bm.verts.new(Vector((r * 0.72 * math.cos(ang), r * 0.72 * math.sin(ang), star_z_base + 0.32))))
    v_peak = bm.verts.new(Vector((0.0, 0.0, star_z_peak)))

    for i in range(10):
        j = (i + 1) % 10
        f_side = bm.faces.new((ring_base[i], ring_base[j], ring_top[j], ring_top[i]))
        f_top = bm.faces.new((ring_top[i], ring_top[j], v_peak))
        paint_faces(bm, [f_side, f_top], c_silver)

    for sx in (-2.6, 2.6):
        add_chamfered_box(bm, size=(0.9, 5.2, 0.9), center=(sx, 0.0, -0.15),
                          bevel_amt=0.0, color=c_dark)

    obj = create_object_from_bmesh("Shield", bm, mat)
    return finalize_mesh(obj, subsurf_levels=0, uv_mode="planar_top", auto_smooth_deg=55.0)


def build_rocket_pod(mat):
    """
    Armored Twin-Tube Micro Rocket Launcher Pod with angled stabilizer fins & nozzle bevels!
    Grip pivot at (0, 0, 0); barrels aim forward along -Y Blender (+Z glTF).
    """
    bm = bmesh.new()
    c_red = hex_to_linear_rgba(0xDC2626)
    c_gun = hex_to_linear_rgba(0x1E293B)
    c_steel = hex_to_linear_rgba(0x64748B)
    c_gold = hex_to_linear_rgba(0xFACC15)
    c_orange = hex_to_linear_rgba(0xFB923C)

    # Main beveled armored housing & collars
    add_chamfered_box(bm, size=(9.8, 14.4, 7.6), center=(0.0, -1.8, 0.6),
                      bevel_amt=0.95, bevel_segs=1, color=c_red)
    add_chamfered_box(bm, size=(10.5, 2.2, 8.3), center=(0.0, -8.4, 0.6),
                      bevel_amt=0.42, bevel_segs=1, color=c_gun)
    add_chamfered_box(bm, size=(10.5, 2.2, 8.3), center=(0.0,  5.0, 0.6),
                      bevel_amt=0.42, bevel_segs=1, color=c_gun)

    # Top targeting rail & tactical grip
    add_chamfered_box(bm, size=(3.0, 8.2, 1.8), center=(0.0, -2.0, 5.1),
                      bevel_amt=0.30, bevel_segs=1, color=c_gun)
    add_chamfered_box(bm, size=(1.4, 1.8, 1.2), center=(0.0, -5.8, 5.6),
                      bevel_amt=0.0, color=c_gold)
    add_chamfered_box(bm, size=(2.6, 3.2, 4.8), center=(0.0, 0.2, -3.6),
                      rot_euler=(0.24, 0.0, 0.0), bevel_amt=0.35, bevel_segs=1, color=c_gun)

    # Twin-tube launch barrels + beveled muzzle rings + protruding fiery warhead cones
    for sx in (-2.55, 2.55):
        add_cylinder_part(bm, radius1=2.35, radius2=2.25, depth=4.4, segments=10,
                          center=(sx, -10.4, 0.6), rot_euler=(math.pi / 2.0, 0.0, 0.0),
                          color=c_steel, bevel_caps=0.24)
        add_torus_part(bm, major_r=2.15, minor_r=0.36, major_seg=10, minor_seg=5,
                       center=(sx, -12.4, 0.6), rot_euler=(math.pi / 2.0, 0.0, 0.0), color=c_gun)
        add_cylinder_part(bm, radius1=1.65, radius2=0.18, depth=3.2, segments=8,
                          center=(sx, -12.6, 0.6), rot_euler=(math.pi / 2.0, 0.0, 0.0),
                          color=c_orange)

    # 4 angled aerodynamic stabilizer fins
    for sx in (-1.0, 1.0):
        for sz, roll in ((1.0, 0.58), (-1.0, -0.58)):
            add_chamfered_box(
                bm,
                size=(3.2, 6.2, 0.85),
                center=(sx * 5.8, 1.4, 0.6 + sz * 2.8),
                rot_euler=(0.0, sx * roll, sx * 0.22),
                bevel_amt=0.0,
                color=c_gold,
            )

    # Rear beveled exhaust thruster
    add_cylinder_part(bm, radius1=2.4, radius2=3.1, depth=2.6, segments=10,
                      center=(0.0, 6.8, 0.6), rot_euler=(math.pi / 2.0, 0.0, 0.0),
                      color=c_gun, bevel_caps=0.20)
    add_cylinder_part(bm, radius1=1.9, radius2=1.9, depth=0.8, segments=8,
                      center=(0.0, 7.9, 0.6), rot_euler=(math.pi / 2.0, 0.0, 0.0),
                      color=c_orange)

    obj = create_object_from_bmesh("RocketPod", bm, mat)
    return finalize_mesh(obj, subsurf_levels=0, uv_mode="cylindrical_front", auto_smooth_deg=58.0)


def build_katana(mat):
    """
    Curved Anime Katana: Gently arched sori blade with crisp shinogi ridge, beveled tsuba guard,
    habaki collar, and diamond-wrapped oval hilt (tsuka).
    Grip pivot at (0, 0, 0); blade extends along -Y Blender (+Z glTF), curving up (+Z Blender / +Y glTF).
    """
    bm = bmesh.new()
    c_hilt = hex_to_linear_rgba(0x1E293B)
    c_wrap = hex_to_linear_rgba(0x38BDF8)
    c_gold = hex_to_linear_rgba(0xFACC15)
    c_steel = hex_to_linear_rgba(0xE2E8F0)
    c_edge = hex_to_linear_rgba(0x67E8F9)

    n_h = 8
    hilt_stations = [
        (-7.0, 0.95, 1.32, c_gold),
        (-6.2, 1.05, 1.42, c_gold),
        (-5.6, 0.92, 1.28, c_hilt),
        (-4.4, 1.08, 1.46, c_wrap),
        (-3.2, 0.92, 1.28, c_hilt),
        (-2.0, 1.08, 1.46, c_wrap),
        (-0.8, 0.92, 1.28, c_hilt),
        ( 0.4, 1.08, 1.46, c_wrap),
        ( 1.4, 0.98, 1.36, c_gold),
    ]
    h_rings = []
    for y_fwd, rx, rz, _col in hilt_stations:
        ring = [
            bm.verts.new(Vector((rx * math.cos(2.0 * math.pi * i / n_h), -y_fwd, rz * math.sin(2.0 * math.pi * i / n_h))))
            for i in range(n_h)
        ]
        h_rings.append(ring)

    for k in range(len(h_rings) - 1):
        r0, r1 = h_rings[k], h_rings[k + 1]
        col = hilt_stations[k][3]
        for i in range(n_h):
            j = (i + 1) % n_h
            f = bm.faces.new((r0[j], r0[i], r1[i], r1[j]))
            paint_faces(bm, [f], col)

    r0 = h_rings[0]
    vc0 = bm.verts.new(Vector((0.0, 7.25, 0.0)))
    for i in range(n_h):
        j = (i + 1) % n_h
        paint_faces(bm, [bm.faces.new((r0[i], r0[j], vc0))], c_gold)

    # Ornate beveled Tsuba handguard & Habaki collar
    add_cylinder_part(bm, radius1=3.45, radius2=3.45, depth=0.95, segments=12,
                      center=(0.0, -1.95, 0.0), rot_euler=(math.pi / 2.0, 0.0, 0.0),
                      color=c_gold, bevel_caps=0.22)
    add_chamfered_box(bm, size=(1.25, 1.55, 2.35), center=(0.0, -2.95, 0.05),
                      bevel_amt=0.18, bevel_segs=1, color=c_gold)

    # Curved Anime Katana Blade with shinogi ridge & kissaki tip
    blade_stations = []
    n_len = 10
    for s in range(n_len):
        t = s / (n_len - 1)
        y_fwd = 3.5 + 27.5 * t
        sori_z = 2.15 * (t ** 1.85)
        if t < 0.85:
            h_blade = 2.35 - 0.55 * t
            half_w = 0.50 - 0.14 * t
        else:
            tip_t = (t - 0.85) / 0.15
            h_blade = 1.88 * (1.0 - 0.88 * tip_t)
            half_w = 0.38 * (1.0 - 0.85 * tip_t)

        p_spine_l = Vector((-half_w * 0.65, -y_fwd, sori_z + h_blade * 0.48))
        p_spine_r = Vector(( half_w * 0.65, -y_fwd, sori_z + h_blade * 0.48))
        p_shin_r  = Vector(( half_w,        -y_fwd, sori_z + h_blade * 0.10))
        p_edge    = Vector(( 0.0,           -y_fwd, sori_z - h_blade * 0.52))
        p_shin_l  = Vector((-half_w,        -y_fwd, sori_z + h_blade * 0.10))
        blade_stations.append([bm.verts.new(p) for p in (p_spine_l, p_spine_r, p_shin_r, p_edge, p_shin_l)])

    for k in range(len(blade_stations) - 1):
        r0, r1 = blade_stations[k], blade_stations[k + 1]
        for j in range(5):
            jn = (j + 1) % 5
            f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            paint_faces(bm, [f], c_edge if j in (2, 3) else c_steel)

    rt = blade_stations[-1]
    v_tip = bm.verts.new(Vector((0.0, -32.2, 2.55)))
    for j in range(5):
        jn = (j + 1) % 5
        paint_faces(bm, [bm.faces.new((rt[j], rt[jn], v_tip))], c_edge)

    obj = create_object_from_bmesh("Katana", bm, mat)
    return finalize_mesh(obj, subsurf_levels=0, uv_mode="planar_front", auto_smooth_deg=45.0)


def build_bat(mat):
    """
    Smooth lathe-turned spiked/taped baseball bat.
    Grip pivot at (0, 0, 0); extends forward along -Y Blender (+Z glTF).
    """
    bm = bmesh.new()
    c_tape = hex_to_linear_rgba(0x1E293B)
    c_tape2 = hex_to_linear_rgba(0x334155)
    c_wood = hex_to_linear_rgba(0xD97706)
    c_gold = hex_to_linear_rgba(0xFACC15)
    c_steel = hex_to_linear_rgba(0xCBD5E1)

    bat_profile = [
        (0.65, -4.8),
        (2.15, -4.3),
        (2.10, -3.5),
        (1.38, -2.8),
        (1.52, -1.2),
        (1.36,  0.4),
        (1.52,  2.0),
        (1.42,  3.8),
        (1.65,  7.0),
        (2.15, 11.0),
        (2.72, 15.0),
        (3.05, 17.6),
        (3.22, 18.2),
        (3.22, 20.0),
        (3.08, 20.5),
        (2.96, 22.8),
        (2.15, 24.1),
        (1.20, 24.3),
        (0.60, 23.9),
    ]

    def bat_color(h, k):
        if h < -3.0:
            return c_gold
        if h <= 3.9:
            return c_tape if (k % 2 == 0) else c_tape2
        if 17.8 <= h <= 20.2:
            return c_gold
        return c_wood

    build_lathe(bm, bat_profile, segments=12, axis="Y_FWD", color_fn=bat_color)

    # Ring of 6 stylized beveled arcade power spikes near sweet spot
    for i in range(6):
        ang = (2.0 * math.pi * i) / 6.0
        ca, sa = math.cos(ang), math.sin(ang)
        pos = Vector((ca * 3.15, -21.4, sa * 3.15))
        q = Vector((0.0, 0.0, 1.0)).rotation_difference(Vector((ca, 0.0, sa)))
        add_cylinder_part(bm, radius1=0.72, radius2=0.14, depth=1.55, segments=5,
                          center=pos, rot_euler=q.to_euler("XYZ"), color=c_steel)

    obj = create_object_from_bmesh("Bat", bm, mat)
    return finalize_mesh(obj, subsurf_levels=0, uv_mode="cylindrical_front", auto_smooth_deg=55.0)


def build_hammer(mat):
    """
    Chunky chamfered arcade power mallet!
    Grip pivot at (0, 0, 0); handle along +Z Blender (+Y glTF), striking faces along +/-Y Blender (+/-Z glTF).
    """
    bm = bmesh.new()
    c_grip = hex_to_linear_rgba(0x1E293B)
    c_wood = hex_to_linear_rgba(0xB45309)
    c_gold = hex_to_linear_rgba(0xFACC15)
    c_red = hex_to_linear_rgba(0xEF4444)
    c_face = hex_to_linear_rgba(0xFEF08A)

    handle_profile = [
        (0.55, -12.6),
        (2.15, -11.8),
        (2.20, -10.4),
        (1.45,  -9.6),
        (1.75,  -8.0),
        (1.62,  -4.2),
        (1.48,  -3.6),
        (1.68,   2.8),
        (2.45,   3.8),
        (3.20,   5.4),
        (2.80,   6.0),
    ]

    def h_col(z, _k):
        if z < -9.8 or z > 3.2:
            return c_gold
        return c_grip if z < -3.8 else c_wood

    build_lathe(bm, handle_profile, segments=8, axis="Z", color_fn=h_col)

    mallet_profile = [
        (5.40, -8.8),
        (6.45, -8.5),
        (6.85, -7.8),
        (7.20, -7.2),
        (6.75, -6.4),
        (6.95, -2.0),
        (7.28, -1.5),
        (7.28,  1.5),
        (6.95,  2.0),
        (6.75,  6.4),
        (7.20,  7.2),
        (6.85,  7.8),
        (6.45,  8.5),
        (5.40,  8.8),
    ]

    def m_col(h, _k):
        ah = abs(h)
        if ah < 1.75 or (6.7 <= ah <= 8.05):
            return c_gold
        return c_face if ah > 8.05 else c_red

    m_faces = build_lathe(bm, mallet_profile, segments=12, axis="Y_FWD", color_fn=m_col)
    m_verts = list({v for f in m_faces for v in f.verts})
    bmesh.ops.translate(bm, verts=m_verts, vec=Vector((0.0, 0.0, 10.8)))

    for s in (-1.0, 1.0):
        add_cylinder_part(bm, radius1=2.35, radius2=1.45, depth=0.95, segments=6,
                          center=(0.0, s * 9.05, 10.8), rot_euler=(math.pi / 2.0, 0.0, 0.0),
                          color=c_gold)

    obj = create_object_from_bmesh("Hammer", bm, mat)
    return finalize_mesh(obj, subsurf_levels=0, uv_mode="cylindrical_front", auto_smooth_deg=55.0)


def build_bottle(mat):
    """
    Smooth lathe-turned glass health potion bottle with tapered neck, flared lip & wooden cork!
    Centered at belly/grip pivot (0, 0, 0); upright along +Z Blender (+Y glTF).
    """
    bm = bmesh.new()
    c_glass = hex_to_linear_rgba(0x34D399)
    c_rim = hex_to_linear_rgba(0xA7F3D0)
    c_cork = hex_to_linear_rgba(0xB45309)

    # Smooth 18-station lathe profile (no redundant subsurf needed -> crisp & super lightweight!)
    bottle_profile = [
        (2.10, -4.35),
        (3.15, -4.05),
        (3.95, -3.15),
        (4.42, -1.80),
        (4.52, -0.35),
        (4.32,  1.15),
        (3.75,  2.35),
        (2.85,  3.20),
        (2.25,  3.65),
        (1.88,  4.25),
        (1.56,  5.20),
        (1.62,  6.10),
        (2.14,  6.48),
        (2.08,  6.95),
        (1.38,  7.05),
        (1.42,  7.95),
        (1.58,  8.75),
        (1.22,  8.95),
    ]

    def b_col(z, _k):
        if z >= 7.0:
            return c_cork
        if 6.15 <= z < 7.0:
            return c_rim
        return c_glass

    build_lathe(bm, bottle_profile, segments=16, axis="Z", color_fn=b_col)

    obj = create_object_from_bmesh("Bottle", bm, mat)
    return finalize_mesh(obj, subsurf_levels=0, uv_mode="cylindrical_front", auto_smooth_deg=60.0)


def generate_weapons_glb():
    """Build and export public/models/weapons.glb."""
    clear_scene()

    mat_metal = make_pbr_material("WeaponMetalMat", metallic=0.58, roughness=0.26, use_vcolor=True)
    mat_wood = make_pbr_material("WeaponWoodMat", metallic=0.18, roughness=0.38, use_vcolor=True)
    mat_glass = make_pbr_material("PotionGlassMat", metallic=0.12, roughness=0.14, use_vcolor=True)

    weapons = [
        build_scythe(mat_metal),
        build_mjolnir(mat_metal),
        build_shield(mat_metal),
        build_rocket_pod(mat_metal),
        build_katana(mat_metal),
        build_bat(mat_wood),
        build_hammer(mat_wood),
        build_bottle(mat_glass),
    ]

    for obj in weapons:
        obj.location = (0.0, 0.0, 0.0)
        obj.rotation_euler = (0.0, 0.0, 0.0)
        obj.scale = (1.0, 1.0, 1.0)

    os.makedirs(OUT_DIR, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=WEAPONS_GLB,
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
    print(f"[OK] Exported {WEAPONS_GLB} ({len(weapons)} meshes)")


def main():
    generate_fighter_glb()
    generate_weapons_glb()
    print("[DONE] All sculpted GLB assets built successfully.")


if __name__ == "__main__":
    main()
