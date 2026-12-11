"""Shared glTF 2.0 skinned character authoring primitives for MOON cast GLBs."""
import json
import math
import struct
from collections import defaultdict
from pathlib import Path

PI = math.pi

def add(a, b): return [a[i] + b[i] for i in range(3)]
def sub(a, b): return [a[i] - b[i] for i in range(3)]
def mul(a, k): return [v * k for v in a]
def dot(a, b): return sum(x * y for x, y in zip(a, b))
def cross(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
def norm(a): return mul(a, 1 / max(1e-9, math.sqrt(dot(a, a))))
def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

def q_euler(rx_deg=0.0, ry_deg=0.0, rz_deg=0.0):
    hx, hy, hz = math.radians(rx_deg) / 2, math.radians(ry_deg) / 2, math.radians(rz_deg) / 2
    cx, sx = math.cos(hx), math.sin(hx)
    cy, sy = math.cos(hy), math.sin(hy)
    cz, sz = math.cos(hz), math.sin(hz)
    return [
        sx * cy * cz - cx * sy * sz,
        cx * sy * cz + sx * cy * sz,
        cx * cy * sz - sx * sy * cz,
        cx * cy * cz + sx * sy * sz,
    ]

def qz(deg): return q_euler(0.0, 0.0, deg)
def qx(deg): return q_euler(deg, 0.0, 0.0)
def qy(deg): return q_euler(0.0, deg, 0.0)

class CharacterBuilder:
    def __init__(self, mesh_name: str, rig_name: str):
        self.mesh_name = mesh_name
        self.rig_name = rig_name
        self.nodes = []
        self.joints = []
        self.absolute = []
        self.materials = []
        self.groups = defaultdict(lambda: {'p': [], 'n': [], 'uv': [], 'j': [], 'w': [], 'i': []})
        self.animations = []

    def bone(self, name: str, pos, parent=None):
        i = len(self.nodes)
        ap = list(pos) if parent is None else add(self.absolute[parent], pos)
        self.nodes.append({'name': name, 'translation': [float(v) for v in pos]})
        self.absolute.append(ap)
        self.joints.append(i)
        if parent is not None:
            self.nodes[parent].setdefault('children', []).append(i)
        return i

    def material(self, name: str, hex_col: str, rough=0.88, metal=0.0):
        rgb = [int(hex_col[i:i+2], 16) / 255.0 for i in (1, 3, 5)]
        rgb = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in rgb]
        self.materials.append({
            'name': name,
            'pbrMetallicRoughness': {
                'baseColorFactor': rgb + [1.0],
                'roughnessFactor': float(rough),
                'metallicFactor': float(metal),
            },
        })
        return len(self.materials) - 1

    @staticmethod
    def rigid(j):
        return lambda p: [(j, 1.0)]

    def limb_weight(self, chain, axis):
        a, b, c = chain
        pa, pb, pc = [self.absolute[j][axis] for j in chain]
        def at(p):
            q = p[axis]
            if pa > pc:
                q_val, aa, bb, cc = -q, -pa, -pb, -pc
            else:
                q_val, aa, bb, cc = q, pa, pb, pc
            u = smooth(bb - 0.16, bb + 0.16, q_val)
            v = smooth(cc - 0.14, cc + 0.10, q_val)
            return [(a, 1.0 - u), (b, u * (1.0 - v)), (c, u * v)]
        return at

    def emit(self, mat, positions, normals, indices, weights, uv=None):
        g = self.groups[mat]
        offset = len(g['p']) // 3
        for p, n in zip(positions, normals):
            ws = [(j, w) for j, w in weights(p) if w > 1e-7]
            if not ws:
                ws = [(0, 1.0)]
            total = sum(w for _, w in ws)
            ws = sorted(ws, key=lambda x: -x[1])[:4]
            ws += [(0, 0.0)] * (4 - len(ws))
            g['p'].extend(p)
            g['n'].extend(norm(n))
            g['j'].extend(j for j, _ in ws)
            g['w'].extend(w / total for _, w in ws)
        g['uv'].extend(uv if uv is not None else [0.0, 0.0] * len(positions))
        g['i'].extend(v + offset for v in indices)

    def grid(self, mat, fn, nu, nv, weights):
        p, n, idx, uv = [], [], [], []
        for j in range(nv + 1):
            for i in range(nu + 1):
                u, v = i / nu, j / nv
                pt = fn(u, v)
                eps = 0.00008
                a = sub(fn(u + eps, v), fn(u - eps, v))
                b = sub(fn(u, v + eps), fn(u, v - eps))
                p.append(pt)
                n.append(cross(a, b))
                uv.extend([u, v])
        for j in range(nv):
            for i in range(nu):
                k = j * (nu + 1) + i
                idx.extend([k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1])
        self.emit(mat, p, n, idx, weights, uv)

    def sphere(self, mat, c, r, weights, nu=28, nv=18, rotation=0.0, texture=0.0):
        co, si = math.cos(rotation), math.sin(rotation)
        def fn(u, v):
            a, b = u * 2 * PI, v * PI
            x, y, z = math.sin(b) * math.cos(a) * r[0], math.cos(b) * r[1], math.sin(b) * math.sin(a) * r[2]
            micro = 1.0 + texture * math.sin(a * 17 + b * 23) * math.sin(b * 37 - a * 11)
            return add(c, [(x * co - y * si) * micro, (x * si + y * co) * micro, z * micro])
        self.grid(mat, fn, nu, nv, weights)

    def torus(self, mat, c, major_r, minor_r, weights, axis='z', nu=24, nv=14):
        def fn(u, v):
            th, ph = u * 2 * PI, v * 2 * PI
            ring = major_r + minor_r * math.cos(ph)
            x0, y0, z0 = ring * math.cos(th), ring * math.sin(th), minor_r * math.sin(ph)
            if axis == 'x':
                return add(c, [z0, x0, y0])
            if axis == 'y':
                return add(c, [x0, z0, y0])
            return add(c, [x0, y0, z0])
        self.grid(mat, fn, nu, nv, weights)

    def lathe(self, mat, sections, weights, nu=44, nv=36, texture=0.0, offset=(0.0, 0.0, 0.0)):
        def sample(t):
            f = max(0.0, min(len(sections) - 1.000001, t * (len(sections) - 1)))
            i = int(f)
            u = f - i
            a, b = sections[max(0, i - 1)], sections[i]
            c, d = sections[i + 1], sections[min(len(sections) - 1, i + 2)]
            return [
                0.5 * ((2 * b[k]) + (-a[k] + c[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * (u ** 3))
                for k in range(4)
            ]
        def fn(u, v):
            y, rx, rz, cz = sample(v)
            a = -u * 2 * PI
            micro = 1.0 + texture * math.sin(a * 21 + y * 29) * math.sin(y * 41 - a * 9)
            return add([math.cos(a) * max(0.001, rx) * micro, y, cz + math.sin(a) * max(0.001, rz) * micro], offset)
        self.grid(mat, fn, nu, nv, weights)

    def tube(self, mat, points, r, weights, nu=12, nv=20, taper=False, squeeze=1.0):
        def curve(t):
            f = max(0.0, min(len(points) - 1.000001, t * (len(points) - 1)))
            i = int(f)
            u = f - i
            a, b = points[max(0, i - 1)], points[i]
            c, d = points[i + 1], points[min(len(points) - 1, i + 2)]
            return [
                0.5 * ((2 * b[k]) + (-a[k] + c[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * (u ** 3))
                for k in range(3)
            ]
        def fn(u, v):
            c = curve(v)
            t = norm(sub(curve(min(1.0, v + 0.001)), curve(max(0.0, v - 0.001))))
            a = norm(cross(t, [0, 0, 1] if abs(t[2]) < 0.9 else [1, 0, 0]))
            b = cross(t, a)
            rad = r * (max(0.015, math.sin(PI * max(0.0, min(1.0, v))) ** 0.35) if taper else (0.72 + 0.28 * math.sin(PI * v)))
            return add(c, add(mul(a, math.cos(u * 2 * PI) * rad), mul(b, math.sin(u * 2 * PI) * rad * squeeze)))
        self.grid(mat, fn, nu, nv, weights)

    def animation(self, name: str, seconds: float, tracks, times_norm=None):
        tn = times_norm if times_norm is not None else [0.0, 0.25, 0.5, 0.75, 1.0]
        times = [float(seconds * k) for k in tn]
        self.animations.append((name, times, tracks))

    def export_glb(self, paths):
        blob = bytearray()
        views = []
        accessors = []

        def accessor(data, typ, component=5126, bounds=False):
            while len(blob) % 4:
                blob.append(0)
            off = len(blob)
            fmt = {5126: 'f', 5123: 'H', 5125: 'I'}[component]
            blob.extend(struct.pack('<' + fmt * len(data), *data))
            views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(blob) - off})
            size = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[typ]
            acc = {'bufferView': len(views) - 1, 'componentType': component, 'count': len(data) // size, 'type': typ}
            if bounds:
                acc.update(
                    min=[min(data[i::size]) for i in range(size)],
                    max=[max(data[i::size]) for i in range(size)],
                )
            accessors.append(acc)
            return len(accessors) - 1

        primitives = []
        for mat, g in sorted(self.groups.items()):
            primitives.append({
                'attributes': {
                    'POSITION': accessor(g['p'], 'VEC3', bounds=True),
                    'NORMAL': accessor(g['n'], 'VEC3'),
                    'TEXCOORD_0': accessor(g['uv'], 'VEC2'),
                    'JOINTS_0': accessor(g['j'], 'VEC4', 5123),
                    'WEIGHTS_0': accessor(g['w'], 'VEC4'),
                },
                'indices': accessor(g['i'], 'SCALAR', 5125),
                'material': mat,
            })

        inv = []
        for p in self.absolute:
            inv.extend([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1])
        ibm = accessor(inv, 'MAT4')

        model_node = len(self.nodes)
        self.nodes.append({'name': f'{self.mesh_name}.Mesh', 'mesh': 0, 'skin': 0})

        gltf_anims = []
        for name, times, tracks in self.animations:
            anim = {'name': name, 'channels': [], 'samplers': []}
            time_acc = accessor(times, 'SCALAR', bounds=True)
            for j, path, vals in tracks:
                flat = [float(v) for item in vals for v in item]
                sampler = len(anim['samplers'])
                anim['samplers'].append({
                    'input': time_acc,
                    'output': accessor(flat, 'VEC4' if path == 'rotation' else 'VEC3'),
                    'interpolation': 'LINEAR',
                })
                anim['channels'].append({'sampler': sampler, 'target': {'node': j, 'path': path}})
            gltf_anims.append(anim)

        doc = {
            'asset': {'version': '2.0', 'generator': f'MOON {self.mesh_name} 3D authoring'},
            'scene': 0,
            'scenes': [{'nodes': [0, model_node]}],
            'nodes': self.nodes,
            'meshes': [{'name': self.mesh_name, 'primitives': primitives}],
            'skins': [{'name': self.rig_name, 'joints': self.joints, 'skeleton': 0, 'inverseBindMatrices': ibm}],
            'animations': gltf_anims,
            'materials': self.materials,
            'buffers': [{'byteLength': len(blob)}],
            'bufferViews': views,
            'accessors': accessors,
        }

        jbytes = json.dumps(doc, separators=(',', ':')).encode()
        jbytes += b' ' * ((-len(jbytes)) % 4)
        blob.extend(b'\x00' * ((-len(blob)) % 4))
        glb = (
            struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jbytes) + 8 + len(blob))
            + struct.pack('<II', len(jbytes), 0x4E4F534A)
            + jbytes
            + struct.pack('<II', len(blob), 0x004E4942)
            + blob
        )
        for out in paths:
            out_path = Path(out)
            out_path.parent.mkdir(parents=True, exist_ok=True)
            out_path.write_bytes(glb)
            print(f'Authored {out_path}: {len(glb) // 1024} KB, {len(self.nodes)} nodes, {len(self.materials)} mats, {len(gltf_anims)} clips')
