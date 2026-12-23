import sys, math, random
sys.path.insert(0, "/workspace/gribblers-quest/scripts")
from bl import *
exec(open("/workspace/gribblers-quest/scripts/chars.py").read().split('which = sys.argv')[0].split('OUT = ')[0])
# reuse helpers lathe, boolean_cut, flat_shape, eye from chars.py definitions
src = open("/workspace/gribblers-quest/scripts/chars.py").read()
helpers = src[src.index("# reuse") if "# reuse" in src else src.index("def lathe"):src.index("def make_fairy")]
exec(helpers)
OUT = "/workspace/gribblers-quest/assets/models/"
SHOT = "/workspace/gribblers-quest/shots/models/"
which = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

def make_gribbler():
    fur = mat("g_fur", (0.48, 0.22, 0.62), rough=0.75)
    fur2 = mat("g_fur2", (0.62, 0.34, 0.76), rough=0.75)
    belly = mat("g_belly", (0.86, 0.66, 0.92), rough=0.7)
    gold = mat("g_gold", (0.98, 0.74, 0.20), rough=0.25, metal=0.9)
    gold2 = mat("g_gold2", (0.85, 0.58, 0.14), rough=0.3, metal=0.9)
    horn = mat("g_horn", (0.96, 0.90, 0.74), rough=0.4)
    teeth = mat("teeth", (1.0, 0.98, 0.92), rough=0.3)
    mouth_m = mat("mouthdark", (0.35, 0.06, 0.12), rough=0.5)
    tongue = mat("tongue", (0.95, 0.40, 0.50), rough=0.4)
    eye_glow = (1.0, 0.72, 0.05)
    root = empty("Gribbler")
    hips = empty("Hips", (0, 0, 0.62), root)
    torso = empty("Torso", (0, 0, 0.66), hips)
    body = blob("GBody", [((0, 0.02, 0.78), 0.40, (1.05, 0.92, 0.95)), ((0, -0.02, 1.12), 0.36, (1.1, 0.9, 0.8)),
                          ((0, 0.0, 0.55), 0.36, (1.0, 0.9, 0.7))], fur, res=0.03)
    parent_keep(body, torso)
    bel = sph("GBelly", (0, -0.27, 0.82), (0.27, 0.12, 0.30), 1, belly); parent_keep(bel, torso)
    # golden chest plate / harness
    plate = sph("GPlate", (0, -0.30, 1.10), (0.24, 0.08, 0.16), 1, gold); parent_keep(plate, torso)
    emb = torus("GPlateRing", (0, -0.37, 1.10), 0.07, 0.018, gold2, rot=(math.pi/2, 0, 0)); parent_keep(emb, torso)
    for s in (-1, 1):
        strap = tube("GStrap" + str(s), [(s * 0.20, -0.30, 1.18), (s * 0.30, -0.12, 1.36), (s * 0.30, 0.12, 1.34), (s * 0.24, 0.30, 1.12)], [0.035, 0.035, 0.035, 0.035], gold2)
        parent_keep(strap, torso)
    belt = torus("GBelt", (0, 0.0, 0.62), 0.31, 0.04, mat("leather", (0.36, 0.20, 0.10), rough=0.6), scale=(1.0, 0.9, 1)); parent_keep(belt, hips)
    bk = cube("GBuckle", (0, -0.31, 0.62), (0.14, 0.04, 0.11), gold, bevel=0.015); parent_keep(bk, hips)
    # head
    head = empty("Head", (0, -0.02, 1.30), torso)
    hd = blob("GHead", [((0, -0.04, 1.52), 0.36, (1.1, 0.95, 0.9)), ((0, -0.26, 1.40), 0.22, (1.3, 0.9, 0.7))], fur, res=0.025)
    parent_keep(hd, head)
    for s in (-1, 1):
        # glowing eyes under heavy brow
        ew = sph("GEyeW" + str(s), (s * 0.14, -0.33, 1.60), (1, 0.6, 0.9), 0.075, mat("g_eye", (1.0, 0.78, 0.12), rough=0.2, emit=eye_glow, emit_str=1.2))
        parent_keep(ew, head)
        ep = sph("GEyeP" + str(s), (s * 0.14, -0.375, 1.60), (1, 0.3, 1.2), 0.03, mat("pupil", (0.05, 0.02, 0.02))); parent_keep(ep, head)
        br = sph("GBrow" + str(s), (s * 0.15, -0.34, 1.69), (0.11, 0.06, 0.04), 1, fur2, rot=(0, s * -0.35, 0)); parent_keep(br, head)
        hn = tube("GHorn" + str(s), [(s * 0.24, 0.0, 1.78), (s * 0.36, 0.04, 1.92), (s * 0.40, 0.0, 2.08), (s * 0.34, -0.08, 2.18)], [0.075, 0.055, 0.035, 0.004], horn)
        parent_keep(hn, head)
        er = sph("GEar" + str(s), (s * 0.36, 0.02, 1.52), (0.08, 0.04, 0.06), 1, fur2); parent_keep(er, head)
    # grin
    mo = sph("GMouth", (0, -0.40, 1.36), (0.22, 0.06, 0.09), 1, mouth_m); parent_keep(mo, head)
    tg = sph("GTongue", (0.03, -0.43, 1.325), (0.09, 0.04, 0.035), 1, tongue); parent_keep(tg, head)
    for k, xx in enumerate((-0.14, -0.05, 0.05, 0.14)):
        t = cone("GToothT%d" % k, (xx, -0.445, 1.41), 0.028, 0.0, 0.07, teeth, rot=(math.pi, 0, 0)); parent_keep(t, head)
    for k, xx in enumerate((-0.10, 0.0, 0.10)):
        t = cone("GToothB%d" % k, (xx, -0.445, 1.315), 0.024, 0.0, 0.06, teeth); parent_keep(t, head)
    # little nose
    nz = sph("GNose", (0, -0.44, 1.50), (0.06, 0.04, 0.04), 1, fur2); parent_keep(nz, head)
    for s in (-1, 1):
        n = sph("GNostril" + str(s), (s * 0.025, -0.475, 1.50), (0.012, 0.008, 0.01), 1, mouth_m); parent_keep(n, head)
    # arms
    for s, nm in ((-1, "L"), (1, "R")):
        arm = empty("Arm" + nm, (s * 0.40, 0, 1.18), torso)
        pad = sph("GPauldron" + nm, (s * 0.44, 0.0, 1.22), (0.17, 0.17, 0.13), 1, gold); parent_keep(pad, arm)
        spk = cone("GSpike" + nm, (s * 0.56, 0.0, 1.32), 0.045, 0.0, 0.14, horn, rot=(0, s * 0.9, 0)); parent_keep(spk, arm)
        up = tube("UpperArm" + nm, [(s * 0.42, 0, 1.16), (s * 0.52, -0.02, 0.98), (s * 0.55, -0.06, 0.86)], [0.12, 0.11, 0.10], fur); parent_keep(up, arm)
        fore = empty("Fore" + nm, (s * 0.55, -0.06, 0.86), arm)
        fa = tube("ForeArm" + nm, [(s * 0.55, -0.06, 0.86), (s * 0.56, -0.12, 0.72), (s * 0.55, -0.18, 0.64)], [0.10, 0.11, 0.10], fur); parent_keep(fa, fore)
        band = torus("GBracer" + nm, (s * 0.558, -0.13, 0.72), 0.108, 0.025, gold2, rot=(0.4, 0, 0)); parent_keep(band, fore)
        hand = sph("Hand" + nm, (s * 0.55, -0.21, 0.58), (0.12, 0.12, 0.11), 1, fur2); parent_keep(hand, fore)
        for k in range(3):
            cl = cone("GClaw%s%d" % (nm, k), (s * 0.55 + (k - 1) * 0.06, -0.30, 0.52), 0.022, 0.0, 0.07, horn, rot=(2.2, 0, 0)); parent_keep(cl, fore)
    # legs
    for s, nm in ((-1, "L"), (1, "R")):
        leg = empty("Leg" + nm, (s * 0.19, 0, 0.52), hips)
        th = tube("Thigh" + nm, [(s * 0.19, 0, 0.52), (s * 0.20, 0, 0.36), (s * 0.20, 0, 0.24)], [0.15, 0.14, 0.13], fur); parent_keep(th, leg)
        shin = empty("Shin" + nm, (s * 0.20, 0, 0.24), leg)
        sn = tube("ShinMesh" + nm, [(s * 0.20, 0, 0.24), (s * 0.20, 0, 0.12)], [0.13, 0.13], fur); parent_keep(sn, shin)
        ft = sph("Foot" + nm, (s * 0.20, -0.08, 0.08), (0.15, 0.22, 0.08), 1, fur2); parent_keep(ft, shin)
        for k in range(3):
            cl = cone("GToe%s%d" % (nm, k), (s * 0.20 + (k - 1) * 0.07, -0.30, 0.05), 0.025, 0.0, 0.07, horn, rot=(-1.4, 0, 0)); parent_keep(cl, shin)
        gr = torus("GGreave" + nm, (s * 0.20, 0, 0.20), 0.135, 0.025, gold2); parent_keep(gr, shin)
    # tail
    tl = tube("GTail", [(0, 0.34, 0.66), (0, 0.56, 0.58), (0.04, 0.72, 0.66), (0.06, 0.78, 0.82)], [0.08, 0.06, 0.04, 0.02], fur)
    parent_keep(tl, hips)
    ttip = sph("GTailTip", (0.065, 0.79, 0.85), (0.06, 0.06, 0.07), 1, gold); parent_keep(ttip, hips)
    return root

if "grib" in which:
    reset(); g = make_gribbler(); export(g, OUT + "gribbler.glb")
    render_preview(SHOT + "gribbler", [("back", 180, 15), ("front", 0, 8), ("q", 145, 18)], target=(0, 0, 1.05), dist=4.2)
