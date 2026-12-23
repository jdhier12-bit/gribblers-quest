import sys, math
sys.path.insert(0, "/workspace/gribblers-quest/scripts")
from bl import *

OUT = "/workspace/gribblers-quest/assets/models/"
SHOT = "/workspace/gribblers-quest/shots/models/"

def lathe(name, profile, m=None, seg=40, loc=(0,0,0), scale=(1,1,1)):
    bm = bmesh.new()
    verts = [bm.verts.new((r, 0, z)) for r, z in profile]
    for a, b in zip(verts, verts[1:]):
        bm.edges.new((a, b))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    sc = o.modifiers.new("SC", "SCREW"); sc.axis = 'Z'; sc.steps = seg; sc.render_steps = seg; sc.use_merge_vertices = True
    apply(o)
    o.location = loc; o.scale = scale; apply_tf(o)
    smooth(o, 45)
    if m: assign(o, m)
    return o

def boolean_cut(o, cutter):
    md = o.modifiers.new("CUT", "BOOLEAN"); md.operation = 'DIFFERENCE'; md.object = cutter
    try: md.solver = 'EXACT'
    except Exception: pass
    apply(o)
    bpy.data.objects.remove(cutter, do_unlink=True)
    smooth(o, 40)
    return o

def flat_shape(name, pts, thickness, m, bevel=0.01):
    """Filled outline in XZ plane (pts: (x,z)), extruded along Y."""
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    c.extrude = thickness / 2; c.bevel_depth = bevel; c.bevel_resolution = 3; c.resolution_u = 12
    sp = c.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1); sp.use_cyclic_u = True
    for i, (x, z) in enumerate(pts):
        bp = sp.bezier_points[i]; bp.co = (x, z, 0)
        bp.handle_left_type = 'AUTO'; bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o)
    act(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.object; o.name = name
    o.rotation_euler = (math.pi / 2, 0, 0); apply_tf(o)
    smooth(o, 40)
    if m: assign(o, m)
    return o

def eye(prefix, x, y, z, r=0.045, iris=(0.25, 0.55, 0.95), parent=None, glow=False):
    white = mat("eye_white", (0.99, 0.99, 0.98), rough=0.15, coat=0.6)
    ir = mat(f"iris_{prefix}", iris, rough=0.2, emit=iris if glow else None, emit_str=2.0 if glow else 0)
    pu = mat("pupil", (0.02, 0.02, 0.03), rough=0.1)
    w = sph(prefix + "_w", (x, y, z), (1, 0.7, 1.1), r, white)
    i = sph(prefix + "_i", (x, y - r * 0.58, z), (1, 0.35, 1.05), r * 0.6, ir)
    p = sph(prefix + "_p", (x, y - r * 0.72, z), (1, 0.3, 1), r * 0.32, pu)
    h = sph(prefix + "_h", (x + r * 0.2, y - r * 0.8, z + r * 0.28), (1, 0.3, 1), r * 0.15, white)
    parts = [w, i, p, h]
    if parent:
        for q in parts: parent_keep(q, parent)
    return parts

def make_fairy():
    skin = mat("f_skin", (0.99, 0.78, 0.64), rough=0.55, sss=0.15)
    hair = mat("f_hair", (0.98, 0.66, 0.18), rough=0.35, coat=0.3)
    dress = mat("f_dress", (0.86, 0.22, 0.52), rough=0.5)
    dress2 = mat("f_dress2", (0.97, 0.45, 0.68), rough=0.5)
    trim = mat("gold", (0.98, 0.76, 0.25), rough=0.28, metal=0.85)
    boot = mat("f_boot", (0.40, 0.20, 0.55), rough=0.45)
    legg = mat("f_legg", (0.36, 0.22, 0.50), rough=0.6)
    wing = mat("f_wing", (0.45, 0.80, 1.0), rough=0.1, emit=(0.3, 0.7, 1.0), emit_str=0.25, alpha=0.7)
    wingv = mat("f_wingv", (0.85, 0.55, 1.0), rough=0.1, emit=(0.8, 0.45, 1.0), emit_str=0.25, alpha=0.7)
    root = empty("Fairy")
    hips = empty("Hips", (0, 0, 0.80), root)
    torso = empty("Torso", (0, 0, 0.84), hips)
    skirt = lathe("Skirt", [(0.15, 0.86), (0.17, 0.80), (0.22, 0.70), (0.28, 0.58), (0.30, 0.55), (0.26, 0.545)], dress2, scale=(1, 0.85, 1))
    parent_keep(skirt, hips)
    hem = torus("Hem", (0, 0, 0.555), 0.283, 0.018, trim, scale=(1, 0.85, 1)); parent_keep(hem, hips)
    body = lathe("Body", [(0.0, 0.78), (0.13, 0.79), (0.15, 0.86), (0.135, 0.98), (0.15, 1.08), (0.16, 1.14), (0.11, 1.20), (0.06, 1.22), (0.0, 1.225)], dress, scale=(1, 0.78, 1))
    parent_keep(body, torso)
    belt = torus("Belt", (0, 0, 0.86), 0.142, 0.02, trim, scale=(1, 0.8, 1)); parent_keep(belt, torso)
    # gold bodice lacing on back
    for zz in (0.95, 1.01, 1.07):
        lace = tube("Lace", [(-0.03, 0.112, zz + 0.02), (0, 0.118, zz), (0.03, 0.112, zz + 0.02)], [0.006, 0.006, 0.006], trim); parent_keep(lace, torso)
    neck = cyl("Neck", (0, 0, 1.24), 0.05, 0.08, skin); parent_keep(neck, torso)
    head = empty("Head", (0, 0, 1.27), torso)
    hd = sph("HeadMesh", (0, -0.01, 1.45), (0.205, 0.195, 0.215), 1, skin); parent_keep(hd, head)
    for s in (-1, 1):
        eye("feye" + str(s), s * 0.075, -0.172, 1.455, 0.048, (0.30, 0.62, 0.95), head)
        ear = sph("ear" + str(s), (s * 0.20, 0.0, 1.44), (0.03, 0.05, 0.06), 1, skin); parent_keep(ear, head)
        tip = cone("eartip" + str(s), (s * 0.25, 0.0, 1.475), 0.026, 0.0, 0.09, skin, rot=(0, s * 1.3, 0)); parent_keep(tip, head)
        brow = tube("brow" + str(s), [(s * 0.04, -0.19, 1.525), (s * 0.08, -0.185, 1.535), (s * 0.115, -0.17, 1.525)], [0.008, 0.009, 0.006], hair); parent_keep(brow, head)
        cheek = sph("cheek" + str(s), (s * 0.12, -0.15, 1.40), (0.045, 0.02, 0.03), 1, mat("blush", (0.98, 0.52, 0.52), rough=0.6)); parent_keep(cheek, head)
    nose = sph("nose", (0, -0.205, 1.425), (0.025, 0.03, 0.025), 1, skin); parent_keep(nose, head)
    mouth = tube("mouth", [(-0.035, -0.19, 1.378), (0, -0.2, 1.368), (0.035, -0.19, 1.378)], [0.006, 0.007, 0.006], mat("lip", (0.78, 0.28, 0.35), rough=0.4)); parent_keep(mouth, head)
    # hair: shell cut away in front of the face
    cap = sph("HairCap", (0, 0.02, 1.475), (0.222, 0.215, 0.225), 1, hair)
    cut = cube("HairCut", (0, -0.30, 1.40), (0.6, 0.36, 0.27), None, bevel=0)
    boolean_cut(cap, cut)
    parent_keep(cap, head)
    bangs = sph("Bangs", (0.0, -0.13, 1.60), (0.20, 0.09, 0.065), 1, hair, rot=(0.25, 0, 0.12)); parent_keep(bangs, head)
    side_l = sph("SideLockL", (-0.19, -0.06, 1.47), (0.035, 0.06, 0.13), 1, hair); parent_keep(side_l, head)
    side_r = sph("SideLockR", (0.19, -0.06, 1.47), (0.035, 0.06, 0.13), 1, hair); parent_keep(side_r, head)
    pt = tube("Ponytail", [(0, 0.17, 1.58), (0, 0.30, 1.55), (0.02, 0.36, 1.38), (0.0, 0.34, 1.18), (-0.02, 0.30, 1.05)], [0.06, 0.085, 0.075, 0.05, 0.012], hair)
    parent_keep(pt, head)
    tie = torus("HairTie", (0, 0.20, 1.575), 0.055, 0.018, dress, rot=(1.2, 0, 0)); parent_keep(tie, head)
    tiara = torus("Tiara", (0, -0.01, 1.60), 0.205, 0.011, trim, rot=(0.25, 0, 0)); parent_keep(tiara, head)
    gem = sph("TiaraGem", (0, -0.205, 1.655), (0.026, 0.015, 0.036), 1, mat("gem", (0.35, 0.9, 1.0), rough=0.1, emit=(0.3, 0.8, 1), emit_str=1.5)); parent_keep(gem, head)
    for s, nm in ((-1, "L"), (1, "R")):
        arm = empty("Arm" + nm, (s * 0.17, 0, 1.14), torso)
        sleeve = sph("Sleeve" + nm, (s * 0.185, 0, 1.12), (0.075, 0.075, 0.07), 1, dress2); parent_keep(sleeve, arm)
        up = tube("UpperArm" + nm, [(s * 0.18, 0, 1.13), (s * 0.225, 0.0, 1.0), (s * 0.245, -0.01, 0.90)], [0.052, 0.047, 0.042], skin); parent_keep(up, arm)
        fore = empty("Fore" + nm, (s * 0.245, -0.01, 0.90), arm)
        fa = tube("ForeArm" + nm, [(s * 0.245, -0.01, 0.90), (s * 0.255, -0.05, 0.79), (s * 0.25, -0.10, 0.71)], [0.042, 0.038, 0.034], skin); parent_keep(fa, fore)
        hand = sph("Hand" + nm, (s * 0.25, -0.115, 0.68), (0.04, 0.047, 0.052), 1, skin); parent_keep(hand, fore)
    for s, nm in ((-1, "L"), (1, "R")):
        leg = empty("Leg" + nm, (s * 0.085, 0, 0.70), hips)
        th = tube("Thigh" + nm, [(s * 0.085, 0, 0.70), (s * 0.09, 0, 0.55), (s * 0.09, 0, 0.40)], [0.065, 0.058, 0.05], legg); parent_keep(th, leg)
        shin = empty("Shin" + nm, (s * 0.09, 0, 0.40), leg)
        bt = lathe("Boot" + nm, [(0.0, 0.0), (0.055, 0.005), (0.062, 0.05), (0.055, 0.12), (0.058, 0.30), (0.07, 0.40), (0.064, 0.415)], boot, loc=(s * 0.09, 0, 0))
        parent_keep(bt, shin)
        toe = sph("Toe" + nm, (s * 0.09, -0.065, 0.045), (0.06, 0.105, 0.045), 1, boot); parent_keep(toe, shin)
        cuff = torus("Cuff" + nm, (s * 0.09, 0, 0.405), 0.068, 0.02, trim); parent_keep(cuff, shin)
    for s, nm in ((-1, "L"), (1, "R")):
        wg = empty("Wing" + nm, (s * 0.04, 0.12, 1.08), torso)
        up = flat_shape("WingUp" + nm, [(0.0, 0.0), (0.15, 0.17), (0.34, 0.34), (0.46, 0.31), (0.43, 0.15), (0.33, 0.05), (0.18, 0.0)], 0.012, wing)
        up.location = (s * 0.03, 0.15, 1.08)
        if s < 0: up.scale.x = -1
        apply_tf(up); parent_keep(up, wg)
        lo = flat_shape("WingLo" + nm, [(0.0, 0.0), (0.18, -0.02), (0.30, -0.12), (0.27, -0.27), (0.13, -0.29), (0.05, -0.15)], 0.012, wingv)
        lo.location = (s * 0.03, 0.162, 1.08)
        if s < 0: lo.scale.x = -1
        apply_tf(lo); parent_keep(lo, wg)
    fl = bpy.data.objects["ForeL"]
    bow = tube("Bow", [(-0.25, -0.14, 0.34), (-0.25, -0.25, 0.50), (-0.25, -0.27, 0.70), (-0.25, -0.25, 0.90), (-0.25, -0.14, 1.06)], [0.009, 0.016, 0.018, 0.016, 0.009], mat("bowwood", (0.50, 0.28, 0.12), rough=0.4))
    parent_keep(bow, fl)
    string = tube("BowString", [(-0.25, -0.14, 0.34), (-0.25, -0.135, 0.70), (-0.25, -0.14, 1.06)], [0.0025, 0.0025, 0.0025], mat("string", (0.98, 0.98, 0.9)))
    parent_keep(string, fl)
    grip = cyl("BowGrip", (-0.25, -0.27, 0.70), 0.022, 0.09, trim); parent_keep(grip, fl)
    quiv = cyl("Quiver", (0.10, 0.13, 1.02), 0.045, 0.36, mat("leather", (0.42, 0.24, 0.12), rough=0.6), rot=(0.25, -0.35, 0), bevel=0.01)
    parent_keep(quiv, torso)
    for k in range(3):
        ar = cyl("QArrow%d" % k, (0.14 + k * 0.012, 0.17, 1.27), 0.006, 0.16, trim, rot=(0.25, -0.35, 0)); parent_keep(ar, torso)
        fe = cone("QFletch%d" % k, (0.155 + k * 0.012, 0.185, 1.35), 0.018, 0.004, 0.05, dress2, rot=(0.25 + math.pi, -0.35, 0)); parent_keep(fe, torso)
    return root

which = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["fairy"]
reset()
if "fairy" in which:
    f = make_fairy()
    export(f, OUT + "fairy.glb")
    render_preview(SHOT + "fairy", [("back", 180, 15), ("front", 0, 10), ("q", 145, 20)], target=(0, 0, 0.95), dist=3.6)

# ---------------- ELF (hero) ----------------
def make_elf():
    skin = mat("e_skin", (0.98, 0.80, 0.66), rough=0.55, sss=0.15)
    hair = mat("e_hair", (0.45, 0.22, 0.10), rough=0.4)
    tunic = mat("e_tunic", (0.16, 0.52, 0.26), rough=0.55)
    tunic2 = mat("e_tunic2", (0.24, 0.64, 0.32), rough=0.55)
    cape = mat("e_cape", (0.10, 0.36, 0.20), rough=0.6)
    leather = mat("leather", (0.42, 0.24, 0.12), rough=0.6)
    pants = mat("e_pants", (0.36, 0.26, 0.16), rough=0.7)
    boot = mat("e_boot", (0.30, 0.17, 0.09), rough=0.5)
    trim = mat("gold", (0.98, 0.76, 0.25), rough=0.28, metal=0.85)
    steel = mat("steel", (0.55, 0.58, 0.64), rough=0.3, metal=0.8)
    brass = mat("brass", (0.80, 0.58, 0.22), rough=0.3, metal=0.85)
    hat = mat("e_hat", (0.12, 0.42, 0.22), rough=0.55)
    root = empty("Elf")
    hips = empty("Hips", (0, 0, 0.84), root)
    torso = empty("Torso", (0, 0, 0.88), hips)
    body = lathe("Body", [(0.0, 0.66), (0.17, 0.67), (0.19, 0.74), (0.165, 0.86), (0.16, 0.98), (0.175, 1.10), (0.18, 1.17), (0.12, 1.23), (0.065, 1.25), (0.0, 1.255)], tunic, scale=(1, 0.78, 1))
    parent_keep(body, torso)
    hem = torus("Hem", (0, 0, 0.68), 0.175, 0.018, trim, scale=(1, 0.8, 1)); parent_keep(hem, hips)
    belt = torus("Belt", (0, 0, 0.90), 0.166, 0.024, leather, scale=(1, 0.8, 1)); parent_keep(belt, torso)
    buckle = cube("Buckle", (0, -0.135, 0.90), (0.06, 0.02, 0.05), trim, bevel=0.008); parent_keep(buckle, torso)
    collar = torus("Collar", (0, 0, 1.225), 0.08, 0.022, tunic2, scale=(1, 0.85, 1)); parent_keep(collar, torso)
    # cape
    cp = lathe("Cape", [(0.10, 1.22), (0.16, 1.18), (0.20, 1.0), (0.25, 0.75), (0.28, 0.55), (0.27, 0.54), (0.24, 0.75), (0.19, 1.0), (0.15, 1.17), (0.10, 1.21)], cape, scale=(1.05, 0.9, 1))
    # keep only back half
    cut = cube("CapeCut", (0, -0.5, 0.9), (1.2, 1.0, 1.4), None, bevel=0)
    boolean_cut(cp, cut)
    cp.location = (0, 0.02, 0); apply_tf(cp)
    import math as _m
    for v in cp.data.vertices:
        a = _m.atan2(v.co.x, v.co.y)
        k = 1.0 + 0.06 * _m.sin(a * 7.0) * min(1.0, max(0.0, (1.2 - v.co.z) / 0.6))
        v.co.x *= k; v.co.y *= k
    parent_keep(cp, torso)
    clasp = sph("Clasp", (0, -0.075, 1.21), (0.03, 0.02, 0.03), 1, trim); parent_keep(clasp, torso)
    neck = cyl("Neck", (0, 0, 1.27), 0.05, 0.08, skin); parent_keep(neck, torso)
    head = empty("Head", (0, 0, 1.30), torso)
    hd = sph("HeadMesh", (0, -0.01, 1.48), (0.20, 0.195, 0.21), 1, skin); parent_keep(hd, head)
    for s in (-1, 1):
        eye("eeye" + str(s), s * 0.072, -0.172, 1.485, 0.046, (0.30, 0.70, 0.40), head)
        ear = tube("ear" + str(s), [(s * 0.18, 0.0, 1.47), (s * 0.27, 0.03, 1.52), (s * 0.36, 0.07, 1.58)], [0.035, 0.022, 0.003], skin); parent_keep(ear, head)
        brow = tube("brow" + str(s), [(s * 0.035, -0.19, 1.55), (s * 0.075, -0.185, 1.562), (s * 0.11, -0.17, 1.55)], [0.009, 0.01, 0.006], hair); parent_keep(brow, head)
    nose = sph("nose", (0, -0.205, 1.455), (0.026, 0.034, 0.028), 1, skin); parent_keep(nose, head)
    mouth = tube("mouth", [(-0.035, -0.19, 1.405), (0, -0.2, 1.40), (0.035, -0.19, 1.408)], [0.006, 0.007, 0.006], mat("lip", (0.72, 0.30, 0.30), rough=0.4)); parent_keep(mouth, head)
    # pointed cap with feather
    hb = lathe("HatBrim", [(0.0, 1.60), (0.25, 1.60), (0.255, 1.62), (0.0, 1.63)], hat, loc=(0, 0, 0))
    parent_keep(hb, head)
    hc = lathe("HatCone", [(0.205, 1.61), (0.19, 1.68), (0.15, 1.76), (0.09, 1.84), (0.04, 1.88), (0.0, 1.84)], hat)
    # bend tip backward
    for v in hc.data.vertices:
        t = max(0.0, (v.co.z - 1.70) / 0.18)
        v.co.y += 0.12 * t * t
    parent_keep(hc, head)
    band = torus("HatBand", (0, 0, 1.635), 0.20, 0.018, trim); parent_keep(band, head)
    feath = sph("Feather", (0.12, 0.10, 1.74), (0.025, 0.05, 0.14), 1, mat("feather", (0.90, 0.20, 0.18), rough=0.5), rot=(-0.5, 0.4, 0)); parent_keep(feath, head)
    hairback = sph("HairBack", (0, 0.08, 1.45), (0.19, 0.15, 0.14), 1, hair); parent_keep(hairback, head)
    for s, nm in ((-1, "L"), (1, "R")):
        arm = empty("Arm" + nm, (s * 0.19, 0, 1.17), torso)
        sleeve = sph("Sleeve" + nm, (s * 0.20, 0, 1.15), (0.08, 0.08, 0.075), 1, tunic2); parent_keep(sleeve, arm)
        up = tube("UpperArm" + nm, [(s * 0.19, 0, 1.16), (s * 0.235, 0.0, 1.02), (s * 0.255, -0.01, 0.92)], [0.058, 0.052, 0.048], tunic); parent_keep(up, arm)
        fore = empty("Fore" + nm, (s * 0.255, -0.01, 0.92), arm)
        fa = tube("ForeArm" + nm, [(s * 0.255, -0.01, 0.92), (s * 0.265, -0.05, 0.81), (s * 0.26, -0.10, 0.73)], [0.05, 0.046, 0.04], leather); parent_keep(fa, fore)
        hand = sph("Hand" + nm, (s * 0.26, -0.115, 0.70), (0.042, 0.05, 0.055), 1, skin); parent_keep(hand, fore)
    for s, nm in ((-1, "L"), (1, "R")):
        leg = empty("Leg" + nm, (s * 0.09, 0, 0.74), hips)
        th = tube("Thigh" + nm, [(s * 0.09, 0, 0.74), (s * 0.095, 0, 0.58), (s * 0.095, 0, 0.42)], [0.072, 0.064, 0.056], pants); parent_keep(th, leg)
        shin = empty("Shin" + nm, (s * 0.095, 0, 0.42), leg)
        bt = lathe("Boot" + nm, [(0.0, 0.0), (0.06, 0.005), (0.066, 0.05), (0.06, 0.14), (0.062, 0.32), (0.078, 0.42), (0.07, 0.435)], boot, loc=(s * 0.095, 0, 0))
        parent_keep(bt, shin)
        toe = sph("Toe" + nm, (s * 0.095, -0.08, 0.048), (0.062, 0.12, 0.048), 1, boot); parent_keep(toe, shin)
        cuff = torus("Cuff" + nm, (s * 0.095, 0, 0.425), 0.076, 0.02, leather); parent_keep(cuff, shin)
    # fantasy blaster in right hand, pointing forward (-Y)
    fr = bpy.data.objects["ForeR"]
    wood = mat("gunwood", (0.48, 0.27, 0.12), rough=0.45)
    stock = cube("GunStock", (0.26, 0.02, 0.66), (0.05, 0.20, 0.07), wood, bevel=0.015); parent_keep(stock, fr)
    body = cyl("GunBody", (0.26, -0.16, 0.70), 0.04, 0.22, brass, rot=(math.pi / 2, 0, 0), bevel=0.008); parent_keep(body, fr)
    barrel = cyl("GunBarrel", (0.26, -0.36, 0.71), 0.024, 0.22, steel, rot=(math.pi / 2, 0, 0)); parent_keep(barrel, fr)
    muz = cyl("GunMuzzle", (0.26, -0.47, 0.71), 0.036, 0.04, brass, rot=(math.pi / 2, 0, 0), bevel=0.006); parent_keep(muz, fr)
    gem = sph("GunGem", (0.26, -0.14, 0.745), (0.022, 0.03, 0.018), 1, mat("gem", (0.35, 0.9, 1.0), rough=0.1, emit=(0.3, 0.8, 1), emit_str=1.5)); parent_keep(gem, fr)
    grip = cube("GunGrip", (0.26, -0.08, 0.62), (0.035, 0.04, 0.09), wood, bevel=0.01, rot=(0.3, 0, 0)); parent_keep(grip, fr)
    return root

if "elf" in which:
    reset(); e = make_elf(); export(e, OUT + "elf.glb")
    render_preview(SHOT + "elf", [("back", 180, 15), ("front", 0, 10), ("q", 145, 20)], target=(0, 0, 1.0), dist=3.8)
