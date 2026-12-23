import sys, math
sys.path.insert(0, "/workspace/gribblers-quest/scripts")
from bl import *
src = open("/workspace/gribblers-quest/scripts/chars.py").read()
exec(src[src.index("def lathe"):src.index("def make_fairy")])
OUT = "/workspace/gribblers-quest/assets/models/"
SHOT = "/workspace/gribblers-quest/shots/models/"
which = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

def make_dragon():
    sc = mat("dr_scale", (0.78, 0.16, 0.14), rough=0.45)
    sc2 = mat("dr_belly", (0.98, 0.72, 0.32), rough=0.5)
    wing = mat("dr_wing", (0.55, 0.10, 0.16), rough=0.6)
    horn = mat("g_horn", (0.96, 0.90, 0.74), rough=0.4)
    dark = mat("mouthdark", (0.30, 0.06, 0.10))
    teeth = mat("teeth", (1.0, 0.98, 0.92), rough=0.3)
    eye = mat("dr_eye", (1.0, 0.85, 0.2), rough=0.2, emit=(1.0, 0.7, 0.1), emit_str=1.2)
    root = empty("Dragon")
    body = empty("Body", (0, 0, 0), root)
    torso = blob("DrTorso", [((0, 0.2, 1.7), 1.25, (1.0, 1.25, 0.95)), ((0, -0.7, 1.9), 0.95, (1.0, 1.0, 1.0)), ((0, 1.0, 1.5), 0.9)], sc, res=0.06)
    parent_keep(torso, body)
    bel = sph("DrBelly", (0, -0.55, 1.35), (0.75, 0.85, 0.55), 1, sc2); parent_keep(bel, body)
    neck = empty("Neck", (0, -1.2, 2.3), body)
    nk = tube("DrNeck", [(0, -1.1, 2.2), (0, -1.7, 2.9), (0, -2.0, 3.5)], [0.62, 0.52, 0.46], sc); parent_keep(nk, neck)
    head = empty("Head", (0, -2.0, 3.5), neck)
    hd = blob("DrHead", [((0, -2.25, 3.6), 0.62, (1.0, 1.1, 0.85)), ((0, -2.95, 3.42), 0.42, (0.95, 1.3, 0.7))], sc, res=0.04)
    parent_keep(hd, head)
    jaw = sph("DrJaw", (0, -2.75, 3.22), (0.40, 0.62, 0.16), 1, sc2); parent_keep(jaw, head)
    for s in (-1, 1):
        ew = sph("DrEye" + str(s), (s * 0.36, -2.55, 3.82), (1, 0.7, 0.9), 0.15, eye); parent_keep(ew, head)
        ep = sph("DrPup" + str(s), (s * 0.37, -2.66, 3.82), (0.45, 0.3, 1.1), 0.11, mat("pupil", (0.03, 0.02, 0.02))); parent_keep(ep, head)
        br = sph("DrBrow" + str(s), (s * 0.36, -2.55, 4.0), (0.22, 0.16, 0.08), 1, sc, rot=(0, s * -0.3, 0)); parent_keep(br, head)
        hn = tube("DrHorn" + str(s), [(s * 0.30, -1.95, 4.05), (s * 0.48, -1.55, 4.45), (s * 0.55, -1.15, 4.65)], [0.13, 0.08, 0.005], horn); parent_keep(hn, head)
        ns = sph("DrNostril" + str(s), (s * 0.15, -3.32, 3.55), (0.05, 0.03, 0.035), 1, dark); parent_keep(ns, head)
        for k in range(3):
            t = cone("DrTooth%s%d" % (s, k), (s * 0.28, -3.15 + k * 0.22, 3.30), 0.05, 0, 0.16, teeth, rot=(math.pi, 0, 0)); parent_keep(t, head)
    # spine spikes
    for k in range(7):
        yy = -1.6 + k * 0.5
        zz = 3.25 - abs(yy - 0.2) * 0.25 if yy < 0.2 else 2.9 - (yy - 0.2) * 0.3
        sp = cone("DrSpike%d" % k, (0, yy, zz + 0.25), 0.14, 0, 0.45, horn, rot=(-0.5, 0, 0)); parent_keep(sp, body)
    # legs
    for s, nm in ((-1, "L"), (1, "R")):
        for f, yy in (("F", -0.6), ("B", 0.9)):
            lg = empty("Leg" + f + nm, (s * 0.85, yy, 1.3), body)
            l = tube("LegMesh" + f + nm, [(s * 0.85, yy, 1.4), (s * 1.15, yy + 0.05, 0.8), (s * 1.1, yy - 0.05, 0.25)], [0.42 if f == "B" else 0.32, 0.34 if f == "B" else 0.26, 0.30 if f == "B" else 0.24], sc)
            parent_keep(l, lg)
            ft = sph("Foot" + f + nm, (s * 1.1, yy - 0.25, 0.16), (0.36, 0.52, 0.17), 1, sc); parent_keep(ft, lg)
            for k in range(3):
                c = cone("Claw%s%s%d" % (f, nm, k), (s * 1.1 + (k - 1) * 0.18, yy - 0.72, 0.10), 0.06, 0, 0.2, horn, rot=(-1.5, 0, 0)); parent_keep(c, lg)
    # wings
    for s, nm in ((-1, "L"), (1, "R")):
        wg = empty("Wing" + nm, (s * 0.6, 0.1, 2.5), body)
        armb = tube("WingArm" + nm, [(s * 0.6, 0.1, 2.5), (s * 1.8, 0.3, 3.6), (s * 3.2, 0.4, 4.2)], [0.16, 0.12, 0.06], sc); parent_keep(armb, wg)
        memb = flat_shape("WingMem" + nm, [(0.5, 2.5), (1.8, 3.55), (3.3, 4.25), (3.0, 3.3), (3.2, 2.6), (2.4, 2.75), (2.2, 2.1), (1.5, 2.3), (1.1, 1.9)], 0.05, wing)
        if s < 0: memb.scale.x = -1
        memb.location.y = 0.35
        apply_tf(memb); parent_keep(memb, wg)
        tip = cone("WingClaw" + nm, (s * 3.3, 0.4, 4.3), 0.07, 0, 0.25, horn, rot=(0, s * 0.8, 0)); parent_keep(tip, wg)
    tail = empty("Tail", (0, 1.4, 1.4), body)
    tl = tube("DrTail", [(0, 1.3, 1.4), (0, 2.6, 1.0), (0.3, 3.8, 0.9), (0.8, 4.6, 1.3), (1.0, 4.7, 1.8)], [0.55, 0.38, 0.24, 0.14, 0.08], sc); parent_keep(tl, tail)
    tsp = cone("DrTailSpike", (1.05, 4.75, 2.05), 0.16, 0, 0.5, horn, rot=(0.2, 0.3, 0)); parent_keep(tsp, tail)
    return root

def crenel(prefix, cx, cy, z, r, n, m, w=0.5, h=0.55):
    out = []
    for k in range(n):
        a = 2 * math.pi * k / n
        c = cube(f"{prefix}{k}", (cx + math.cos(a) * r, cy + math.sin(a) * r, z + h / 2), (w, w, h), m, bevel=0.04, rot=(0, 0, a))
        out.append(c)
    return out

def make_castle():
    stone = mat("stone", (0.80, 0.78, 0.74), rough=0.8)
    stone2 = mat("stone2", (0.66, 0.64, 0.62), rough=0.85)
    roof = mat("roof", (0.20, 0.38, 0.72), rough=0.5)
    wood = mat("doorwood", (0.40, 0.24, 0.12), rough=0.6)
    iron = mat("iron", (0.25, 0.25, 0.28), rough=0.4, metal=0.7)
    gold = mat("gold", (0.98, 0.76, 0.25), rough=0.28, metal=0.85)
    flag = mat("flag", (0.85, 0.18, 0.25), rough=0.6)
    parts = []
    # wall
    wall = cube("Wall", (0, 0, 2.6), (12.0, 1.6, 5.2), stone, bevel=0.08); parts.append(wall)
    for k in range(13):
        parts.append(cube(f"WCren{k}", (-5.4 + k * 0.9, 0, 5.45), (0.5, 1.6, 0.5), stone, bevel=0.04))
    # gate towers
    for s in (-1, 1):
        x = s * 3.0
        t = cyl(f"Tower{s}", (x, 0, 4.0), 1.7, 8.0, stone2, verts=40); parts.append(t)
        band = cyl(f"TBand{s}", (x, 0, 7.6), 1.95, 0.5, stone, verts=40); parts.append(band)
        parts += crenel(f"TCren{s}_", x, 0, 7.85, 1.75, 10, stone, 0.55, 0.6)
        rf = cone(f"Roof{s}", (x, 0, 10.0), 2.05, 0.05, 3.2, roof, verts=40); parts.append(rf)
        pole = cyl(f"Pole{s}", (x, 0, 12.2), 0.05, 1.4, iron); parts.append(pole)
        fl = cube(f"Flag{s}", (x + 0.55, 0, 12.55), (1.0, 0.04, 0.55), flag, bevel=0.01); parts.append(fl)
        for zz in (3.2, 5.4):
            w = cube(f"Win{s}_{zz}", (x, -1.66, zz), (0.45, 0.1, 0.9), mat("windark", (0.12, 0.14, 0.22)), bevel=0.1); parts.append(w)
    # gate arch
    gate = cube("Gate", (0, -0.75, 1.9), (3.2, 0.25, 3.8), wood, bevel=0.05); parts.append(gate)
    arch = cyl("Arch", (0, -0.75, 3.8), 1.6, 0.25, wood, verts=40, rot=(math.pi / 2, 0, 0)); parts.append(arch)
    for zz in (1.2, 2.8):
        parts.append(cube(f"GBand{zz}", (0, -0.9, zz), (3.2, 0.06, 0.16), iron, bevel=0.02))
    kh = torus("KeyHole", (0, -0.92, 2.0), 0.16, 0.04, gold, rot=(math.pi / 2, 0, 0)); parts.append(kh)
    root = join(parts, "Castle")
    return root

def make_tower():
    stone = mat("stone2", (0.66, 0.64, 0.62), rough=0.85)
    stone1 = mat("stone", (0.80, 0.78, 0.74), rough=0.8)
    roof = mat("roof", (0.20, 0.38, 0.72), rough=0.5)
    parts = [cyl("Tw", (0, 0, 3.2), 1.5, 6.4, stone, verts=36)]
    parts.append(cyl("TwBand", (0, 0, 6.1), 1.75, 0.45, stone1, verts=36))
    parts += crenel("TwCren", 0, 0, 6.3, 1.55, 9, stone1, 0.5, 0.55)
    parts.append(cone("TwRoof", (0, 0, 8.2), 1.85, 0.05, 2.8, roof, verts=36))
    parts.append(cube("TwWin", (0, -1.46, 3.6), (0.4, 0.1, 0.8), mat("windark", (0.12, 0.14, 0.22)), bevel=0.1))
    return join(parts, "Tower")

def make_tree(kind="oak"):
    bark = mat("bark", (0.42, 0.26, 0.14), rough=0.8)
    leaf = mat("leaf" if kind == "oak" else "pine", (0.30, 0.66, 0.26) if kind == "oak" else (0.16, 0.48, 0.30), rough=0.7)
    leaf2 = mat("leaf2" if kind == "oak" else "pine2", (0.42, 0.76, 0.30) if kind == "oak" else (0.22, 0.58, 0.34), rough=0.7)
    parts = [cyl("Trunk", (0, 0, 1.2), 0.28, 2.4, bark, verts=16, r2=0.2)]
    if kind == "oak":
        parts.append(blob("Crown", [((0, 0, 3.2), 1.3), ((0.8, 0.3, 2.8), 0.9), ((-0.7, -0.3, 2.9), 0.95), ((0.1, -0.6, 3.7), 0.9)], leaf, res=0.08))
        parts.append(sph("CrownTop", (0.2, 0.1, 3.9), (0.8, 0.8, 0.6), 1, leaf2))
    else:
        for k, (z, r) in enumerate(((2.2, 1.5), (3.3, 1.2), (4.3, 0.85))):
            parts.append(cone(f"Pine{k}", (0, 0, z + 0.6), r, 0.05, 1.8, leaf if k % 2 == 0 else leaf2, verts=24))
    return join(parts, "Tree" if kind == "oak" else "Pine")

def make_key():
    gold = mat("keygold", (1.0, 0.80, 0.22), rough=0.2, metal=0.9, emit=(1.0, 0.7, 0.1), emit_str=0.25)
    parts = [torus("KeyRing", (0, 0, 0.62), 0.17, 0.05, gold, rot=(math.pi / 2, 0, 0))]
    parts.append(cyl("KeyShaft", (0, 0, 0.22), 0.045, 0.62, gold))
    parts.append(cube("KeyBit1", (0.10, 0, 0.02), (0.16, 0.07, 0.08), gold, bevel=0.015))
    parts.append(cube("KeyBit2", (0.08, 0, 0.16), (0.12, 0.07, 0.07), gold, bevel=0.015))
    parts.append(sph("KeyGem", (0, 0, 0.62), (0.07, 0.04, 0.07), 1, mat("keygem", (0.9, 0.2, 0.3), rough=0.1, emit=(0.8, 0.1, 0.2), emit_str=0.6)))
    return join(parts, "Key")

def make_potion():
    glass = mat("pglass", (0.85, 0.95, 1.0), rough=0.05, alpha=0.35, coat=1.0)
    liq = mat("pliq", (0.95, 0.18, 0.38), rough=0.2, emit=(0.9, 0.1, 0.3), emit_str=0.6)
    cork = mat("cork", (0.62, 0.42, 0.22), rough=0.8)
    parts = [lathe("PBottle", [(0.0, 0.0), (0.16, 0.0), (0.21, 0.06), (0.22, 0.18), (0.18, 0.30), (0.08, 0.36), (0.07, 0.46), (0.085, 0.48)], glass)]
    parts.append(lathe("PLiquid", [(0.0, 0.02), (0.15, 0.02), (0.19, 0.07), (0.195, 0.18), (0.15, 0.27), (0.0, 0.27)], liq))
    parts.append(cyl("PCork", (0, 0, 0.52), 0.065, 0.10, cork, bevel=0.01))
    parts.append(sph("PHeart", (0, -0.2, 0.16), (0.06, 0.02, 0.055), 1, mat("pheart", (1, 0.9, 0.95))))
    return join(parts, "Potion")

def make_arrow_pickup():
    shaft = mat("ashaft", (0.85, 0.70, 0.40), rough=0.5)
    glow = mat("aglow", (0.45, 0.95, 1.0), rough=0.1, emit=(0.3, 0.9, 1.0), emit_str=2.0)
    flet = mat("aflet", (0.95, 0.35, 0.55), rough=0.5)
    parts = []
    for k, xx in enumerate((-0.08, 0.0, 0.08)):
        parts.append(cyl(f"AShaft{k}", (xx, 0, 0.36), 0.018, 0.62, shaft))
        parts.append(cone(f"AHead{k}", (xx, 0, 0.72), 0.045, 0, 0.12, glow))
        parts.append(cube(f"AFlet{k}", (xx, 0, 0.10), (0.07, 0.012, 0.12), flet, bevel=0.004))
    parts.append(torus("ABand", (0, 0, 0.34), 0.13, 0.025, mat("leather", (0.42, 0.24, 0.12)), scale=(1, 0.5, 1)))
    return join(parts, "ArrowPickup")

def make_tooth():
    tooth = mat("toothm", (1.0, 0.97, 0.88), rough=0.25, coat=0.5)
    gold = mat("gold", (0.98, 0.76, 0.25), rough=0.28, metal=0.85)
    parts = [tube("Tooth", [(0, 0, 0.95), (0.02, 0, 0.65), (0.0, 0, 0.35), (-0.08, 0, 0.08)], [0.20, 0.17, 0.11, 0.01], tooth)]
    parts.append(torus("ToothBand", (0.005, 0, 0.80), 0.19, 0.04, gold))
    parts.append(sph("ToothGem", (0, -0.19, 0.80), (0.05, 0.03, 0.05), 1, mat("tgem", (0.9, 0.15, 0.2), rough=0.1, emit=(0.8, 0.1, 0.1), emit_str=0.8)))
    return join(parts, "DragonTooth")

def make_shrine():
    stone = mat("stone", (0.80, 0.78, 0.74), rough=0.8)
    stone2 = mat("stone2", (0.66, 0.64, 0.62), rough=0.85)
    gold = mat("gold", (0.98, 0.76, 0.25), rough=0.28, metal=0.85)
    cloth = mat("shroud", (0.48, 0.18, 0.72), rough=0.5, emit=(0.45, 0.15, 0.8), emit_str=0.5)
    parts = [cyl("ShBase", (0, 0, 0.15), 1.3, 0.3, stone2, verts=32, bevel=0.05), cyl("ShStep", (0, 0, 0.4), 1.0, 0.2, stone, verts=32, bevel=0.04)]
    parts.append(lathe("ShPed", [(0.55, 0.5), (0.42, 0.6), (0.36, 1.2), (0.55, 1.35), (0.55, 1.45)], stone))
    # shroud draped over pedestal: cloak shape
    sh = lathe("Shroud", [(0.0, 2.55), (0.22, 2.5), (0.34, 2.3), (0.42, 2.0), (0.50, 1.62), (0.56, 1.45), (0.50, 1.44), (0.44, 1.62), (0.36, 2.0), (0.26, 2.28), (0.0, 2.36)], cloth)
    parts.append(sh)
    hood = sph("ShHood", (0, 0.02, 2.42), (0.26, 0.24, 0.22), 1, cloth); parts.append(hood)
    parts.append(torus("ShTrim", (0, 0, 1.47), 0.535, 0.03, gold))
    for s in (-1, 1):
        parts.append(cyl(f"ShCol{s}", (s * 1.0, 0.5, 1.5), 0.14, 2.2, stone, verts=20))
        parts.append(sph(f"ShOrb{s}", (s * 1.0, 0.5, 2.75), (0.2, 0.2, 0.2), 1, mat("shorb", (0.8, 0.5, 1.0), rough=0.1, emit=(0.7, 0.3, 1.0), emit_str=2.0)))
    return join(parts, "Shrine")

def make_chest():
    wood = mat("doorwood", (0.45, 0.26, 0.12), rough=0.6)
    gold = mat("gold", (0.98, 0.76, 0.25), rough=0.28, metal=0.85)
    parts = [cube("ChBase", (0, 0, 0.3), (1.0, 0.7, 0.6), wood, bevel=0.05)]
    lid = cyl("ChLid", (0, 0, 0.6), 0.35, 1.0, wood, verts=24, rot=(0, math.pi / 2, 0)); parts.append(lid)
    for x in (-0.32, 0.32):
        parts.append(cube(f"ChBand{x}", (x, 0, 0.45), (0.1, 0.74, 0.95), gold, bevel=0.01))
    parts.append(cube("ChLock", (0, -0.37, 0.55), (0.16, 0.05, 0.18), gold, bevel=0.02))
    return join(parts, "Chest")

if "props" in which:
    reset(); d = make_dragon(); export(d, OUT + "dragon.glb")
    render_preview(SHOT + "dragon", [("front", 25, 12), ("side", 90, 10), ("back", 180, 20)], target=(0, 0, 2.2), dist=11)
    reset(); c = make_castle(); export(c, OUT + "castle.glb")
    render_preview(SHOT + "castle", [("front", 15, 12)], target=(0, 0, 5), dist=24)
    reset(); t = make_tower(); export(t, OUT + "tower.glb")
    for nm, fn in (("tree", lambda: make_tree("oak")), ("pine", lambda: make_tree("pine")), ("key", make_key), ("potion", make_potion),
                   ("arrow_pickup", make_arrow_pickup), ("dragon_tooth", make_tooth), ("shrine", make_shrine), ("chest", make_chest)):
        reset(); o = fn(); export(o, OUT + nm + ".glb")
        render_preview(SHOT + nm, [("v", 25, 15)], target=(0, 0, 1.8 if nm in ("tree", "pine", "shrine") else 0.45), dist=9 if nm in ("tree", "pine", "shrine") else 2.2)
