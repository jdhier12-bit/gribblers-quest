import sys, math
sys.path.insert(0, "/workspace/gribblers-quest/scripts")
from bl import *
src = open("/workspace/gribblers-quest/scripts/chars.py").read()
exec(src[src.index("def lathe"):src.index("def make_fairy")])
src2 = open("/workspace/gribblers-quest/scripts/chars.py").read()
exec(src2[src2.index("def make_elf"):src2.index('if "elf" in which')])
OUT = "/workspace/gribblers-quest/assets/models/"
SHOT = "/workspace/gribblers-quest/shots/models/"
which = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

def make_gun_elf():
    root = make_elf()
    root.name = "GunElf"
    # recolor to enemy palette: crimson tunic & hat, so they're clearly foes
    swap = {"e_tunic": (0.62, 0.14, 0.16), "e_tunic2": (0.75, 0.20, 0.20), "e_cape": (0.40, 0.08, 0.12),
            "e_hat": (0.55, 0.10, 0.14)}
    for mname, col in swap.items():
        m = bpy.data.materials.get(mname)
        # duplicate material so hero elf keeps green
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        for i, m in enumerate(o.data.materials):
            if m and m.name in swap:
                nm = "foe_" + m.name
                mm = bpy.data.materials.get(nm) or m.copy()
                mm.name = nm
                mm.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (*swap[m.name], 1)
                o.data.materials[i] = mm
    # angry brows
    for s in (-1, 1):
        b = bpy.data.objects.get("brow" + str(s))
        if b: b.rotation_euler = (0, s * 0.35, 0)
    # bigger, absurd rifle: scale gun parts
    for n in ("GunStock", "GunBody", "GunBarrel", "GunMuzzle", "GunGem", "GunGrip"):
        o = bpy.data.objects.get(n)
        if o: o.scale = (1.35, 1.25, 1.35)
    drum = cyl("GunDrum", (0.26, -0.22, 0.63), 0.06, 0.05, mat("steel", (0.55, 0.58, 0.64)), rot=(0, math.pi/2, 0))
    parent_keep(drum, bpy.data.objects["ForeR"])
    return root

def make_goblin():
    skin = mat("gb_skin", (0.45, 0.70, 0.30), rough=0.6)
    skin2 = mat("gb_skin2", (0.36, 0.58, 0.24), rough=0.6)
    cloth = mat("gb_cloth", (0.55, 0.36, 0.18), rough=0.7)
    leather = mat("leather", (0.36, 0.20, 0.10), rough=0.6)
    teeth = mat("teeth", (1.0, 0.98, 0.92), rough=0.3)
    wood = mat("gunwood", (0.48, 0.27, 0.12), rough=0.45)
    root = empty("Goblin")
    hips = empty("Hips", (0, 0, 0.42), root)
    torso = empty("Torso", (0, 0, 0.45), hips)
    body = blob("GbBody", [((0, 0, 0.55), 0.24, (1.0, 0.85, 0.9)), ((0, -0.06, 0.44), 0.22, (1.1, 0.95, 0.7))], skin, res=0.025)
    parent_keep(body, torso)
    vest = lathe("GbVest", [(0.0, 0.40), (0.21, 0.41), (0.225, 0.50), (0.21, 0.64), (0.16, 0.70), (0.0, 0.71)], cloth, scale=(1, 0.88, 1))
    parent_keep(vest, torso)
    head = empty("Head", (0, 0, 0.70), torso)
    hd = blob("GbHead", [((0, -0.02, 0.86), 0.25, (1.1, 0.95, 0.9)), ((0, -0.18, 0.78), 0.13, (1.2, 0.9, 0.7))], skin, res=0.02)
    parent_keep(hd, head)
    for s in (-1, 1):
        ew = sph("GbEye" + str(s), (s * 0.09, -0.21, 0.90), (1, 0.6, 1), 0.055, mat("gb_eye", (1.0, 0.75, 0.15), rough=0.2, emit=(1, 0.6, 0.1), emit_str=0.6))
        parent_keep(ew, head)
        ep = sph("GbPup" + str(s), (s * 0.09, -0.245, 0.90), (0.5, 0.3, 1.3), 0.04, mat("pupil", (0.03, 0.02, 0.02))); parent_keep(ep, head)
        ear = tube("GbEar" + str(s), [(s * 0.20, 0.0, 0.88), (s * 0.34, 0.04, 0.94), (s * 0.46, 0.08, 1.02)], [0.05, 0.035, 0.004], skin); parent_keep(ear, head)
        br = sph("GbBrow" + str(s), (s * 0.09, -0.22, 0.965), (0.07, 0.04, 0.025), 1, skin2, rot=(0, s * -0.4, 0)); parent_keep(br, head)
    nz = sph("GbNose", (0, -0.27, 0.84), (0.05, 0.07, 0.045), 1, skin2); parent_keep(nz, head)
    mo = tube("GbMouth", [(-0.09, -0.22, 0.76), (0, -0.25, 0.745), (0.09, -0.22, 0.76)], [0.008, 0.01, 0.008], mat("mouthdark", (0.30, 0.06, 0.10))); parent_keep(mo, head)
    t = cone("GbTooth", (0.04, -0.245, 0.755), 0.018, 0, 0.045, teeth); parent_keep(t, head)
    for s, nm in ((-1, "L"), (1, "R")):
        arm = empty("Arm" + nm, (s * 0.22, 0, 0.66), torso)
        up = tube("UpperArm" + nm, [(s * 0.22, 0, 0.66), (s * 0.30, -0.02, 0.54), (s * 0.31, -0.08, 0.46)], [0.065, 0.058, 0.055], skin); parent_keep(up, arm)
        fore = empty("Fore" + nm, (s * 0.31, -0.08, 0.46), arm)
        fa = tube("ForeArm" + nm, [(s * 0.31, -0.08, 0.46), (s * 0.30, -0.16, 0.40)], [0.055, 0.05], skin); parent_keep(fa, fore)
        hand = sph("Hand" + nm, (s * 0.30, -0.19, 0.38), (0.065, 0.065, 0.06), 1, skin2); parent_keep(hand, fore)
    fl = bpy.data.objects["ForeL"]; fr = bpy.data.objects["ForeR"]
    club = tube("GbClub", [(-0.30, -0.16, 0.40), (-0.30, -0.30, 0.52), (-0.30, -0.46, 0.66)], [0.035, 0.06, 0.11], wood)
    parent_keep(club, fl)
    for k, (yy, zz) in enumerate(((-0.40, 0.62), (-0.44, 0.70), (-0.36, 0.70))):
        sp = cone("GbClubSpike%d" % k, (-0.30 + (k - 1) * 0.06, yy, zz), 0.02, 0, 0.06, mat("steel", (0.55, 0.58, 0.64)), rot=(-0.8, (k - 1) * 0.8, 0)); parent_keep(sp, fl)
    for s, nm in ((-1, "L"), (1, "R")):
        leg = empty("Leg" + nm, (s * 0.11, 0, 0.40), hips)
        th = tube("Thigh" + nm, [(s * 0.11, 0, 0.40), (s * 0.12, -0.02, 0.24), (s * 0.12, 0, 0.12)], [0.085, 0.07, 0.06], skin); parent_keep(th, leg)
        shin = empty("Shin" + nm, (s * 0.12, 0, 0.14), leg)
        ft = sph("Foot" + nm, (s * 0.12, -0.07, 0.045), (0.075, 0.14, 0.045), 1, skin2); parent_keep(ft, shin)
        wr = lathe("GbWrap" + nm, [(0.062, 0.08), (0.07, 0.14), (0.066, 0.20)], leather, loc=(s * 0.12, 0, 0)); parent_keep(wr, shin)
    lc = lathe("GbLoin", [(0.20, 0.44), (0.23, 0.34), (0.22, 0.33)], cloth, scale=(1, 0.9, 1)); parent_keep(lc, hips)
    return root

def make_imp():
    body_m = mat("imp_body", (0.85, 0.22, 0.10), rough=0.5)
    body2 = mat("imp_body2", (0.98, 0.45, 0.12), rough=0.5)
    flame = mat("imp_flame", (1.0, 0.75, 0.15), rough=0.3, emit=(1.0, 0.55, 0.05), emit_str=3.0)
    horn = mat("g_horn", (0.96, 0.90, 0.74), rough=0.4)
    dark = mat("mouthdark", (0.30, 0.06, 0.10))
    root = empty("Imp")
    hips = empty("Hips", (0, 0, 0.55), root)
    torso = empty("Torso", (0, 0, 0.55), hips)
    body = blob("ImpBody", [((0, 0, 0.62), 0.26, (1, 0.9, 1.1)), ((0, 0, 0.86), 0.24, (1.05, 0.95, 1.0))], body_m, res=0.02)
    parent_keep(body, torso)
    head = empty("Head", (0, 0, 0.92), torso)
    hd = sph("ImpHead", (0, -0.02, 1.06), (0.24, 0.22, 0.22), 1, body_m); parent_keep(hd, head)
    for s in (-1, 1):
        ew = sph("ImpEye" + str(s), (s * 0.085, -0.20, 1.09), (1, 0.5, 1), 0.05, flame); parent_keep(ew, head)
        hn = tube("ImpHorn" + str(s), [(s * 0.12, 0.02, 1.22), (s * 0.18, 0.04, 1.34), (s * 0.16, 0.0, 1.44)], [0.04, 0.025, 0.003], horn); parent_keep(hn, head)
        ear = tube("ImpEar" + str(s), [(s * 0.2, 0, 1.06), (s * 0.32, 0.02, 1.10), (s * 0.40, 0.04, 1.16)], [0.04, 0.025, 0.003], body2); parent_keep(ear, head)
    mo = tube("ImpGrin", [(-0.10, -0.19, 0.99), (0, -0.215, 0.965), (0.10, -0.19, 0.99)], [0.012, 0.014, 0.012], dark); parent_keep(mo, head)
    # flame hair
    for k, (xx, yy) in enumerate(((0, 0.02), (-0.06, 0.05), (0.06, 0.05))):
        fl = tube("ImpFlame%d" % k, [(xx, yy, 1.24), (xx * 1.3, yy + 0.04, 1.38), (xx * 1.1, yy + 0.10, 1.50 - k * 0.03)], [0.06, 0.04, 0.003], flame)
        parent_keep(fl, head)
    for s, nm in ((-1, "L"), (1, "R")):
        arm = empty("Arm" + nm, (s * 0.24, 0, 0.84), torso)
        up = tube("UpperArm" + nm, [(s * 0.24, 0, 0.84), (s * 0.34, -0.04, 0.72), (s * 0.36, -0.12, 0.66)], [0.06, 0.05, 0.05], body_m); parent_keep(up, arm)
        fore = empty("Fore" + nm, (s * 0.36, -0.12, 0.66), arm)
        hand = sph("Hand" + nm, (s * 0.37, -0.18, 0.62), (0.065, 0.065, 0.06), 1, body2); parent_keep(hand, fore)
        fb = sph("HandFlame" + nm, (s * 0.38, -0.24, 0.68), (0.07, 0.07, 0.11), 1, flame); parent_keep(fb, fore)
    for s, nm in ((-1, "L"), (1, "R")):
        leg = empty("Leg" + nm, (s * 0.10, 0, 0.46), hips)
        th = tube("Thigh" + nm, [(s * 0.10, 0, 0.46), (s * 0.11, 0, 0.22)], [0.065, 0.05], body_m); parent_keep(th, leg)
        shin = empty("Shin" + nm, (s * 0.11, 0, 0.22), leg)
        ft = sph("Foot" + nm, (s * 0.11, -0.05, 0.05), (0.06, 0.11, 0.045), 1, body2); parent_keep(ft, shin)
    tl = tube("ImpTail", [(0, 0.2, 0.52), (0, 0.40, 0.46), (0.05, 0.55, 0.55), (0.06, 0.58, 0.68)], [0.035, 0.025, 0.018, 0.01], body_m); parent_keep(tl, hips)
    tip = cone("ImpTailTip", (0.065, 0.58, 0.72), 0.04, 0, 0.09, body2, rot=(-0.3, 0, 0)); parent_keep(tip, hips)
    # bat wings
    for s, nm in ((-1, "L"), (1, "R")):
        wg = empty("Wing" + nm, (s * 0.08, 0.16, 0.84), torso)
        w = flat_shape("ImpWing" + nm, [(0, 0), (0.18, 0.16), (0.40, 0.20), (0.34, 0.06), (0.42, -0.04), (0.28, -0.06), (0.26, -0.16), (0.14, -0.08)], 0.012, mat("imp_wing", (0.55, 0.10, 0.12), rough=0.6))
        w.location = (s * 0.02, 0.17, 0.84)
        if s < 0: w.scale.x = -1
        apply_tf(w); parent_keep(w, wg)
    return root

def make_beetle():
    shell_m = mat("bt_shell", (0.18, 0.22, 0.55), rough=0.25, metal=0.4, coat=0.6)
    shell2 = mat("bt_shell2", (0.30, 0.55, 0.95), rough=0.25, metal=0.3, coat=0.6)
    leg_m = mat("bt_leg", (0.10, 0.10, 0.20), rough=0.5)
    bolt = mat("bt_bolt", (0.55, 0.85, 1.0), rough=0.2, emit=(0.4, 0.8, 1.0), emit_str=3.0)
    root = empty("Beetle")
    hips = empty("Hips", (0, 0, 0.30), root)
    body = sph("BtShell", (0, 0.05, 0.36), (0.34, 0.46, 0.26), 1, shell_m); parent_keep(body, hips)
    seam = tube("BtSeam", [(0, -0.30, 0.50), (0, 0.05, 0.615), (0, 0.40, 0.50)], [0.012, 0.012, 0.012], leg_m); parent_keep(seam, hips)
    hd = sph("BtHead", (0, -0.42, 0.30), (0.20, 0.16, 0.15), 1, shell2); parent_keep(hd, hips)
    for s in (-1, 1):
        ew = sph("BtEye" + str(s), (s * 0.11, -0.53, 0.35), (1, 0.7, 1), 0.05, bolt); parent_keep(ew, hips)
        hn = tube("BtHorn" + str(s), [(s * 0.08, -0.52, 0.40), (s * 0.12, -0.66, 0.50), (s * 0.08, -0.74, 0.60)], [0.03, 0.02, 0.003], bolt); parent_keep(hn, hips)
        for k, yy in enumerate((-0.18, 0.05, 0.28)):
            lg = tube("BtLeg%s%d" % ("L" if s < 0 else "R", k), [(s * 0.26, yy, 0.30), (s * 0.44, yy + 0.02, 0.26), (s * 0.50, yy + 0.04, 0.04)], [0.035, 0.03, 0.018], leg_m)
            parent_keep(lg, hips)
    for k, (xx, yy) in enumerate(((-0.15, 0.1), (0.16, -0.05), (0.05, 0.28))):
        sp = sph("BtSpot%d" % k, (xx, yy, 0.60 - abs(xx) * 0.3), (0.06, 0.06, 0.02), 1, bolt); parent_keep(sp, hips)
    return root

if "foes" in which:
    reset(); g = make_gun_elf(); export(g, OUT + "gun_elf.glb")
    render_preview(SHOT + "gunelf", [("back", 180, 15), ("front", 0, 8), ("q", 215, 15)], target=(0, 0, 1.0), dist=3.8)
    reset(); g = make_goblin(); export(g, OUT + "goblin.glb")
    render_preview(SHOT + "goblin", [("back", 180, 15), ("front", 0, 8)], target=(0, 0, 0.55), dist=2.6)
    reset(); g = make_imp(); export(g, OUT + "imp.glb")
    render_preview(SHOT + "imp", [("back", 180, 15), ("front", 0, 8)], target=(0, 0, 0.75), dist=3.0)
    reset(); g = make_beetle(); export(g, OUT + "beetle.glb")
    render_preview(SHOT + "beetle", [("back", 180, 25), ("front", 0, 20)], target=(0, 0, 0.35), dist=2.2)
