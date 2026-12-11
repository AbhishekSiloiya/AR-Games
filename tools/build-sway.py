"""Original MOON Sway (v2) rigged mesh & animation authoring script.

Reference: characters/sway/art/turnaround-v1.png & personality-v2.png
Regenerate with python3 tools/build-sway.py
"""
from pathlib import Path
from gltf_builder import CharacterBuilder, smooth, add, q_euler, qz, qx, qy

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
coral_cheek = b.material('Sway / soft peach cheek', '#F0A48F', 0.92)
coral_inner = b.material('Sway / warm coral inner ear', '#DE7C66', 0.94)
lilac = b.material('Sway / romper & bob lilac', '#A58BC4', 0.90)
lilac_deep = b.material('Sway / hair wave shadow', '#8B6FB0', 0.92)
cream = b.material('Sway / cream sash & shoes', '#F6E4C5', 0.88)
gold = b.material('Sway / gold clasp & star hoop', '#EBB842', 0.26, 0.84)
white = b.material('Sway / eye ivory', '#FFF8EC', 0.22)
iris = b.material('Sway / warm brown iris', '#553018', 0.24)
black = b.material('Sway / pupil lid & smile', '#1E1719', 0.28)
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

# Lilac sleeveless short romper + diagonal cream sash + tiny gold shoulder clasp
b.lathe(
    lilac,
    [
        [1.37, 0.43, 0.32, 0],
        [1.56, 0.44, 0.33, 0],
        [1.82, 0.34, 0.27, 0.01],
        [2.08, 0.35, 0.27, 0.01],
        [2.32, 0.39, 0.29, 0.01],
        [2.41, 0.27, 0.23, 0.01],
        [2.44, 0.01, 0.01, 0],
    ],
    body_weight, 44, 24, texture=0.002,
)
# Clean fitted shoulder straps flush against torso collarbone
for sign in (-1, 1):
    b.tube(lilac, [[sign * 0.21, 2.34, 0.19], [sign * 0.23, 2.49, 0.02], [sign * 0.20, 2.34, -0.19]], 0.055, b.rigid(spine), 10, 12)
# Cream diagonal front-to-back seam/sash + gold clasp on her left strap (+X)
b.tube(cream, [[-0.31, 1.82, 0.25], [-0.08, 2.02, 0.29], [0.13, 2.25, 0.26], [0.23, 2.46, 0.05], [0.10, 2.22, -0.24], [-0.26, 1.86, -0.24]], 0.062, b.rigid(spine), 12, 24)
b.sphere(gold, [0.22, 2.41, 0.22], [0.060, 0.060, 0.030], b.rigid(spine), 14, 10, 0.35)

# Softly heart-shaped head + subtle warm-peach cheek glow + integrated coral nose
b.lathe(
    coral,
    [
        [2.76, 0.08, 0.08, 0],
        [2.88, 0.34, 0.32, 0.02],
        [3.04, 0.48, 0.43, 0.03],
        [3.24, 0.50, 0.45, 0.02],
        [3.44, 0.45, 0.41, 0],
        [3.60, 0.30, 0.28, -0.02],
        [3.66, 0.01, 0.01, 0],
    ],
    b.rigid(head), 48, 32, texture=0.002,
)
for sign in (-1, 1):
    b.sphere(coral_cheek, [sign * 0.22, 3.04, 0.34], [0.14, 0.10, 0.10], b.rigid(head), 18, 12)
b.sphere(coral_inner, [0.0, 3.09, 0.455], [0.075, 0.062, 0.075], b.rigid(head), 20, 14)

# Eyes, warm lashes/rims, arched eyebrow, crooked smiling dimple mouth
for idx, sign in enumerate((-1, 1)):
    ex = sign * 0.21
    b.sphere(coral_inner, [ex, 3.18, 0.34], [0.165, 0.145, 0.10], b.rigid(head), 22, 16, sign * -0.14)
    b.sphere(white, [ex, 3.18, 0.365], [0.15, 0.125, 0.09], b.rigid(eye_bones[idx]), 28, 18, sign * -0.12)
    b.sphere(iris, [ex - sign * 0.01, 3.175, 0.435], [0.088, 0.095, 0.04], b.rigid(eye_bones[idx]), 22, 16)
    b.sphere(black, [ex - sign * 0.01, 3.175, 0.466], [0.052, 0.06, 0.024], b.rigid(eye_bones[idx]), 18, 12)
    b.sphere(shine, [ex - 0.028, 3.215, 0.482], [0.026, 0.028, 0.012], b.rigid(eye_bones[idx]), 12, 8)
    # Upper eye rim
    b.tube(black, [[ex - sign * 0.14, 3.21, 0.40], [ex, 3.29, 0.425], [ex + sign * 0.13, 3.23, 0.38]], 0.018, b.rigid(eye_bones[idx]), 8, 14)
    # Left brow slightly higher & arched for cheeky confidence
    arch = 0.045 if sign == 1 else 0.0
    b.tube(black, [[ex - sign * 0.12, 3.39 + arch, 0.37], [ex, 3.45 + arch, 0.39], [ex + sign * 0.11, 3.41 + arch * 0.4, 0.35]], 0.026, b.rigid(brow_bones[idx]), 8, 14)
    # Petal ears (left +X ear fully exposed!)
    b.sphere(coral, [sign * 0.49, 3.15, 0.01], [0.11, 0.15, 0.09], b.rigid(head), 20, 14, sign * -0.25)
    b.sphere(coral_inner, [sign * 0.51, 3.15, 0.065], [0.055, 0.085, 0.035], b.rigid(head), 14, 10, sign * -0.25)

# Crooked grin + subtle cheek dimple
b.tube(black, [[-0.18, 2.93, 0.38], [-0.07, 2.89, 0.42], [0.06, 2.895, 0.42], [0.21, 2.97, 0.37]], 0.016, b.rigid(smile_bone), 8, 22)

# Single gold hoop + cream star charm on HER LEFT ear (+X, bound to Earring.L!)
b.torus(gold, [0.47, 2.99, 0.02], 0.075, 0.020, b.rigid(earring_bone), axis='x', nu=22, nv=10)
for k in range(5):
    ang = k * 2 * 3.14159 / 5
    import math
    sx, sy = math.sin(ang) * 0.048, math.cos(ang) * 0.048
    b.sphere(cream, [0.47 + sx * 0.25, 2.88 + sy, 0.02 + sx * 0.9], [0.026, 0.030, 0.026], b.rigid(earring_bone), 10, 8)
b.sphere(cream, [0.47, 2.88, 0.02], [0.042, 0.042, 0.032], b.rigid(earring_bone), 14, 10)

# Sculpted asymmetric lilac S-curve bob: sweeping wave over screen-left (-X), exposing left ear (+X)
b.sphere(lilac, [-0.05, 3.55, -0.02], [0.54, 0.28, 0.48], b.rigid(head), 32, 20, 0.12, texture=0.002)
# Flowing sweeping front wave & tucked curl on -X
b.tube(lilac, [[-0.08, 3.69, 0.16], [-0.36, 3.58, 0.24], [-0.52, 3.30, 0.18], [-0.46, 3.00, 0.12], [-0.26, 2.94, 0.10]], 0.21, b.rigid(head), 16, 22)
b.tube(lilac_deep, [[-0.20, 3.64, -0.10], [-0.48, 3.44, -0.18], [-0.50, 3.06, -0.16], [-0.32, 2.90, -0.10]], 0.22, b.rigid(head), 14, 18)
# Back bob volume
for bx, bz, rad in [(-0.22, -0.34, 0.24), (0.04, -0.37, 0.24), (0.28, -0.30, 0.22)]:
    b.sphere(lilac, [bx, 3.24, bz], [rad, 0.36, rad], b.rigid(head), 20, 14)
    b.sphere(lilac_deep, [bx * 1.1, 2.94, bz * 0.95], [rad * 0.88, 0.18, rad * 0.88], b.rigid(head), 16, 12)
# Smaller tucked wave behind right side (+X), stopping cleanly behind the exposed left ear
b.tube(lilac, [[0.14, 3.63, 0.10], [0.36, 3.52, -0.08], [0.42, 3.24, -0.22], [0.30, 2.96, -0.22]], 0.16, b.rigid(head), 14, 16)

# Expressive arms + palm + fingers along +-X bind pose (for universal IK compatibility)
for side, (ua, la, ha) in enumerate(arms):
    sign = -1 if side == 0 else 1
    w = b.limb_weight((ua, la, ha), 0)
    b.tube(coral, [[sign * 0.34, 2.46, 0], [sign * 0.68, 2.46, 0.01], [sign * 1.00, 2.46, 0.02], [sign * 1.32, 2.46, 0.02], [sign * 1.56, 2.46, 0.02]], 0.115, w, 14, 26)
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
    b.lathe(lilac, [[1.15, 0.21, 0.22, 0], [1.22, 0.23, 0.24, 0], [1.46, 0.22, 0.24, 0]], b.rigid(th), 26, 12, offset=(x, 0, 0))
    # Coral legs from hip (1.42) to ankle (0.16)
    b.tube(coral, [[x, 0.16, 0.05], [x, 0.45, 0.02], [x, 0.78, 0.01], [x, 1.15, 0], [x, 1.40, 0]], 0.145, w, 16, 24)
    # Rounded cream shoe + sole grounded flush at y=0
    b.sphere(cream, [x, 0.10, 0.12], [0.17, 0.10, 0.27], b.rigid(ft), 24, 16, texture=0.002)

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

root_dir = Path(__file__).resolve().parents[1]
b.export_glb([
    root_dir / 'public/assets/characters/sway/character.glb',
    root_dir / 'characters/sway/model/character.glb',
])
