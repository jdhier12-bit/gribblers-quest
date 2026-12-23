import bpy, bmesh, math, os
from mathutils import Vector, Matrix, Euler

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, color, rough=0.5, metal=0.0, emit=None, emit_str=0.0, alpha=1.0, coat=0.0, sss=0.0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    c = list(color) + ([1.0] if len(color) == 3 else [])
    p.inputs["Base Color"].default_value = c
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Alpha"].default_value = alpha
    if "Coat Weight" in p.inputs: p.inputs["Coat Weight"].default_value = coat
    if sss and "Subsurface Weight" in p.inputs:
        p.inputs["Subsurface Weight"].default_value = sss
    if emit is not None:
        p.inputs["Emission Color"].default_value = list(emit) + [1.0]
        p.inputs["Emission Strength"].default_value = emit_str
    if alpha < 1.0:
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
        m.blend_method = 'BLEND'
        m.use_backface_culling = False
    return m

def assign(o, m):
    o.data.materials.clear(); o.data.materials.append(m); return o

def act(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o

def smooth(o, angle=40):
    for p in o.data.polygons: p.use_smooth = True
    try:
        act(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    except Exception: pass
    return o

def apply(o):
    act(o)
    for md in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)
    return o

def apply_tf(o):
    act(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o

def sph(name, loc, scale=(1,1,1), r=1.0, m=None, seg=32, rings=16, rot=(0,0,0), sub=0):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=rings, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = scale
    apply_tf(o)
    if sub:
        o.modifiers.new("S", "SUBSURF").levels = sub; apply(o)
    smooth(o)
    if m: assign(o, m)
    return o

def cube(name, loc, scale=(1,1,1), m=None, bevel=0.05, seg=4, rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = scale; apply_tf(o)
    if bevel:
        b = o.modifiers.new("B", "BEVEL"); b.width = bevel; b.segments = seg
        apply(o)
    smooth(o, 35)
    if m: assign(o, m)
    return o

def cyl(name, loc, r=0.1, depth=1.0, m=None, rot=(0,0,0), verts=32, bevel=0.0, r2=None, scale=(1,1,1)):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=verts, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=depth, vertices=verts, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = scale; apply_tf(o)
    if bevel:
        b = o.modifiers.new("B", "BEVEL"); b.width = bevel; b.segments = 3; apply(o)
    smooth(o, 35)
    if m: assign(o, m)
    return o

def cone(name, loc, r1=0.1, r2=0.0, depth=0.3, m=None, rot=(0,0,0), verts=24, scale=(1,1,1)):
    return cyl(name, loc, r1, depth, m, rot, verts, 0, r2, scale)

def torus(name, loc, R=0.2, r=0.03, m=None, rot=(0,0,0), scale=(1,1,1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=40, minor_segments=14, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = scale; apply_tf(o); smooth(o)
    if m: assign(o, m)
    return o

def tube(name, pts, radii, m=None, bevel_res=6, res=8, sub=0):
    """Smooth tapered tube through points. pts: list of (x,y,z); radii: list of relative radii."""
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'
    c.resolution_u = res; c.bevel_depth = 1.0; c.bevel_resolution = bevel_res; c.use_fill_caps = True
    sp = c.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for i, (p, rr) in enumerate(zip(pts, radii)):
        bp = sp.bezier_points[i]; bp.co = Vector(p); bp.radius = rr
        bp.handle_left_type = 'AUTO'; bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o)
    act(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.object; o.name = name
    if sub:
        o.modifiers.new("S", "SUBSURF").levels = sub; apply(o)
    smooth(o)
    if m: assign(o, m)
    return o

def blob(name, elems, m=None, res=0.035, sub=1):
    """Metaball union. elems: (loc, radius, sizeXYZ or None, stiffness)."""
    mb = bpy.data.metaballs.new(name); mb.resolution = res; mb.render_resolution = res
    o = bpy.data.objects.new(name, mb); bpy.context.collection.objects.link(o)
    for e in elems:
        el = mb.elements.new()
        el.co = Vector(e[0]); el.radius = e[1]
        if len(e) > 2 and e[2]:
            el.size_x, el.size_y, el.size_z = e[2]
        el.stiffness = e[3] if len(e) > 3 else 2.0
    act(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.object; o.name = name
    if sub:
        o.modifiers.new("S", "SUBSURF").levels = sub; apply(o)
    # light smooth
    sm = o.modifiers.new("SM", "SMOOTH"); sm.factor = 0.5; sm.iterations = 3; apply(o)
    smooth(o, 60)
    if m: assign(o, m)
    return o

def empty(name, loc=(0,0,0), parent=None):
    o = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(o)
    o.location = loc; o.empty_display_size = 0.05
    if parent: parent_keep(o, parent)
    return o

def parent_keep(child, parent):
    bpy.context.view_layer.update()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
    return child

def origin(o, loc):
    bpy.context.scene.cursor.location = Vector(loc); act(o)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.context.scene.cursor.location = Vector((0,0,0))
    return o

def join(objs, name):
    objs = [o for o in objs if o]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    objs[0].name = name
    return objs[0]

def mirror_x(o):
    md = o.modifiers.new("M", "MIRROR"); md.use_axis = (True, False, False); apply(o); return o

def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT')
    roots = objs if isinstance(objs, (list, tuple)) else [objs]
    for r in roots:
        r.select_set(True)
        for c in r.children_recursive: c.select_set(True)
    bpy.context.view_layer.objects.active = roots[0]
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True,
        export_apply=True, export_yup=True, export_animations=False, export_skins=False)
    print("EXPORTED", path, os.path.getsize(path))

def render_preview(path, views, target=(0,0,0.9), dist=4.0, res=(700, 800), bg=(0.55, 0.72, 0.9)):
    """views: list of (name, azimuth_deg, elev). azimuth 0 = looking from -Y (front), 180 = from behind (+Y)."""
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.world = bpy.data.worlds.new("W"); sc.world.use_nodes = True
    bgn = sc.world.node_tree.nodes["Background"]; bgn.inputs[0].default_value = (*bg, 1); bgn.inputs[1].default_value = 0.6
    try: sc.view_settings.view_transform = 'Standard'
    except Exception: pass
    try: sc.eevee.taa_render_samples = 24
    except Exception: pass
    cam_d = bpy.data.cameras.new("C"); cam_d.lens = 60
    cam = bpy.data.objects.new("C", cam_d); sc.collection.objects.link(cam); sc.camera = cam
    for n, loc, en, col, size in (("K", (3, -4, 5), 380, (1, 0.95, 0.88), 4), ("F", (-4, -2, 2.5), 140, (0.8, 0.88, 1), 5), ("R", (0, 5, 4), 320, (1, 0.9, 0.8), 3)):
        ld = bpy.data.lights.new(n, 'AREA'); ld.energy = en; ld.color = col; ld.size = size
        lo = bpy.data.objects.new(n, ld); sc.collection.objects.link(lo); lo.location = loc
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    for vn, az, el in views:
        a = math.radians(az); e = math.radians(el)
        cam.location = (target[0] + dist * math.sin(a) * math.cos(e), target[1] - dist * math.cos(a) * math.cos(e), target[2] + dist * math.sin(e))
        cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = f"{path}_{vn}.png"
        bpy.ops.render.render(write_still=True)
