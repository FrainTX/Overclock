# OVERCLOCK — листва для деревьев. Blender (Cycles) рисует ветки с листьями сверху,
# получается атлас 2×2 (дуб, берёза, сосна, куст) с прозрачностью: public/models/foliage.png
# Запуск: blender -b -P tools/blender/leaves.py -- <папка вывода>
import bpy, bmesh, math, random, sys, os
import numpy as np
from mathutils import Vector, Matrix

OUT = sys.argv[sys.argv.index('--') + 1]
os.makedirs(OUT, exist_ok=True)
RES = 512


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 64
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = RES
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.92, 0.95, 1.0, 1); bg.inputs[1].default_value = 0.55
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 1.0
    co = bpy.data.objects.new('cam', cam); co.location = (0, 0, 5); sc.collection.objects.link(co); sc.camera = co
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 1.35; sun.angle = math.radians(12)
    so = bpy.data.objects.new('sun', sun); so.rotation_euler = (math.radians(28), math.radians(-18), 0); sc.collection.objects.link(so)
    return sc


def mat_leaf(name, c0, c1, rough=0.55):
    """Лист: цвет между c0 и c1 по случайному числу объекта."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    info = nt.nodes.new('ShaderNodeObjectInfo')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*c0, 1); ramp.color_ramp.elements[1].color = (*c1, 1)
    nt.links.new(info.outputs['Random'], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rough
    p.inputs['Specular IOR Level'].default_value = 0.18   # без белых бликов неба — цвет не бледнеет
    return m


def mat_flat(name, c, rough=0.7):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*c, 1); p.inputs['Roughness'].default_value = rough
    p.inputs['Specular IOR Level'].default_value = 0.25
    return m


def obj(name, me, mat, loc=(0, 0, 0), rot=(0, 0, 0), sc=1.0):
    o = bpy.data.objects.new(name, me)
    if not me.materials: me.materials.append(mat)
    o.location = loc; o.rotation_euler = rot; o.scale = (sc, sc, sc)
    bpy.context.scene.collection.objects.link(o)
    return o


def leaf_mesh(name, width_fn, n=24, fold=0.22, curl=0.12):
    """Лист вдоль +Y длиной 1: три ряда вершин (левый край, жилка, правый край) — сгиб по центральной жилке."""
    bm = bmesh.new(); rows = []
    for i in range(n + 1):
        t = i / n; w = width_fn(t); z = -curl * t * t
        rows.append((bm.verts.new((-w, t, z - fold * w)), bm.verts.new((0, t, z)), bm.verts.new((w, t, z - fold * w))))
    for i in range(n):
        a, b = rows[i], rows[i + 1]
        for j in range(2): bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
    s0 = bm.verts.new((-0.012, -0.12, 0.01)); s1 = bm.verts.new((0.012, -0.12, 0.01))   # черешок
    bm.faces.new((s0, s1, rows[0][2], rows[0][0]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return me


def rib_mesh(name, n=12, w=0.012, curl=0.12):
    """Светлая центральная жилка поверх листа."""
    bm = bmesh.new(); prev = None
    for i in range(n + 1):
        t = i / n * 0.92; ww = w * (1 - t) + 0.002
        a = bm.verts.new((-ww, t, -curl * t * t + 0.004)); b = bm.verts.new((ww, t, -curl * t * t + 0.004))
        if prev: bm.faces.new((prev[0], prev[1], b, a))
        prev = (a, b)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return me


def twig(name, pts, r0, r1, mat, sides=6):
    """Веточка-трубка по точкам."""
    bm = bmesh.new(); rings = []
    for i, p in enumerate(pts):
        p = Vector(p)
        d = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized()
        side = d.cross(Vector((0, 0, 1))).normalized(); up = side.cross(d)
        r = r0 + (r1 - r0) * i / (len(pts) - 1)
        rings.append([bm.verts.new(p + (side * math.cos(a) + up * math.sin(a)) * r) for a in [k * 2 * math.pi / sides for k in range(sides)]])
    for i in range(len(rings) - 1):
        for k in range(sides):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return obj(name, me, mat)


def bez(p0, p1, p2, n=10):
    return [tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2)) for t in [i / n for i in range(n + 1)]]


def broadleaf(seed, width_fn, c0, c1, leaf_len, n_ros, per_ros, spread, twig_c, berries=0, ros_r=0.29, ros_y=0.05):
    """Карта «ветка с листьями»: веточки от низа карты к розеткам, на концах — листья веером."""
    rnd = random.Random(seed)
    lm = mat_leaf('leaf', c0, c1); rm = mat_flat('rib', tuple(min(1, x * 1.3 + 0.05) for x in c1), 0.6)
    bark = mat_flat('twig', twig_c, 0.8)
    rb = rib_mesh('rb')
    stem = bez((0, -0.5, 0.0), (0.03, -0.2, 0.05), (0, 0.12, 0.06), 12)
    twig('stem', stem, 0.011, 0.005, bark); ros = []
    for i in range(n_ros):
        a = rnd.uniform(0, 2 * math.pi); r = ros_r * math.sqrt(rnd.uniform(0.05, 1))
        ros.append((math.cos(a) * r, math.sin(a) * r * 0.85 + ros_y, rnd.uniform(0.05, 0.16)))
    for i, (x, y, z) in enumerate(ros):
        # веточка отходит от ближайшей точки главного стебля ниже розетки
        j = max(1, min(11, int((min(y, 0.1) + 0.5) / 0.62 * 12 * rnd.uniform(0.55, 0.9))))
        b0 = stem[j]
        mid = ((b0[0] + x) * 0.5 + rnd.uniform(-0.04, 0.04), (b0[1] + y) * 0.5 - 0.03, (b0[2] + z) * 0.5)
        twig(f'tw{i}', bez(b0, mid, (x, y, z), 8), 0.0055, 0.0028, bark)
        a0 = math.atan2(y + 0.25, x) - math.pi / 2  # веер смотрит от основания
        for k in range(per_ros):
            ang = a0 + (k - (per_ros - 1) / 2) * spread / max(1, per_ros - 1) + rnd.uniform(-0.2, 0.2)
            s = leaf_len * rnd.uniform(0.75, 1.1)
            rot = (rnd.uniform(-0.35, 0.25), rnd.uniform(-0.3, 0.3), ang)
            loc = (x, y, z + rnd.uniform(-0.03, 0.03))
            obj(f'l{i}_{k}', leaf_mesh(f'lf{i}_{k}', width_fn), lm, loc, rot, s)
            obj(f'r{i}_{k}', rb, rm, loc, rot, s)
    if berries:
        bmat = mat_flat('berry', (0.55, 0.03, 0.04), 0.25)
        for i in range(berries):
            x, y, z = ros[i % len(ros)]
            for j in range(3):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.026, location=(x + rnd.uniform(-0.05, 0.05), y + rnd.uniform(-0.05, 0.05), z + 0.12))
                bpy.context.object.data.materials.append(bmat); bpy.ops.object.shade_smooth()


def pine_card(seed):
    """Лапа сосны сверху: центральная веточка, боковые, хвоинки парами."""
    rnd = random.Random(seed)
    bark = mat_flat('twig', (0.22, 0.12, 0.07), 0.8)
    main = bez((0, -0.5, 0), (0.02, 0, 0.05), (0, 0.44, 0.02), 14)
    twig('main', main, 0.014, 0.006, bark)
    branches = [main]
    for i in range(6):
        t = 0.18 + i * 0.12; side = 1 if i % 2 else -1
        p0 = main[int(t * 14)]
        p2 = (p0[0] + side * rnd.uniform(0.22, 0.32), p0[1] + rnd.uniform(0.12, 0.2), 0.03)
        b = bez(p0, (p0[0] + side * 0.12, p0[1] + 0.03, 0.04), p2, 8)
        twig(f'b{i}', b, 0.008, 0.004, bark); branches.append(b)
    mats = [mat_flat(f'n{k}', (0.035 + 0.008 * k, 0.11 + 0.016 * k, 0.06 + 0.006 * k), 0.5) for k in range(5)]
    bms = [bmesh.new() for _ in mats]
    for b in branches:
        for i in range(len(b) - 1):
            p = Vector(b[i]); d = (Vector(b[i + 1]) - p)
            for _ in range(5):
                q = p + d * rnd.random(); dn = d.normalized()
                for side in (-1, 1):
                    bm = bms[rnd.randrange(len(bms))]
                    v = Matrix.Rotation(side * rnd.uniform(0.55, 1.05), 3, 'Z') @ dn; v.z += rnd.uniform(-0.25, 0.35); v.normalize()
                    L = rnd.uniform(0.07, 0.11); s = v.cross(Vector((0, 0, 1))).normalized() * 0.0045
                    vs = [bm.verts.new(x) for x in (q - s, q + s, q + v * L + s * 0.2, q + v * L - s * 0.2)]
                    bm.faces.new(vs)
    for k, (bm, m) in enumerate(zip(bms, mats)):
        me = bpy.data.meshes.new(f'needles{k}'); bm.to_mesh(me); bm.free(); obj(f'needles{k}', me, m)


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def oak_w(t):
    e = math.sin(math.pi * min(1, t ** 0.85)) * 0.36
    return max(0.0, e * (0.62 + 0.38 * abs(math.cos(math.pi * 4.5 * t)))) + 0.004


def birch_w(t):
    e = 0.40 * math.sin(math.pi * t) ** 0.85 * (1.08 - 0.5 * t)
    return max(0.0, e * (1 + 0.07 * ((t * 22) % 1))) + 0.003


def bush_w(t):
    return 0.33 * math.sin(math.pi * t) ** 0.8 + 0.003


jobs = {
    'oak': lambda: broadleaf(11, oak_w, (0.06, 0.16, 0.025), (0.14, 0.27, 0.04), 0.2, 9, 6, 2.6, (0.25, 0.16, 0.09)),
    'birch': lambda: broadleaf(23, birch_w, (0.16, 0.32, 0.04), (0.3, 0.45, 0.07), 0.12, 13, 6, 2.2, (0.3, 0.24, 0.18)),
    'pine': lambda: pine_card(5),
    'bush': lambda: broadleaf(41, bush_w, (0.07, 0.19, 0.04), (0.15, 0.31, 0.06), 0.16, 15, 7, 2.9, (0.22, 0.15, 0.09), berries=6, ros_r=0.36, ros_y=-0.04),
}
only = sys.argv[sys.argv.index('--') + 2:] or list(jobs)
for name in only:
    reset(); jobs[name](); render(os.path.join(OUT, f'leaf-{name}.png')); print('LEAF', name)


def load(p):
    im = bpy.data.images.load(p); a = np.array(im.pixels[:], dtype=np.float32).reshape(RES, RES, 4); bpy.data.images.remove(im); return a


def bleed(a, it=24):
    """Цвет листьев растягивается в прозрачные места — на дальних мипах нет тёмной каймы."""
    m = a[..., 3] > 0.5
    rgb = np.where(m[..., None], a[..., :3], 0); w = m.astype(np.float32)
    for _ in range(it):
        acc = np.zeros_like(rgb); cnt = np.zeros_like(w)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            acc += np.roll(np.roll(rgb * w[..., None], dy, 0), dx, 1); cnt += np.roll(np.roll(w, dy, 0), dx, 1)
        fill = (cnt > 0) & (w == 0)
        rgb[fill] = acc[fill] / cnt[fill][:, None]; w[fill] = 1
    rgb[w == 0] = a[..., :3][m].mean(0) if m.any() else 0
    out = a.copy(); out[..., :3] = np.where(m[..., None], a[..., :3], rgb); return out


if all(os.path.exists(os.path.join(OUT, f'leaf-{n}.png')) for n in jobs):
    atlas = np.zeros((RES * 2, RES * 2, 4), np.float32)
    # картинка в Blender хранится снизу вверх: дуб — левый низ атласа (uv 0..0.5)
    for (name, x, y) in (('oak', 0, 0), ('birch', 1, 0), ('pine', 0, 1), ('bush', 1, 1)):
        atlas[y * RES:(y + 1) * RES, x * RES:(x + 1) * RES] = bleed(load(os.path.join(OUT, f'leaf-{name}.png')))
    img = bpy.data.images.new('foliage', RES * 2, RES * 2, alpha=True)
    img.pixels[:] = atlas.ravel(); img.filepath_raw = os.path.join(OUT, 'foliage.png'); img.file_format = 'PNG'; img.save()
    print('ATLAS OK')
    # превью для проверки глазами: атлас поверх серого фона
    pv = atlas.copy(); a = pv[..., 3:4]; pv[..., :3] = pv[..., :3] * a + 0.5 * (1 - a); pv[..., 3] = 1
    img2 = bpy.data.images.new('pv', RES * 2, RES * 2, alpha=True); img2.pixels[:] = pv.ravel()
    img2.filepath_raw = os.path.join(OUT, 'foliage-preview.png'); img2.file_format = 'PNG'; img2.save()
