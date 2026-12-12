"""Original MOON Sway (v2) rigged mesh & animation authoring script.

Reference: characters/sway/art/turnaround-v1.png & personality-v2.png
Regenerate with python3 tools/build-sway.py
"""
import argparse
import math
from pathlib import Path
from gltf_builder import CharacterBuilder, smooth, q_euler, qz, qx, qy

b = CharacterBuilder('Sway', 'Sway.Rig')

# Skeleton: consistent socket/axis alignment with Rizzquake so IK & pose drivers work uniformly.
root = b.bone('Root', [0, 0, 0])
pelvis = b.bone('Pelvis', [0, 1.48, 0], root)
spine = b.bone('Spine', [0, 0.42, 0], pelvis)   # world y=1.90
head = b.bone('Head', [0, 0.85, 0], spine)      # world y=2.75

arms = []
legs = []
for side, sign in [('L', -1), ('R', 1)]:
    ua = b.bone('UpperArm.' + side, [sign * 0.36, 0.56, 0], spine)  # shoulder y=2.46
    la = b.bone('LowerArm.' + side, [sign * 0.62, 0, 0], ua)        # elbow x=sign*0.98
    ha = b.bone('Hand.' + side, [sign * 0.60, 0, 0], la)            # wrist x=sign*1.58
    arms.append((ua, la, ha))

    th = b.bone('Thigh.' + side, [sign * 0.24, -0.06, 0], pelvis)   # hip y=1.42
    sh = b.bone('Shin.' + side, [0, -0.64, 0], th)                  # knee y=0.78
    ft = b.bone('Foot.' + side, [0, -0.62, 0.06], sh)               # ankle y=0.16
    legs.append((th, sh, ft))

eye_bones = [b.bone('Eye.' + side, [sign * 0.21, 0.43, 0.37], head) for side, sign in [('L', -1), ('R', 1)]]
brow_bones = [b.bone('Brow.' + side, [sign * 0.22, 0.69, 0.35], head) for side, sign in [('L', -1), ('R', 1)]]
smile_bone = b.bone('Smile', [0, 0.14, 0.41], head)
# Single left-ear star charm earring (world +X = Sway's physical left ear).
earring_bone = b.bone('Earring.L', [0.46, 0.28, 0.02], head)

# Materials matching characters/sway/art/personality-v2.png
coral = b.material('Sway / coral felt', '#EA927C', 0.92)
coral_inner = b.material('Sway / warm coral inner ear', '#DE7C66', 0.94)
lilac = b.material('Sway / lilac romper', '#9972B7', 0.90)
hair = b.material('Sway / lilac curl', '#B589CB', 0.92)
lilac_deep = b.material('Sway / hair wave shadow', '#9568B3', 0.92)
cream = b.material('Sway / cream sash & shoes', '#F6E4C5', 0.88)
gold = b.material('Sway / gold clasp & star hoop', '#EBB842', 0.26, 0.84)
white = b.material('Sway / eye ivory', '#FFF8EC', 0.22)
iris = b.material('Sway / warm brown iris', '#553018', 0.24)
black = b.material('Sway / pupil lid & smile', '#1E1719', 0.28)
mouth = b.material('Sway / warm mouth seam', '#612F2A', 0.80)
shine = b.material('Sway / eye catchlight', '#FFFFFF', 0.08)

def body_weight(p):
    y = p[1]
    h = smooth(2.58, 2.86, y)
    s = smooth(1.48, 2.02, y) * (1.0 - h)
    return [(pelvis, 1.0 - h - s), (spine, s), (head, h)]

# Graceful teardrop torso + slender neck
b.lathe(
    coral,
    [
        [1.36, 0.05, 0.05, 0],
        [1.46, 0.42, 0.31, 0],
        [1.72, 0.35, 0.27, 0.01],
        [1.98, 0.31, 0.24, 0.01],
        [2.26, 0.38, 0.28, 0.01],
        [2.48, 0.36, 0.26, 0.01],
        [2.62, 0.16, 0.14, 0],
        [2.78, 0.14, 0.13, 0],
    ],
    body_weight, 48, 36, texture=0.002,
)

# The cream panel uses the garment's surface and weights to keep both layers
# together as the waist bends. Each half meets its strap at the shoulder.
romper = [
    [1.35, 0.34, 0.29, 0],
    [1.56, 0.45, 0.34, 0],
    [1.82, 0.37, 0.30, 0.01],
    [2.08, 0.36, 0.29, 0.01],
    [2.32, 0.41, 0.31, 0.01],
    [2.41, 0.36, 0.29, 0.01],
    [2.45, 0.24, 0.23, 0.01],
]
b.lathe(lilac, romper, body_weight, 44, 40)

def diagonal_panel(u, v, back=False):
    f = 1.12 + v * 4.70
    i = int(f)
    t = f - i
    a, c, d, e = romper[i - 1], romper[i], romper[i + 1], romper[min(i + 2, len(romper) - 1)]
    y, rx, rz, cz = [
        c[k] + .5 * ((d[k] - a[k]) * t + (2 * a[k] - 5 * c[k] + 4 * d[k] - e[k]) * t*t
                     + (-a[k] + 3 * c[k] - 3 * d[k] + e[k]) * t*t*t)
        for k in range(4)
    ]
    angle = -.78 + 1.48 * v + (u - .5) * .40
    z = math.cos(angle) * (rz + .010)
    return [(rx + .010) * math.sin(angle), y, cz + (-z if back else z)]

b.grid(cream, diagonal_panel, 8, 36, body_weight)
b.grid(cream, lambda u, v: diagonal_panel(1 - u, v, True), 8, 36, body_weight)
for sign in (-1, 1):
    b.tube(lilac, [[sign * .22, 2.37, .23], [sign * .27, 2.53, .10],
                   [sign * .27, 2.53, -.10], [sign * .22, 2.37, -.22]],
           .067, body_weight, 16, 20, True, squeeze=.73)
b.sphere(gold, [0.23, 2.43, 0.23], [0.067, 0.055, 0.024], body_weight, 14, 10, 0.35)

# Softly heart-shaped head + subtle warm-peach cheek glow + integrated coral nose
b.lathe(
    coral,
    [
        [2.76, 0.08, 0.08, 0],
        [2.88, 0.33, 0.32, 0.045],
        [3.04, 0.51, 0.455, 0.035],
        [3.24, 0.52, 0.45, 0.02],
        [3.44, 0.47, 0.41, 0],
        [3.60, 0.30, 0.28, -0.02],
        [3.66, 0.01, 0.01, 0],
    ],
    b.rigid(head), 48, 32, texture=0.002,
)
b.sphere(coral, [0.0, 3.075, 0.474], [0.072, 0.045, 0.059], b.rigid(head), 20, 14)

# Eyes, warm lashes/rims, arched eyebrow, crooked smiling dimple mouth
for idx, sign in enumerate((-1, 1)):
    ex = sign * 0.21
    pupil_y = 3.175 + idx * .012
    eyelid = .080 + idx * .017
    anchor = b.rigid(eye_bones[idx])
    b.sphere(white, [ex, pupil_y, .402], [.162, eyelid, .097], anchor, 32, 20, sign * .16)
    b.sphere(iris, [ex + .018, pupil_y, .477], [.075, eyelid * .88, .032], anchor, 24, 16)
    b.sphere(black, [ex + .021, pupil_y, .503], [.043, eyelid * .62, .018], anchor, 20, 12)
    b.sphere(shine, [ex - .006, pupil_y + .030, .519], [.020, .019, .010], anchor, 12, 8)
    b.tube(black, [[ex - sign * .148, pupil_y + .015, .441],
                   [ex - sign * .061, pupil_y + eyelid * .86, .468],
                   [ex + sign * .065, pupil_y + eyelid * .96, .467],
                   [ex + sign * .161, pupil_y + .042, .411]], .022, anchor, 10, 22, True)
    # Left brow slightly higher & arched for cheeky confidence
    arch = 0.045 if sign == 1 else 0.0
    b.tube(black, [[ex - sign * 0.12, 3.39 + arch, 0.37], [ex, 3.45 + arch, 0.39], [ex + sign * 0.11, 3.41 + arch * 0.4, 0.35]], 0.026, b.rigid(brow_bones[idx]), 8, 14)
    # Petal ears (left +X ear fully exposed!)
    b.sphere(coral, [sign * 0.49, 3.15, 0.01], [0.11, 0.15, 0.09], b.rigid(head), 20, 14, sign * -0.25)
    b.sphere(coral_inner, [sign * 0.51, 3.15, 0.065], [0.055, 0.085, 0.035], b.rigid(head), 14, 10, sign * -0.25)

# Crooked grin + subtle cheek dimple
b.tube(mouth, [[-.20, 2.971, .405], [-.104, 2.938, .453], [.025, 2.933, .458],
               [.127, 2.955, .444], [.234, 3.008, .417]], .022, b.rigid(smile_bone), 10, 26, True)

# Single gold hoop + cream star charm on HER LEFT ear (+X, bound to Earring.L!)
b.torus(gold, [0.51, 3.01, 0.094], 0.073, 0.017, b.rigid(earring_bone), axis='z', nu=26, nv=12)
for k in range(5):
    ang = k * 2 * 3.14159 / 5
    sx, sy = math.sin(ang) * 0.048, math.cos(ang) * 0.048
    b.sphere(cream, [0.52 + sx, 2.883 + sy, .104], [0.023, 0.025, 0.020], b.rigid(earring_bone), 10, 8)
b.sphere(cream, [0.52, 2.883, .104], [0.041, 0.040, 0.025], b.rigid(earring_bone), 16, 12)

# Sculpted asymmetric lilac S-curve bob: sweeping wave over screen-left (-X), exposing left ear (+X)
head_weight = b.rigid(head)
b.sphere(hair, [-.04, 3.35, -.195], [.57, .55, .395], head_weight, 30, 24, .03)
b.sphere(hair, [.22, 3.57, -.11], [.35, .25, .34], head_weight, 26, 20, -.25)
for bx, tip_x, tip_y in [(-.43, -.62, 3.17), (-.23, -.49, 2.96), (.01, -.16, 2.82),
                          (.23, .19, 2.83), (.44, .39, 2.92)]:
    b.tube(hair, [[bx * .40, 3.81, -.08], [bx, 3.49, -.48],
                  [bx * 1.14, 3.10, -.43], [tip_x, tip_y, -.27]],
           .18, head_weight, 16, 24, True)
# Main S-wave runs in front of the crown and ends outside the cheek.
b.tube(hair, [[.29, 3.58, .22], [.15, 3.776, .24], [-.14, 3.776, .36],
              [-.36, 3.58, .42], [-.47, 3.32, .38], [-.64, 3.22, .28],
              [-.74, 3.33, .19]], .184, head_weight, 22, 40, True)
b.tube(lilac_deep, [[-.39, 3.46, .18], [-.57, 3.24, .13], [-.61, 3.012, .09],
                    [-.49, 2.895, .22], [-.33, 2.955, .29], [-.32, 3.070, .25]],
       .142, head_weight, 16, 30, True)
b.tube(hair, [[-.46, 3.31, .19], [-.56, 3.117, .23], [-.55, 2.976, .25],
              [-.437, 2.93, .29], [-.337, 3.045, .27]], .10, head_weight, 14, 26, True)

# Expressive arms + palm + fingers along +-X bind pose (for universal IK compatibility)
for side, (ua, la, ha) in enumerate(arms):
    sign = -1 if side == 0 else 1
    w = b.limb_weight((ua, la, ha), 0)
    def arm_weight(p):
        shoulder = 1.0 - smooth(.32, .52, abs(p[0]))
        return [(spine, shoulder)] + [(j, amount * (1 - shoulder)) for j, amount in w(p)]
    b.tube(coral, [[sign * .24, 2.45, 0], [sign * .42, 2.46, 0],
                   [sign * .68, 2.46, .01], [sign * 1.00, 2.46, .02],
                   [sign * 1.32, 2.46, .02], [sign * 1.58, 2.46, .02]],
           .125, arm_weight, 16, 28)
    # Palm + thumb + 4 soft felt fingers
    b.sphere(coral, [sign * 1.66, 2.46, 0.02], [0.14, 0.15, 0.09], b.rigid(ha), 20, 14)
    b.sphere(coral, [sign * 1.60, 2.34, 0.09], [0.06, 0.11, 0.06], b.rigid(ha), 14, 10, sign * 0.35)
    for fi, fy in enumerate((-0.09, -0.03, 0.03, 0.09)):
        b.sphere(coral, [sign * 1.80, 2.47 + fy, 0.02], [0.10 - abs(fi - 1.5) * 0.012, 0.042, 0.045], b.rigid(ha), 12, 8)

# Long graceful legs, romper short cuffs, and compact rounded cream flat shoes (so soles sit cleanly at y=0)
for side, (th, sh, ft) in enumerate(legs):
    sign = -1 if side == 0 else 1
    x = sign * 0.24
    w = b.limb_weight((th, sh, ft), 1)
    # Lilac romper shorts thigh sleeve
    b.lathe(lilac, [[1.155, .179, .205, .018], [1.185, .193, .22, .014],
                   [1.23, .211, .245, .007], [1.38, .213, .27, 0],
                   [1.48, .180, .25, 0], [1.58, .11, .14, 0]],
            b.rigid(th), 30, 22, offset=(x, 0, 0))
    b.lathe(coral, [[.15, .139, .133, .050], [.29, .115, .115, .029],
                   [.49, .131, .140, .010], [.75, .134, .134, .020],
                   [.88, .139, .146, .025], [1.09, .165, .179, .021],
                   [1.26, .181, .193, .005], [1.43, .161, .175, 0]],
            w, 28, 28, offset=(x, 0, 0))
    # Rounded cream shoe + sole grounded flush at y=0
    b.sphere(cream, [x, 0.114, 0.145], [0.199, 0.114, 0.292], b.rigid(ft), 28, 20, texture=0.002)

# Starter animations matching characters/sway/movements.json (plus shared Ready/Celebrate compatibility)
b.animation('Idle', 2.4, [
    (pelvis, 'rotation', [qz(v) for v in [0, 3.0, 0, -3.0, 0]]),
    (spine, 'rotation', [qz(v) for v in [0, -4.5, 0, 4.5, 0]]),
    (head, 'rotation', [qz(v) for v in [2.0, -3.5, 2.0, 4.0, 2.0]]),
    (arms[0][0], 'rotation', [qz(v) for v in [62, 58, 62, 66, 62]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-62, -66, -62, -58, -62]]),
    (arms[0][1], 'rotation', [qz(v) for v in [18, 26, 18, 12, 18]]),
    (arms[1][1], 'rotation', [qz(v) for v in [-18, -12, -18, -26, -18]]),
    # Earring swings 1/4 beat behind head!
    (earring_bone, 'rotation', [qz(v) for v in [4, 7, -5, -7, 4]]),
])

b.animation('SelectedIntro', 3.2, [
    (pelvis, 'translation', [[0, 1.48, 0], [-0.18, 1.48, 0.04], [0.06, 1.50, 0], [-0.04, 1.48, 0.02], [0, 1.48, 0]]),
    (pelvis, 'rotation', [q_euler(0, y, z) for y, z in [(0, 0), (-18, -6), (14, 7), (4, 3), (0, 0)]]),
    (spine, 'rotation', [qz(v) for v in [0, 8, -9, 4, 0]]),
    (head, 'rotation', [q_euler(0, y, z) for y, z in [(0, 0), (10, 6), (-8, -7), (6, -4), (0, 0)]]),
    (arms[0][0], 'rotation', [qz(v) for v in [52, -18, 36, 48, 52]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-52, -22, -46, 22, -52]]),
    (brow_bones[1], 'translation', [[0.22, 0.69, 0.35], [0.22, 0.72, 0.35], [0.22, 0.75, 0.35], [0.22, 0.73, 0.35], [0.22, 0.69, 0.35]]),
    (earring_bone, 'rotation', [qz(v) for v in [0, -14, 16, -8, 0]]),
])

b.animation('Confirm', 0.9, [
    (spine, 'rotation', [qx(v) for v in [0, 8, 14, 4, 0]]),
    (head, 'rotation', [q_euler(x, 0, z) for x, z in [(0, 0), (6, -4), (10, -7), (2, -2), (0, 0)]]),
    (arms[0][0], 'rotation', [qz(v) for v in [60, 48, 22, 46, 60]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-60, -20, 8, -32, -60]]),
    (earring_bone, 'rotation', [qz(v) for v in [0, 10, -14, 6, 0]]),
])

b.animation('Run', 0.7, [
    (pelvis, 'translation', [[0, 1.48, 0], [0, 1.54, 0], [0, 1.47, 0], [0, 1.54, 0], [0, 1.48, 0]]),
    (legs[0][0], 'rotation', [qx(v) for v in [22, -4, -22, 4, 22]]),
    (legs[1][0], 'rotation', [qx(v) for v in [-22, 4, 22, -4, -22]]),
    (legs[0][1], 'rotation', [qx(v) for v in [10, 35, 16, 4, 10]]),
    (legs[1][1], 'rotation', [qx(v) for v in [16, 4, 10, 35, 16]]),
    (arms[0][0], 'rotation', [qz(v) for v in [52, 58, 52, 46, 52]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-52, -46, -52, -58, -52]]),
    (earring_bone, 'rotation', [qz(v) for v in [-6, 8, -6, 8, -6]]),
])

b.animation('Jump', 0.85, [
    (pelvis, 'translation', [[0, 1.48, 0], [0, 1.28, 0], [0, 2.05, 0], [0, 1.32, 0], [0, 1.48, 0]]),
    (legs[0][0], 'rotation', [qx(v) for v in [0, -28, 12, -20, 0]]),
    (legs[1][0], 'rotation', [qx(v) for v in [0, -28, -22, -20, 0]]),
    (legs[0][1], 'rotation', [qx(v) for v in [0, 48, 22, 36, 0]]),
    (legs[1][1], 'rotation', [qx(v) for v in [0, 48, 42, 36, 0]]),
    (arms[0][0], 'rotation', [qz(v) for v in [55, 72, -32, 65, 55]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-55, -72, 32, -65, -55]]),
    (earring_bone, 'rotation', [qz(v) for v in [0, 12, -18, 10, 0]]),
])

b.animation('Celebrate', 1.2, [
    (pelvis, 'rotation', [qy(v) for v in [0, 16, 0, -16, 0]]),
    (spine, 'rotation', [qz(v) for v in [0, -10, 0, 10, 0]]),
    (head, 'rotation', [qz(v) for v in [0, 8, -5, -8, 0]]),
    (arms[0][0], 'rotation', [qz(v) for v in [30, -35, -18, 15, 30]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-30, 35, 18, -15, -30]]),
    (earring_bone, 'rotation', [qz(v) for v in [0, -15, 15, -10, 0]]),
])

b.animation('Recover', 0.75, [
    (spine, 'rotation', [qx(v) for v in [10, 14, 8, 2, 0]]),
    (head, 'rotation', [qx(v) for v in [6, 8, 4, 1, 0]]),
    (arms[0][0], 'rotation', [qz(v) for v in [45, 52, 58, 60, 62]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-45, -52, -58, -60, -62]]),
])

parser = argparse.ArgumentParser(description="Export Sway's rigged model")
parser.add_argument('--review-output', type=Path, help='Export to a separate path for review')
review_output = parser.parse_args().review_output
root_dir = Path(__file__).resolve().parents[1]
b.export_glb([review_output] if review_output else [
    root_dir / 'public/assets/characters/sway/character.glb',
    root_dir / 'characters/sway/model/character.glb',
])
