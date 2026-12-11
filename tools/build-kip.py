"""Original MOON Kip rigged mesh & animation authoring script.

Reference: characters/kip/art/turnaround-v1.png & personality-v1.png
Regenerate with python3 tools/build-kip.py
"""
from pathlib import Path
from gltf_builder import CharacterBuilder, smooth, q_euler, qz, qx, qy

b = CharacterBuilder('Kip', 'Kip.Rig')

root = b.bone('Root', [0, 0, 0])
pelvis = b.bone('Pelvis', [0, 1.48, 0], root)
spine = b.bone('Spine', [0, 0.44, 0], pelvis)   # world y=1.92
head = b.bone('Head', [0, 0.86, 0], spine)      # world y=2.78

arms = []
legs = []
for side, sign in [('L', -1), ('R', 1)]:
    ua = b.bone('UpperArm.' + side, [sign * 0.38, 0.56, 0], spine)  # shoulder y=2.48
    la = b.bone('LowerArm.' + side, [sign * 0.62, 0, 0], ua)        # elbow x=sign*1.00
    ha = b.bone('Hand.' + side, [sign * 0.58, 0, 0], la)            # wrist x=sign*1.58
    arms.append((ua, la, ha))

    th = b.bone('Thigh.' + side, [sign * 0.23, -0.06, 0], pelvis)   # hip y=1.42
    sh = b.bone('Shin.' + side, [0, -0.63, 0], th)                  # knee y=0.79
    ft = b.bone('Foot.' + side, [0, -0.62, 0.06], sh)               # ankle y=0.17
    legs.append((th, sh, ft))

eye_bones = [b.bone('Eye.' + side, [sign * 0.19, 0.42, 0.38], head) for side, sign in [('L', -1), ('R', 1)]]
brow_bones = [b.bone('Brow.' + side, [sign * 0.19, 0.68, 0.36], head) for side, sign in [('L', -1), ('R', 1)]]
smile_bone = b.bone('Smile', [0, 0.13, 0.44], head)

# Materials matching characters/kip/art/personality-v1.png
teal = b.material('Kip / body teal felt', '#219F9B', 0.92)
teal_deep = b.material('Kip / crest deep teal', '#17827F', 0.94)
shorts = b.material('Kip / dark teal shorts', '#125D62', 0.90)
cream = b.material('Kip / ivory stripe muzzle soles', '#F6E4C5', 0.88)
cuff = b.material('Kip / orange wrist cuffs', '#E98943', 0.89)
white = b.material('Kip / eye ivory', '#FFF8EC', 0.24)
iris = b.material('Kip / warm amber iris', '#5A341A', 0.24)
black = b.material('Kip / pupil brows & smile', '#1B2426', 0.28)
shine = b.material('Kip / eye catchlight', '#FFFFFF', 0.08)

def body_weight(p):
    y = p[1]
    h = smooth(2.60, 2.90, y)
    s = smooth(1.50, 2.04, y) * (1.0 - h)
    return [(pelvis, 1.0 - h - s), (spine, s), (head, h)]

# Compact lean athletic torso & slim waist
b.lathe(
    teal,
    [
        [1.36, 0.06, 0.06, 0],
        [1.46, 0.39, 0.29, 0],
        [1.76, 0.34, 0.26, 0],
        [2.04, 0.33, 0.26, 0.01],
        [2.32, 0.39, 0.29, 0.01],
        [2.52, 0.35, 0.25, 0],
        [2.66, 0.17, 0.15, 0],
        [2.80, 0.15, 0.14, 0],
    ],
    body_weight, 44, 32, texture=0.002,
)

# Dark teal shorts pelvis + leg trunks + crisp vertical cream side stripes
b.lathe(
    shorts,
    [
        [1.26, 0.38, 0.29, 0],
        [1.48, 0.42, 0.32, 0],
        [1.68, 0.39, 0.30, 0],
    ],
    b.rigid(pelvis), 40, 14, texture=0.002,
)

# Round athletic head + cream lower face muzzle + rounded ears
b.lathe(
    teal,
    [
        [2.78, 0.08, 0.08, 0],
        [2.90, 0.35, 0.33, 0.02],
        [3.08, 0.49, 0.45, 0.03],
        [3.28, 0.50, 0.46, 0.02],
        [3.48, 0.44, 0.42, 0],
        [3.64, 0.28, 0.28, -0.02],
        [3.70, 0.01, 0.01, 0],
    ],
    b.rigid(head), 44, 30, texture=0.002,
)
b.sphere(cream, [0.0, 2.97, 0.24], [0.35, 0.20, 0.27], b.rigid(head), 26, 18, texture=0.002)
b.sphere(teal, [0.0, 3.12, 0.495], [0.088, 0.068, 0.078], b.rigid(head), 20, 14)

for idx, sign in enumerate((-1, 1)):
    ex = sign * 0.19
    b.sphere(teal_deep, [ex, 3.21, 0.36], [0.16, 0.18, 0.10], b.rigid(head), 22, 16)
    b.sphere(white, [ex, 3.21, 0.385], [0.145, 0.16, 0.09], b.rigid(eye_bones[idx]), 26, 18)
    b.sphere(iris, [ex - sign * 0.008, 3.20, 0.458], [0.085, 0.098, 0.038], b.rigid(eye_bones[idx]), 20, 14)
    b.sphere(black, [ex - sign * 0.008, 3.20, 0.488], [0.052, 0.062, 0.022], b.rigid(eye_bones[idx]), 16, 12)
    b.sphere(shine, [ex - 0.026, 3.245, 0.502], [0.025, 0.028, 0.012], b.rigid(eye_bones[idx]), 12, 8)
    b.tube(black, [[ex - sign * 0.12, 3.43, 0.38], [ex, 3.48, 0.40], [ex + sign * 0.11, 3.43, 0.36]], 0.032, b.rigid(brow_bones[idx]), 8, 14)
    # Rounded circular ears
    b.sphere(teal, [sign * 0.51, 3.16, 0.0], [0.135, 0.155, 0.09], b.rigid(head), 20, 14, sign * -0.15)
    b.sphere(teal_deep, [sign * 0.53, 3.16, 0.058], [0.072, 0.09, 0.04], b.rigid(head), 14, 10, sign * -0.15)

# Eager bright grin inside cream muzzle
b.tube(black, [[-0.18, 2.94, 0.44], [-0.08, 2.885, 0.485], [0, 2.87, 0.495], [0.08, 2.885, 0.485], [0.18, 2.94, 0.44]], 0.018, b.rigid(smile_bone), 8, 22)

# Sculpted swept-back spiky teal crest matching turnaround-v1.png
crests = [
    ([[0.0, 3.60, 0.22], [0.0, 3.84, 0.08], [0.0, 3.92, -0.22], [0.0, 3.86, -0.44]], 0.155),
    ([[-0.16, 3.58, 0.12], [-0.22, 3.79, -0.04], [-0.24, 3.83, -0.30], [-0.18, 3.74, -0.46]], 0.125),
    ([[0.16, 3.58, 0.12], [0.22, 3.79, -0.04], [0.24, 3.83, -0.30], [0.18, 3.74, -0.46]], 0.125),
    ([[-0.08, 3.48, -0.22], [-0.14, 3.56, -0.44], [-0.10, 3.46, -0.58]], 0.120),
    ([[0.08, 3.48, -0.22], [0.14, 3.56, -0.44], [0.10, 3.46, -0.58]], 0.120),
]
for pts, rad in crests:
    b.tube(teal_deep, pts, rad, b.rigid(head), 12, 16, taper=True)
b.sphere(teal, [0.0, 3.54, -0.05], [0.43, 0.22, 0.42], b.rigid(head), 28, 16)

# Lean long athletic arms + orange felt wrist cuffs + 4-finger+thumb hands
for side, (ua, la, ha) in enumerate(arms):
    sign = -1 if side == 0 else 1
    w = b.limb_weight((ua, la, ha), 0)
    b.tube(teal, [[sign * 0.36, 2.48, 0], [sign * 0.70, 2.48, 0.01], [sign * 1.02, 2.48, 0.02], [sign * 1.34, 2.48, 0.02], [sign * 1.56, 2.48, 0.02]], 0.122, w, 14, 24)
    # Chunky orange felt wrist cuff around LowerArm bone near wrist
    b.torus(cuff, [sign * 1.44, 2.48, 0.02], 0.125, 0.072, b.rigid(la), axis='x', nu=22, nv=12)
    # Palm + thumb + fingers
    b.sphere(teal, [sign * 1.66, 2.48, 0.02], [0.15, 0.16, 0.10], b.rigid(ha), 20, 14)
    b.sphere(teal, [sign * 1.59, 2.35, 0.10], [0.065, 0.12, 0.065], b.rigid(ha), 14, 10, sign * 0.35)
    for fi, fy in enumerate((-0.095, -0.032, 0.032, 0.095)):
        b.sphere(teal, [sign * 1.81, 2.49 + fy, 0.02], [0.105 - abs(fi - 1.5) * 0.012, 0.044, 0.048], b.rigid(ha), 12, 8)

# Long athletic legs, dark-teal shorts sleeves with cream side stripe, chunky trainer-like feet
for side, (th, sh, ft) in enumerate(legs):
    sign = -1 if side == 0 else 1
    x = sign * 0.23
    w = b.limb_weight((th, sh, ft), 1)
    b.lathe(shorts, [[1.05, 0.22, 0.23, 0], [1.14, 0.24, 0.25, 0], [1.46, 0.23, 0.25, 0]], b.rigid(th), 26, 12, offset=(x, 0, 0))
    # Ivory side stripe running down outer side of shorts
    b.tube(cream, [[x + sign * 0.22, 1.44, 0.02], [x + sign * 0.23, 1.24, 0.02], [x + sign * 0.21, 1.07, 0.02]], 0.046, b.rigid(th), 8, 12)
    b.tube(teal, [[x, 0.17, 0.05], [x, 0.48, 0.02], [x, 0.80, 0.01], [x, 1.15, 0], [x, 1.40, 0]], 0.145, w, 16, 22)
    # Two-tone trainer-style feet: cream cushioned sole at bottom + teal upper toe cap
    b.sphere(cream, [x, 0.075, 0.14], [0.20, 0.075, 0.32], b.rigid(ft), 24, 14, texture=0.002)
    b.sphere(teal, [x, 0.15, 0.12], [0.18, 0.10, 0.25], b.rigid(ft), 22, 14, texture=0.002)

# Starter animations matching characters/kip/movements.json
b.animation('Idle', 2.0, [
    (pelvis, 'translation', [[0, 1.48, 0], [0, 1.53, 0], [0, 1.48, 0], [0, 1.53, 0], [0, 1.48, 0]]),
    (spine, 'rotation', [qz(v) for v in [0, 3.0, 0, -3.0, 0]]),
    (head, 'rotation', [qz(v) for v in [0, -3.0, 2.0, 3.0, 0]]),
    (arms[0][0], 'rotation', [qz(v) for v in [52, 46, 52, 56, 52]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-52, -56, -52, -46, -52]]),
])

b.animation('SelectedIntro', 2.8, [
    # Quick dash, skid-overshoot, shuffle back & cuff adjust
    (pelvis, 'translation', [[0, 1.48, 0], [-0.42, 1.50, 0.18], [-0.14, 1.46, 0.08], [0, 1.50, 0], [0, 1.48, 0]]),
    (spine, 'rotation', [q_euler(x, y, z) for x, y, z in [(0, 0, 0), (14, 18, 10), (-6, -12, -5), (4, 0, 0), (0, 0, 0)]]),
    (head, 'rotation', [q_euler(0, y, z) for y, z in [(0, 0), (-10, 8), (8, -6), (-4, 2), (0, 0)]]),
    (arms[0][0], 'rotation', [qz(v) for v in [50, -35, 35, 48, 50]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-50, 20, 42, -25, -50]]),
])

b.animation('Confirm', 0.8, [
    (pelvis, 'translation', [[0, 1.48, 0], [0, 1.40, 0], [0, 1.70, 0], [0, 1.46, 0], [0, 1.48, 0]]),
    (arms[0][0], 'rotation', [qz(v) for v in [50, 62, -48, 25, 50]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-50, -62, 48, -25, -50]]),
])

b.animation('Run', 0.58, [
    (pelvis, 'translation', [[0, 1.48, 0], [0, 1.58, 0], [0, 1.46, 0], [0, 1.58, 0], [0, 1.48, 0]]),
    (spine, 'rotation', [qx(v) for v in [10, 14, 10, 14, 10]]),
    (legs[0][0], 'rotation', [qx(v) for v in [34, 0, -34, 0, 34]]),
    (legs[1][0], 'rotation', [qx(v) for v in [-34, 0, 34, 0, -34]]),
    (legs[0][1], 'rotation', [qx(v) for v in [12, 48, 18, 8, 12]]),
    (legs[1][1], 'rotation', [qx(v) for v in [18, 8, 12, 48, 18]]),
    (arms[0][0], 'rotation', [qz(v) for v in [52, 65, 52, 38, 52]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-52, -38, -52, -65, -52]]),
])

b.animation('Jump', 0.8, [
    (pelvis, 'translation', [[0, 1.48, 0], [0, 1.24, 0], [0, 2.25, 0], [0, 1.28, 0], [0, 1.48, 0]]),
    (legs[0][0], 'rotation', [qx(v) for v in [0, -34, 15, -24, 0]]),
    (legs[1][0], 'rotation', [qx(v) for v in [0, -34, -26, -24, 0]]),
    (legs[0][1], 'rotation', [qx(v) for v in [0, 56, 20, 44, 0]]),
    (legs[1][1], 'rotation', [qx(v) for v in [0, 56, 48, 44, 0]]),
    (arms[0][0], 'rotation', [qz(v) for v in [52, 74, -55, 65, 52]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-52, -74, 55, -65, -52]]),
])

b.animation('Celebrate', 1.0, [
    (pelvis, 'rotation', [qy(v) for v in [0, 20, 0, -20, 0]]),
    (arms[0][0], 'rotation', [qz(v) for v in [30, -52, -30, 18, 30]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-30, 52, 30, -18, -30]]),
    (head, 'rotation', [qz(v) for v in [0, -8, 6, -4, 0]]),
])

b.animation('Recover', 0.7, [
    (spine, 'rotation', [qx(v) for v in [8, 10, 4, 0, 0]]),
    (arms[0][0], 'rotation', [qz(v) for v in [44, 50, 52, 52, 52]]),
    (arms[1][0], 'rotation', [qz(v) for v in [-44, -50, -52, -52, -52]]),
])

root_dir = Path(__file__).resolve().parents[1]
b.export_glb([
    root_dir / 'public/assets/characters/kip/character.glb',
    root_dir / 'characters/kip/model/character.glb',
])
