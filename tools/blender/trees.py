# OVERCLOCK — деревья в Blender: ветвистый ствол (трубки с корневым наплывом) + карточки листвы из атласа foliage.png.
# Дуб, берёза, сосна, куст — по 3 варианта. Пишет:
#   public/models/trees.bin   — сетки для игры (позиции, нормали, uv, цвет, индексы; кора и листва отдельно)
#   art/trees/<вид>.blend     — сцены для просмотра/правки в Blender
#   art/trees/view-<вид>-<сторона>.png — проверка с 4 сторон (Cycles)
# Запуск: blender -b -P tools/blender/trees.py -- <art/trees> <public/models> [render]
import bpy, bmesh, math, random, sys, os, json, struct
import numpy as np
from mathutils import Vector, Matrix, noise

args = sys.argv[sys.argv.index('--') + 1:]
ART, PUB = args[0], args[1]
DO_RENDER = 'render' in args
os.makedirs(PUB, exist_ok=True)
UP = Vector((0, 0, 1))

# ячейки атласа (u0, v0) — размер 0.5; v снизу вверх
CELL = {'oak': (0, 0), 'birch': (0.5, 0), 'pine': (0, 0.5), 'bush': (0.5, 0.5)}


def frame(d):
    a = Vector((1, 0, 0)) if abs(d.x) < 0.9 else Vector((0, 1, 0))
    u = d.cross(a).normalized(); v = d.cross(u).normalized(); return u, v


class Tree:
    def __init__(s, sp, seed):
        s.sp, s.rnd = sp, random.Random(seed)
        s.bp, s.bn, s.bc, s.bi = [], [], [], []      # кора: позиции, нормали, цвет, индексы
        s.lp, s.ln, s.lu, s.lc, s.li = [], [], [], [], []
        s.cards = []                                   # (точка, направление ветки, размер)
        s.seed = seed

    # ── ветка: путь, трубка, дети ──
    def branch(s, start, d, length, radius, lvl, P, parent_t=0.0):
        L = P['levels'][lvl]; rnd = s.rnd
        seg = L['seg']; pts, rad = [start.copy()], []
        d = d.normalized(); p = start.copy()
        for i in range(seg):
            t = (i + 1) / seg
            w = Vector((noise.noise(p * 1.7 + Vector((s.seed, lvl, 0))), noise.noise(p * 1.7 + Vector((0, s.seed, lvl))), 0)) * L['wob']
            d = (d + w * (1.0 / seg) * 3 + Vector((0, 0, -L['grav'] + L.get('up', 0))) * (1.0 / seg) * 2).normalized()
            p = p + d * (length / seg); pts.append(p.copy())
        for i in range(seg + 1):
            t = i / seg; rad.append(max(0.004, radius * (1 - t * (1 - L.get('tip', 0.25)))))
        if L.get('geo', True): s.tube(pts, rad, L['sides'], lvl, P)   # тонкие веточки нарисованы на карточках — сетка не нужна
        # дети
        if lvl + 1 < len(P['levels']):
            C = P['levels'][lvl + 1]; phi = rnd.uniform(0, 6.28)
            for k in range(C['n']):
                t = C['t'][0] + (C['t'][1] - C['t'][0]) * (k + rnd.uniform(0.2, 0.8)) / C['n']
                phi += math.radians(137.5) + rnd.uniform(-0.3, 0.3)
                i = min(seg - 1, int(t * seg)); f = t * seg - i
                q = pts[i].lerp(pts[i + 1], f); pd = (pts[i + 1] - pts[i]).normalized()
                u, v = frame(pd); a = math.radians(rnd.uniform(*C['ang']))
                cd = (pd * math.cos(a) + (u * math.cos(phi) + v * math.sin(phi)) * math.sin(a)).normalized()
                ln = length * rnd.uniform(*C['len']) * (1 - C.get('shape', 0) * t)
                r0 = rad[i] * C['rad']
                s.branch(q, cd, ln, r0, lvl + 1, P, t)
        # листва на ветке
        lv = P['leaf'].get(lvl)
        if lv:
            for k in range(lv['n']):
                t = lv['t'][0] + (lv['t'][1] - lv['t'][0]) * (k + rnd.random()) / lv['n']
                i = min(seg - 1, int(t * seg)); f = t * seg - i
                q = pts[i].lerp(pts[i + 1], f); pd = (pts[i + 1] - pts[i]).normalized()
                s.cards.append((q, pd, P['card'] * rnd.uniform(0.8, 1.15)))

    def tube(s, pts, rad, sides, lvl, P):
        base = len(s.bp); n = len(pts); prev_u = None
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
            if prev_u is None: u, v = frame(d)
            else:  # перенос рамки вдоль пути — трубка не перекручивается
                u = (prev_u - d * prev_u.dot(d)).normalized(); v = d.cross(u)
            prev_u = u
            for k in range(sides + 1):
                a = k / sides * 2 * math.pi; nv = u * math.cos(a) + v * math.sin(a)
                r = rad[i]
                h = p.z
                if lvl == 0:  # корневой наплыв и рёбра у основания
                    fl = math.exp(-h * 3.2) * P.get('flare', 0.5)
                    r *= 1 + fl * (0.75 + 0.25 * math.cos(a * 5 + s.seed))
                s.bp.append(p + nv * r); s.bn.append(nv)
                s.bc.append(P['bark'](s, p, a, lvl, i / (n - 1)))
        for i in range(n - 1):
            for k in range(sides):
                a = base + i * (sides + 1) + k; b = a + sides + 1
                s.bi += [a, a + 1, b, a + 1, b + 1, b]   # обход против часовой снаружи — грани смотрят наружу

    # ── карточки листвы ──
    def leaves(s, P):
        cu, cv = CELL[P['cell']]
        pts = [c[0] for c in s.cards]
        cen = sum(pts, Vector()) / len(pts); R = max((p - cen).length for p in pts) + 1e-3
        rnd = s.rnd
        for q, bd, sz in s.cards:
            out = (q - cen); out.z *= 0.7; out = out.normalized() if out.length > 1e-4 else UP.copy()
            if P['cell'] == 'pine':
                y = (bd + out * 0.3).normalized(); y.z = min(y.z, 0.25); y.normalize()
                nrm = (UP - y * y.dot(UP)).normalized()
                nrm = (Matrix.Rotation(rnd.uniform(-0.35, 0.35), 3, y) @ nrm)
            else:
                y = (bd * 0.6 + out * 0.6 + Vector((rnd.uniform(-.4, .4), rnd.uniform(-.4, .4), rnd.uniform(-.1, .4)))).normalized()
                u, v = frame(y); ph = rnd.uniform(0, 6.28); nrm = (u * math.cos(ph) + v * math.sin(ph))
                if nrm.dot(out + UP * 0.4) < 0: nrm = -nrm
            x = y.cross(nrm).normalized()
            if rnd.random() < 0.5: x = -x            # зеркальная карточка — больше разнообразия
            fold = rnd.uniform(0.12, 0.3)
            # 6 вершин: низ, середина (сгиб вдоль оси Y карты), верх
            c0 = q - y * sz * 0.12
            P6 = [c0 - x * sz * 0.5 + nrm * sz * fold * 0.5, c0, c0 + x * sz * 0.5 + nrm * sz * fold * 0.5]
            P6 += [p + y * sz for p in P6]
            UV = [(0, 0), (0.5, 0), (1, 0), (0, 1), (0.5, 1), (1, 1)]
            # нормаль: смесь нормали карты и направления от центра кроны — крона светится объёмно
            sh = min(1.0, (q - cen).length / R)
            ao = P.get('ao', 0.5) + (1 - P.get('ao', 0.5)) * sh ** 0.8
            tint = rnd.uniform(0.86, 1.08)
            col = (ao * tint * rnd.uniform(0.95, 1.05), ao * tint, ao * tint * rnd.uniform(0.9, 1.04))
            base = len(s.lp)
            for p, (a, b) in zip(P6, UV):
                o = (p - cen); o.z = o.z * 0.6 + R * 0.25; o.normalize()
                s.lp.append(p); s.ln.append((nrm * 0.35 + o * 0.65).normalized())
                s.lu.append((cu + 0.002 + a * 0.496, cv + 0.002 + b * 0.496)); s.lc.append(col)
            for a, b, c in ((0, 3, 1), (1, 3, 4), (1, 4, 2), (2, 4, 5)):
                s.li += [base + a, base + b, base + c]

    def build(s, P):
        s.branch(Vector((0, 0, -0.15)), Vector((0, 0, 1)), P['height'], P['radius'], 0, P)
        s.leaves(P); return s


# ── цвета коры ──
def bark_oak(t, p, a, lvl, f):
    n = noise.noise(Vector((math.cos(a) * 3, math.sin(a) * 3, p.z * 6 + t.seed)))
    k = 0.8 + 0.25 * n - (0.12 if lvl == 0 and p.z < 0.4 else 0)
    return (0.30 * k, 0.215 * k, 0.15 * k)


def bark_birch(t, p, a, lvl, f):
    if lvl == 0 and p.z < 0.55:   # тёмный низ ствола
        k = 0.22 + 0.25 * max(0, noise.noise(Vector((a * 2, p.z * 10, t.seed))))
        return (k, k * 0.97, k * 0.93)
    if lvl >= 2: return (0.33, 0.26, 0.21)
    m = noise.noise(Vector((math.cos(a) * 1.5, math.sin(a) * 1.5, p.z * 9 + t.seed)))
    if m > 0.35: return (0.11, 0.1, 0.1)      # чечевички
    k = 0.86 + 0.1 * m
    return (k, k * 0.98, k * 0.93)


def bark_pine(t, p, a, lvl, f):
    n = noise.noise(Vector((math.cos(a) * 3, math.sin(a) * 3, p.z * 5 + t.seed)))
    if lvl == 0 and p.z > 2.4:   # «медная» кора наверху
        return (0.55 + 0.1 * n, 0.3 + 0.05 * n, 0.17)
    k = 0.75 + 0.2 * n
    return (0.32 * k, 0.22 * k, 0.16 * k)


def bark_bush(t, p, a, lvl, f):
    return (0.24, 0.17, 0.12)


SPECIES = {
    'oak': dict(cell='oak', height=2.3, radius=0.3, flare=0.6, card=0.95, bark=bark_oak, levels=[
        dict(seg=8, sides=10, wob=0.35, grav=-0.05, tip=0.55),
        dict(n=4, t=(0.62, 1.0), ang=(24, 48), len=(0.78, 0.98), rad=0.66, seg=6, sides=7, wob=0.45, grav=-0.02, tip=0.35),
        dict(n=6, t=(0.25, 1.0), ang=(38, 66), len=(0.48, 0.66), shape=0.4, rad=0.55, seg=4, sides=5, wob=0.4, grav=0.16, tip=0.3),
        dict(n=4, t=(0.3, 1.0), ang=(35, 55), len=(0.38, 0.52), shape=0.3, rad=0.55, seg=2, sides=3, wob=0.3, grav=0.1, tip=0.3, geo=False),
    ], leaf={2: dict(n=2, t=(0.45, 1.0)), 3: dict(n=2, t=(0.2, 1.0))}),
    'birch': dict(cell='birch', height=4.4, radius=0.17, flare=0.35, card=0.8, bark=bark_birch, levels=[
        dict(seg=12, sides=8, wob=0.12, grav=-0.05, tip=0.2),
        dict(n=10, t=(0.36, 0.96), ang=(28, 48), len=(0.34, 0.46), shape=0.55, rad=0.42, seg=5, sides=5, wob=0.35, grav=0.14, tip=0.3),
        dict(n=5, t=(0.2, 1.0), ang=(28, 48), len=(0.5, 0.72), rad=0.5, seg=3, sides=3, wob=0.3, grav=0.6, tip=0.3),
    ], leaf={1: dict(n=3, t=(0.45, 1.0)), 2: dict(n=3, t=(0.2, 1.0))}),
    'pine': dict(cell='pine', height=5.8, radius=0.24, flare=0.45, card=1.0, bark=bark_pine, levels=[
        dict(seg=12, sides=8, wob=0.05, grav=-0.05, tip=0.1),
        dict(n=36, t=(0.16, 0.985), ang=(74, 100), len=(0.4, 0.48), shape=0.88, rad=0.34, seg=4, sides=4, wob=0.25, grav=0.16, up=0.06, tip=0.3),
        dict(n=5, t=(0.2, 0.95), ang=(40, 62), len=(0.38, 0.5), rad=0.5, seg=2, sides=3, wob=0.25, grav=0.06, tip=0.4, geo=False),
    ], leaf={0: dict(n=4, t=(0.82, 1.0)), 1: dict(n=5, t=(0.12, 1.0)), 2: dict(n=2, t=(0.3, 1.0))}),
    'bush': dict(cell='bush', ao=0.74, height=0.22, radius=0.05, flare=0.2, card=0.7, bark=bark_bush, levels=[
        dict(seg=2, sides=4, wob=0.2, grav=0, tip=0.7),
        dict(n=7, t=(0.15, 1.0), ang=(18, 52), len=(1.5, 2.1), rad=0.75, seg=2, sides=3, wob=0.5, grav=0.06, tip=0.3),
        dict(n=3, t=(0.35, 1.0), ang=(35, 55), len=(0.4, 0.55), rad=0.5, seg=2, sides=3, wob=0.3, grav=0.1, tip=0.4, geo=False),
    ], leaf={1: dict(n=3, t=(0.35, 1.0)), 2: dict(n=2, t=(0.2, 1.0))}),
}

SEEDS = {'oak': [3, 17, 29], 'birch': [5, 12, 44], 'pine': [7, 21, 33], 'bush': [9, 14, 27]}

# ── запись trees.bin: [u32 длина JSON][JSON][данные, выровненные по 4] ──
blobs, header, off = [], {}, 0
def put(arr):
    global off
    b = arr.tobytes(); pad = (-len(b)) % 4; blobs.append(b + b'\0' * pad)
    o = off; off += len(b) + pad; return o


def to_game(v):  # Blender Z-вверх → игра Y-вверх
    return (v[0], v[2], -v[1])


trees = {}
for sp, P in SPECIES.items():
    header[sp] = []
    for seed in SEEDS[sp]:
        t = Tree(sp, seed).build(P); trees.setdefault(sp, []).append(t)
        pos = np.array([to_game(p) for p in t.bp + t.lp], np.float32)
        nrm = np.array([to_game(n) for n in t.bn + t.ln], np.float32)
        nrm8 = np.clip(np.round(nrm * 127), -127, 127).astype(np.int8)
        nrm8 = np.concatenate([nrm8, np.zeros((len(nrm8), 1), np.int8)], 1)      # xyz + 0 (выравнивание)
        uv = np.array([(0.0, 0.0)] * len(t.bp) + t.lu, np.float32)
        uv16 = np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)
        col = np.array(t.bc + t.lc, np.float32)
        col8 = np.concatenate([np.clip(np.round(col * 255), 0, 255), np.full((len(col), 1), 255)], 1).astype(np.uint8)
        idx = np.array(t.bi + [i + len(t.bp) for i in t.li], np.uint32)
        big = len(pos) > 65535
        idx = idx.astype(np.uint32 if big else np.uint16)
        e = dict(v=len(pos), bark=len(t.bi), leaf=len(t.li), i32=big,
                 pos=put(pos), nrm=put(nrm8), uv=put(uv16), col=put(col8), idx=put(idx),
                 h=float(pos[:, 1].max()), r=float(np.sqrt((pos[:, [0, 2]] ** 2).sum(1)).max()))
        header[sp].append(e)
        print(flush=True, *[f'TREE {sp} seed={seed} verts={len(pos)} tris={(len(t.bi) + len(t.li)) // 3} (кора {len(t.bi) // 3}, листва {len(t.li) // 3}) h={e["h"]:.2f} r={e["r"]:.2f}'])
hj = json.dumps(header).encode(); hj += b' ' * ((-len(hj)) % 4)
with open(os.path.join(PUB, 'trees.bin'), 'wb') as f:
    f.write(struct.pack('<I', len(hj))); f.write(hj)
    for b in blobs: f.write(b)
print('BIN', os.path.getsize(os.path.join(PUB, 'trees.bin')), flush=True)


# ── сцены .blend и проверка с 4 сторон ──
def scene_setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 960, 640
    sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.68, 0.85, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.2; sun.angle = math.radians(3)
    so = bpy.data.objects.new('sun', sun); so.rotation_euler = (math.radians(40), 0, math.radians(35)); sc.collection.objects.link(so)
    gm = bpy.data.meshes.new('ground'); gm.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
    g = bpy.data.objects.new('ground', gm); sc.collection.objects.link(g)
    m = bpy.data.materials.new('ground'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.2, 0.28, 0.12, 1); gm.materials.append(m)
    return sc


def materials():
    img = bpy.data.images.load(os.path.join(PUB, 'foliage.png'))
    bark = bpy.data.materials.new('bark'); bark.use_nodes = True; nt = bark.node_tree
    ca = nt.nodes.new('ShaderNodeAttribute'); ca.attribute_name = 'col'
    nt.links.new(ca.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.85
    leaf = bpy.data.materials.new('leaf'); leaf.use_nodes = True; nt = leaf.node_tree; pb = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Linear'
    ca = nt.nodes.new('ShaderNodeAttribute'); ca.attribute_name = 'col'
    mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1
    nt.links.new(tx.outputs['Color'], mul.inputs[6]); nt.links.new(ca.outputs['Color'], mul.inputs[7])
    nt.links.new(mul.outputs[2], pb.inputs['Base Color']); nt.links.new(tx.outputs['Alpha'], pb.inputs['Alpha'])
    pb.inputs['Roughness'].default_value = 0.6
    return bark, leaf


def make_obj(name, t, bark, leaf, loc):
    V = [tuple(p) for p in t.bp + t.lp]; nb = len(t.bp)
    I = t.bi + [i + nb for i in t.li]
    F = [tuple(I[i:i + 3]) for i in range(0, len(I), 3)]
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.update()
    me.materials.append(bark); me.materials.append(leaf)
    nbf = len(t.bi) // 3
    for i, p in enumerate(me.polygons): p.material_index = 0 if i < nbf else 1; p.use_smooth = True
    uvl = me.uv_layers.new(name='uv'); colr = me.color_attributes.new('col', 'BYTE_COLOR', 'CORNER')
    UV = [(0, 0)] * nb + t.lu; C = t.bc + t.lc
    for li, l in enumerate(me.loops):
        uvl.data[li].uv = UV[l.vertex_index]; c = C[l.vertex_index]; colr.data[li].color = (c[0], c[1], c[2], 1)
    me.normals_split_custom_set_from_vertices([tuple(n) for n in t.bn + t.ln])
    o = bpy.data.objects.new(name, me); o.location = loc; bpy.context.scene.collection.objects.link(o); return o


if DO_RENDER:
    for sp, ts in trees.items():
        sc = scene_setup(); bark, leaf = materials()
        gap = {'oak': 5.5, 'birch': 4.2, 'pine': 4.6, 'bush': 1.8}[sp]
        for i, t in enumerate(ts): make_obj(f'{sp}{i}', t, bark, leaf, ((i - 1) * gap, 0, 0))
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.abspath(ART), f'{sp}.blend'))
        h = max(e['h'] for e in header[sp])
        cam = bpy.data.cameras.new('cam'); cam.lens = 50
        co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
        dist = max(gap * 3.2, h * 2.6)
        for k, side in enumerate(['front', 'right', 'back', 'left']):
            a = k * math.pi / 2
            co.location = (math.sin(a) * dist, -math.cos(a) * dist, h * 0.55)
            d = Vector((0, 0, h * 0.45)) - co.location; co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
            so = bpy.data.objects['sun']; so.rotation_euler = (math.radians(50), 0, a - math.radians(35))
            sc.render.filepath = os.path.join(ART, f'view-{sp}-{side}.png'); bpy.ops.render.render(write_still=True)
            print('VIEW', sp, side)
