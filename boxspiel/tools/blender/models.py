"""Sculpts the round landmarks, plants and pickups of Rampage Island.

Run from the boxspiel folder:
  blender -b --factory-startup -P tools/blender/models.py
Writes js/royale/sculpts.js. Axes are those of the game: y up, front is +z.
"""
import base64, math, os, sys
import bmesh, bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'js', 'royale', 'sculpts.js')
INK, WHITE, CREAM = 0x1b1f3b, 0xffffff, 0xfff0d2
RED, YELLOW, TEAL, PURPLE, PINK, CORAL = 0xf63c52, 0xffcf3d, 0x2fd3c6, 0x9364dc, 0xff84ad, 0xff7a4d
GOLD, BONE, CRUST = 0xffb42e, 0xfff0d2, 0xe39a4e
TONE = -1  # colour is chosen by the game
TAU = math.tau
models, parts = {}, None


def model(name):
    def run(make):
        global parts
        parts = models[name] = []
        make()
        return make
    return run


def matrix(pos=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0)):
    return Matrix.Translation(pos) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1))


def new(bm):
    me = bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); return ob


def baked(ob):
    """Mesh with all modifiers applied; the object itself is removed."""
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob); return me


def put(color, me, line=2.2, hard=None):
    """hard: angle in degrees above which an edge stays crisp."""
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces: f.smooth = True
    if hard: bmesh.ops.split_edges(bm, edges=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(hard)])
    bm.normal_update(); bm.verts.index_update()
    parts.append((color, line, [tuple(v.co) for v in bm.verts], [tuple(v.normal) for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces]))
    bm.free()


def sphere(bm, pos, scale, rot=(0, 0, 0), u=20, v=13):
    s = scale if isinstance(scale, tuple) else (scale,) * 3
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1, matrix=matrix(pos, s, rot) @ Matrix.Rotation(math.pi / 2, 4, 'X'))


def ball(color, pos, scale, line=2, rot=(0, 0, 0), u=18, v=11):
    bm = bmesh.new(); sphere(bm, pos, scale, rot, u, v); put(color, baked(new(bm)), line)


def both(make):
    for s in (-1, 1): make(s)


def blob(color, balls, voxel=.12, smooth=8, tris=1400, cut=(), line=2.8, extra=None):
    """Several balls melted into one soft body. cut: balls that are carved out."""
    bm = bmesh.new()
    for b in balls: sphere(bm, *b, u=28, v=18)
    if extra: extra(bm)
    ob = new(bm); m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    m = ob.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = smooth
    if cut:
        c = bmesh.new()
        for b in cut: sphere(c, *b, u=24, v=16)
        tool = new(c); m = tool.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel * .8
        me = baked(ob); ob = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(ob); m = ob.modifiers.new('c', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = tool; m.solver = 'EXACT'
        m = ob.modifiers.new('r2', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel * .8
        m = ob.modifiers.new('s2', 'SMOOTH'); m.factor = .5; m.iterations = 3
    me = baked(ob); ob = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(ob)
    n = sum(len(p.vertices) - 2 for p in me.polygons)
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / max(1, n))
    if not n: raise ValueError('empty blob')
    put(color, baked(ob), line)
    if cut: bpy.data.objects.remove(tool)


def grid(color, f, nu, nv, line=2, wrap_u=False, wrap_v=False, hard=None, thick=0):
    bm = bmesh.new(); vs = [[bm.verts.new(f(i / nu, j / nv)) for j in range(nv + (not wrap_v))] for i in range(nu + (not wrap_u))]
    for i in range(nu):
        for j in range(nv):
            a, b = vs[i], vs[(i + 1) % len(vs)]
            q = [a[j], b[j], b[(j + 1) % len(b)], a[(j + 1) % len(a)]]
            try: bm.faces.new(q)
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    ob = new(bm)
    if thick: m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = thick; m.offset = 0
    put(color, baked(ob), line, hard)


def soften(profile, r=.12, n=3):
    """Rounds the corners of an open (radius, height) outline."""
    out = [profile[0]]
    for a, b, c in zip(profile, profile[1:], profile[2:]):
        a, b, c = map(Vector, (a, b, c)); p, q = a - b, c - b; k = min(r, p.length * .48, q.length * .48)
        s, e = b + p.normalized() * k, b + q.normalized() * k
        for i in range(n + 1): t = i / n; out.append(tuple(s * (1 - t) ** 2 + b * 2 * t * (1 - t) + e * t * t))
    return out + [profile[-1]]


def lathe(color, profile, n=24, line=2.4, r=.12, pos=(0, 0, 0), rot=(0, 0, 0), wave=None, scale=(1, 1, 1), hard=None):
    """Turns an outline around the y axis. wave(angle, t) shifts radius and height."""
    pr = soften(profile, r) if r else profile; m = matrix(pos, scale, rot)
    def f(u, v):
        x, y = pr[round(v * (len(pr) - 1))]; a = u * TAU
        if wave: d = wave(a, v); x += d[0]; y += d[1]
        return m @ Vector((math.cos(a) * x, y, math.sin(a) * x))
    grid(color, f, n, len(pr) - 1, line, wrap_u=True, hard=hard)


def tube(color, pts, radii, line=2, n=10, steps=6, flat=1):
    """Soft worm through pts with round ends."""
    P = [Vector(p) for p in pts]; R = radii if isinstance(radii, (list, tuple)) else [radii] * len(P); C, Q = [], []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        k = steps if len(P) > 2 else 1
        for s in range(k):
            t = s / k; C.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)); Q.append(R[i] + (R[i + 1] - R[i]) * t)
    C.append(P[-1]); Q.append(R[-1])
    head = (C[0] - C[1]).normalized(); tail = (C[-1] - C[-2]).normalized(); rows = []
    for a in (0, 30, 60): rows.append((C[0] + head * Q[0] * math.cos(math.radians(a)), Q[0] * math.sin(math.radians(a)) + 1e-3))
    rows += list(zip(C, Q))
    for a in (60, 30, 0): rows.append((C[-1] + tail * Q[-1] * math.cos(math.radians(a)), Q[-1] * math.sin(math.radians(a)) + 1e-3))
    up = Vector((0, 1, 0)) if abs(head.y) < .9 else Vector((1, 0, 0)); frames = []
    for i in range(len(rows)):
        d = (rows[min(i + 1, len(rows) - 1)][0] - rows[max(0, i - 1)][0]).normalized(); side = d.cross(up).normalized(); up = side.cross(d).normalized(); frames.append((side, up.copy()))
    def f(u, v):
        i = round(v * (len(rows) - 1)); c, r = rows[i]; s, w = frames[i]; a = u * TAU; return c + s * math.cos(a) * r + w * math.sin(a) * r * flat
    grid(color, f, n, len(rows) - 1, line, wrap_u=True)


def box(color, pos, size, r=.15, line=2.2, rot=(0, 0, 0), seg=3, taper=None):
    """Box with generously rounded edges. taper: scale of the top in x and z."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        if taper and v.co.y > 0: v.co.x *= taper[0]; v.co.z *= taper[1]
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    ob = new(bm); m = ob.modifiers.new('b', 'BEVEL'); m.width = min(r, min(size) * .49); m.segments = seg; m.limit_method = 'NONE'
    me = baked(ob); me.transform(matrix(pos, rot=rot)); put(color, me, line)


def slab(color, outline, depth, r, pos=(0, 0, 0), rot=(0, 0, 0), line=2.2, seg=2):
    """Flat outline in x/y, thick along z, rounded edges."""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, y, -depth / 2)) for x, y in outline])
    e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, depth))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = new(bm); m = ob.modifiers.new('b', 'BEVEL'); m.width = r; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(35)
    me = baked(ob); me.transform(matrix(pos, rot=rot)); put(color, me, line, 50)


def ring(color, pos, R, r, line=2, rot=(0, 0, 0), n=26, k=8, scale=(1, 1, 1)):
    m = matrix(pos, scale, rot); grid(color, lambda u, v: m @ Vector((math.cos(u * TAU) * (R + r * math.cos(v * TAU)), r * math.sin(v * TAU), math.sin(u * TAU) * (R + r * math.cos(v * TAU)))), n, k, line, True, True)


def paw(color, pos, s, rot=(0, 0, 0), thick=.25, line=0):
    m = matrix(pos, (s, s, s), rot)
    for x, y, a, b in ((0, -.18, .42, .34), (-.46, .22, .15, .2), (-.17, .46, .15, .2), (.17, .46, .15, .2), (.46, .22, .15, .2)):
        ball(color, tuple(m @ Vector((x, y, 0))), (a * s, b * s, thick * s), line, rot, 12, 8)


def eye(s, x, y, z, r, turn=.25, look=0, angry=True, brow=INK):
    ball(WHITE, (s * x, y, z), (r * .82, r, r * .55), 1.8, (0, s * turn, 0))
    d = Vector((math.sin(turn) * s, 0, math.cos(turn))); c = Vector((s * x, y, z)) + d * r * .42
    ball(INK, (c.x - s * r * .12, c.y + look, c.z), (r * .42, r * .58, r * .25), 0, (0, s * turn, 0), 14, 9)
    ball(WHITE, (c.x - s * r * .2 + .1 * r, c.y + look + r * .25, c.z + r * .2), (r * .14, r * .17, r * .08), 0, u=8, v=6)
    if angry: tube(brow, [(s * (x - r * .75), y + r * .78, z + r * .5), (s * x, y + r * 1.08, z + r * .5), (s * (x + r * .85), y + r * 1.3, z + r * .15)], [r * .17, r * .21, r * .13], 0, 8, 3)


# --- Landmarks -------------------------------------------------------------
@model('duck')
def _():
    blob(YELLOW, [((0, 1.65, -.2), (2.7, 1.75, 3.1)), ((0, 1.9, 1.35), (2.1, 1.65, 1.75)), ((0, 3.1, 1.2), (1.25, 1.1, 1.2)), ((0, 4.6, 1.35), (1.72, 1.6, 1.6)), ((0, 2.75, -2.9), (.95, .75, 1.1), (.5, 0, 0)), ((0, 3.55, -3.5), (.42, .5, .5))], .13, 12, 2200)
    for s in (-1, 1):
        blob(0xffb92e, [((s * 2.5, 2.05, .3), (.55, 1.05, 1.35)), ((s * 2.62, 2.3, -1), (.42, .6, 1.2), (.25, 0, 0)), ((s * 2.6, 1.7, -1.1), (.42, .5, 1.15), (.15, 0, 0)), ((s * 2.5, 1.2, -.9), (.4, .42, .9))], .1, 4, 420, line=2.2)
        eye(s, .74, 4.92, 2.55, .56)
        ball(PINK, (s * 1.28, 4.2, 2.3), (.26, .17, .1), 0, (0, s * .75, 0), 12, 8)
        ball(0xd9541f, (s * .24, 4.53, 3.55), (.07, .05, .06), 0, u=8, v=6)
    blob(CORAL, [((0, 4.28, 2.95), (1.02, .3, .8)), ((0, 4.42, 3.5), (.7, .2, .45), (-.25, 0, 0)), ((0, 4.5, 2.8), (.5, .3, .5))], .07, 5, 420, line=2.2)
    ball(0xe0562f, (0, 3.93, 2.85), (.72, .2, .68), 2, (.12, 0, 0))
    lathe(RED, [(1.28, -.2), (1.42, -.2), (1.4, .2), (1.2, .2), (1.28, -.2)], 26, 2, .06, (0, 5.72, 1.35), (-.12, 0, 0), scale=(1, 1, .96))
    ball(RED, (0, 5.62, -.08), (.3, .26, .24), 1.8)
    for s in (-1, 1): tube(RED, [(s * .1, 5.6, -.15), (s * .5, 5.25, -.75), (s * .55, 4.9, -1.5)], [.12, .24, .2], 1.8, 8, 4, .45)
    ring(PURPLE, (0, 2.85, 1.5), 1.62, .14, 1.8, (.5, 0, 0), scale=(1, 1, .95))
    lathe(GOLD, [(0, -.12), (.62, -.12), (.62, .12), (0, .12)], 22, 2, .1, (0, 2.0, 3.22), (1.35, 0, 0)); paw(0xb5671a, (0, 2.0, 3.36), .5, (-.2, 0, 0), .12)


@model('skull')
def _():
    blob(BONE, [((0, 3, -.5), (2.15, 1.75, 2.2)), *[((s * 1.5, 2.05, .95), (.75, .62, .85)) for s in (-1, 1)], ((0, 1.85, 1.6), (1.1, .85, 1.45)), *[((s * .9, 3.45, 1.15), (.85, .42, .6), (0, 0, s * .2)) for s in (-1, 1)]], .1, 6, 2400,
         cut=[*[((s * .98, 2.72, 1.75), (.66, .7, .8), (0, 0, s * -.25)) for s in (-1, 1)], *[((s * .27, 2.12, 3.0), (.19, .36, .35), (0, 0, s * -.3)) for s in (-1, 1)]])
    for s in (-1, 1):
        ball(INK, (s * .95, 2.7, 1.12), (.74, .76, .72), 0); ball(0xff4a3d, (s * .93, 2.68, 1.72), (.24, .27, .16), 0); ball(0xffe08a, (s * .88, 2.76, 1.86), (.09, .1, .05), 0, u=8, v=6)
        ball(INK, (s * .27, 2.1, 2.72), (.2, .32, .2), 0, u=12, v=8)
        tube(0xffdfa6, [(s * 1.55, 4.0, -.5), (s * 2.35, 4.35, -.45), (s * 2.75, 5.0, -.1), (s * 2.6, 5.7, .45)], [.5, .42, .29, .1], 2.4, 12, 5)
        for t in (.35, .62): c = Vector((s * (1.95 + t), 4.05 + t * .75, -.45 + t * .2)); ring(0xe0b777, tuple(c), .42 - t * .12, .07, 0, (0, 0, s * (-1.15 + t * .5)), 14, 6)
    blob(0xf3dcb2, [((0, .5, 1.6), (1.05, .42, 1.1)), *[((s * .95, .6, .5), (.36, .42, 1.2)) for s in (-1, 1)], *[((s * 1.15, 1.15, -.35), (.34, .75, .42)) for s in (-1, 1)]], .09, 5, 700, line=2.4)
    for i in range(-3, 4):
        z = 2.95 - abs(i) ** 1.7 * .11; tube(WHITE, [(i * .29, 1.42, z - .12), (i * .29, 1.02 - (.18 if abs(i) == 2 else 0), z)], [.16, .1], 1.4, 8)
        if i % 2: tube(WHITE, [(i * .29, .75, z - .38), (i * .29, 1.12, z - .3)], [.14, .08], 1.2, 8)
    for p in ([(.5, 4.6, .55), (.75, 4.35, 1.0), (.62, 4.1, 1.25), (.95, 3.95, 1.3)], [(.75, 4.35, 1.0), (1.1, 4.4, .75)]): tube(0x9a7558, p, [.03, .06, .05, .02][:len(p)], 0, 6, 2)


@model('tooth')
def _():
    blob(WHITE, [*[((x * .62, 2.75, z * .45), (.92, .85, .82)) for x in (-1, 1) for z in (-1, 1)], ((0, 2, 0), (1.42, 1.1, 1.2)), *[((s * .78, .55, 0), (.5, 1.1, .62), (0, 0, s * .12)) for s in (-1, 1)]], .1, 9, 1500, cut=[((.62, 2.55, 1.35), (.4, .48, .4))])
    ball(0x5f3f3a, (.62, 2.55, 1.0), (.44, .52, .24), 0); ball(0x8fd14f, (.74, 2.42, 1.2), (.13, .13, .1), 1.2, u=10, v=7)
    for s in (-1, 1): ball(WHITE, (.74 + s * .05, 2.5, 1.27), .05, 0, u=8, v=6); ball(INK, (.74 + s * .05, 2.5, 1.32), .024, 0, u=6, v=5)
    tube(0xb9c4e6, [(-.35, 3.3, 1.02), (-.55, 2.95, 1.22), (-.35, 2.65, 1.3), (-.6, 2.3, 1.24)], [.02, .05, .05, .02], 0, 6, 2)
    ball(0xdff3ff, (-.85, 3.0, .92), (.14, .3, .08), 0, (0, -.5, .3), 10, 7)


@model('burger')
def _():
    lathe(CRUST, [(0, 0), (2.05, 0), (2.38, .5), (2.3, .95), (0, .95)], 30, 2.6, .3)
    lathe(0x6fca43, [(0, .95), (2.2, .98), (2.75, .9), (2.78, 1.02), (2.2, 1.15), (0, 1.15)], 60, 1.8, .05, wave=lambda a, v: (0, 0) if v < .2 or v > .8 else (.1 * math.sin(a * 5), .13 * math.sin(a * 11)))
    lathe(0x7d3f2b, [(0, 1.1), (2.25, 1.1), (2.5, 1.4), (2.25, 1.72), (0, 1.72)], 34, 2.4, .25, wave=lambda a, v: (.05 * math.sin(a * 9 + v * 5), 0))
    def cheese(u, v):
        x, z = (u - .5) * 4.3, (v - .5) * 4.3; d = max(0, math.hypot(x, z) - 2.15); return Vector((x * .94, 1.86 - d * 1.05, z * .94))
    grid(0xffc42e, cheese, 16, 16, 2, thick=.09)
    lathe(RED, [(0, 1.8), (2.2, 1.8), (2.32, 1.95), (2.2, 2.1), (0, 2.1)], 30, 1.8, .12)
    lathe(CRUST, [(0, 3.75), (.9, 3.68), (1.75, 3.25), (2.3, 2.55), (2.42, 2.2), (2.2, 2.05), (0, 2.05)], 32, 2.8, .35)
    for i in range(22):
        a, r = i * 2.4 + .4, .35 + i * .075; y = 3.72 - (r / 2.42) ** 2.3 * 1.35
        if math.sin(a) * r > .75: continue
        ball(0xfff3cf, (math.cos(a) * r, y + .03, math.sin(a) * r), (.15, .07, .09), 0, (0, a, 0), 9, 6)
    for s in (-1, 1): eye(s, .72, 3.0, 1.88, .5, .3); tube(WHITE, [(s * .75, 2.2, 2.35), (s * .75, 1.72, 2.52)], [.17, .05], 1.6, 9)
    blob(0xff5d73, [((0, 1.75, 2.35), (.5, .14, .5), (.4, 0, 0)), ((0, 1.35, 2.72), (.42, .35, .14), (.1, 0, 0))], .06, 5, 260, line=1.8)


@model('donut')
def _():
    ring(CRUST, (0, 2.55, 0), 1.72, .82, 2.8, (math.pi / 2, 0, 0), 40, 18)
    def icing(u, v):
        a = u * TAU; w = 1.75 + .22 * math.sin(a * 7) + .16 * math.sin(a * 4 + 1); t = (v - .5) * 2; b = t * w; r = .82 + .1 * (1 - abs(t) ** 6)
        return Vector((math.cos(a) * (1.72 + r * math.sin(b)), 2.55 + math.sin(a) * (1.72 + r * math.sin(b)), r * math.cos(b)))
    grid(0xff7fb0, icing, 64, 16, 2, wrap_u=True)
    C = [RED, YELLOW, TEAL, 0x4f8fff, WHITE, PURPLE]
    for i in range(44):
        a, b = i * 2.4, math.sin(i * 7.3) * 1.15; r = .93; R = 1.72 + r * math.sin(b); c = Vector((math.cos(a) * R, 2.55 + math.sin(a) * R, r * math.cos(b)))
        t = Vector((math.cos(a * 3) * math.cos(b), math.sin(a * 3), -math.sin(b) * math.cos(a * 3))).normalized() * .13; tube(C[i % 6], [tuple(c - t), tuple(c + t)], .055, 0, 6)
    lathe(0xd6d2e6, [(0, 0), (1.75, 0), (1.75, .28), (1.4, .42), (0, .42)], 26, 2.2, .12)


@model('pizza')
def _():
    slab(0xf0a53c, [(-2.05, 3.55), (-1.4, 2.5), (-.65, 1.15), (-.18, .32), (.18, .32), (.65, 1.15), (1.4, 2.5), (2.05, 3.55)], .52, .16, line=2.4)
    for z in (-1, 1):
        slab(0xffcf45, [(-1.85, 3.5), (-1.2, 2.45), (-.52, 1.25), (-.12, .55), (.12, .55), (.52, 1.25), (1.2, 2.45), (1.85, 3.5)], .16, .07, (0, 0, z * .27), line=0)
        for x, y, r in ((-.85, 2.85, .42), (.8, 2.95, .4), (.02, 1.95, .38), (.05, 1.05, .22)): lathe(RED, [(0, -.08), (r, -.08), (r, .08), (0, .06)], 18, 1.6, .06, (x, y, z * .38), (math.pi / 2 * z, 0, 0))
        for x, y in ((0, 2.75), (-.4, 1.5), (1.25, 3.2)): ball(0x55b848, (x, y, z * .37), (.17, .09, .05), 0, (0, 0, x * 2 + .6), 10, 6)
    tube(CRUST, [(-2.3, 3.55, 0), (-1.2, 3.85, 0), (0, 3.93, 0), (1.2, 3.85, 0), (2.3, 3.55, 0)], [.4, .52, .47, .53, .4], 2.6, 14, 4)
    for x, y, l in ((-1.35, 2.3, .8), (-.75, 1.25, .5), (1.05, 1.8, .95)): tube(0xffcf45, [(x, y + .35, 0), (x, y, .02), (x, y - l, .02)], [.12, .13, .17], 1.6, 9, 3)


def bone(a, b, r, line=2.2, n=12):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); s = d.cross(Vector((0, 0, 1))).normalized() if abs(d.z) < .9 else Vector((1, 0, 0)); L = (b - a).length
    balls = [(tuple(e + s * r * k * .95 + o * d * r * .5), r * 1.25) for e, o in ((a, -1), (b, 1)) for k in (-1, 1)]
    q = d.to_track_quat('Z', 'Y').to_euler()
    blob(BONE, balls + [(tuple(a + d * L * t), r * (1 - .22 * math.sin(t * math.pi))) for t in np.linspace(0, 1, max(4, int(L / r * 1.4)))], r * .3, 5, 420, line=line)


@model('ham')
def _():
    bone((0, .3, 0), (.62, 2.1, 0), .36)
    m = lambda x, y, z=0: (.7 + x * math.cos(-.35) - y * math.sin(-.35), 3.45 + x * math.sin(-.35) + y * math.cos(-.35), z); R = (0, 0, -.35)
    body = lambda d: [(m(0, .35), (1.6 - d, 1.55 - d, 1.45 - d), R), (m(-.1, -.8), (1.0 - d, 1.25 - d, .95 - d), R), (m(-.12, -1.6), (.6 - d, .5 - d, .58 - d), R)]
    bite = lambda d: [(m(1.6, .95, .55), .62 - d), (m(1.05, 1.0, 1.25), .6 - d), (m(1.45, .15, .95), .52 - d)]
    blob(0xd9506a, body(0), .08, 9, 3000, cut=bite(0))
    blob(0xff9fa6, body(.07), .08, 9, 2200, cut=bite(.09), line=0)
    lathe(0xffd9d2, [(0, 1.5), (1.02, 1.42), (1.08, 1.62), (.8, 1.86), (0, 1.88)], 26, 2, .12, m(0, 0), R); lathe(0xd9506a, [(0, 1.86), (.72, 1.84), (.66, 1.95), (0, 1.97)], 22, 0, .05, m(0, 0), R); lathe(BONE, [(0, 1.9), (.28, 1.92), (.26, 2.1), (0, 2.12)], 16, 1.4, .06, m(0, 0), R)
    ball(0xffb8bd, m(-1.05, .7, .95), (.16, .6, .1), 0, (0, -.75, -.2), 10, 8)
    for s in (0, 1): tube(0xa83049, [m(-.9 + s * .5, -.2 - s * .5, 1.12 - s * .22), m(-.45 + s * .5, -.35 - s * .5, 1.32 - s * .22), m(.05 + s * .4, -.3 - s * .5, 1.36 - s * .3)], [.03, .07, .03], 0, 6, 3)


@model('axe')
def _():
    c, s = math.cos(.42), math.sin(.42); m = lambda x, y, z: (x, y * c - z * s, y * s + z * c); R = (.42, 0, 0)
    tube(0x9a5f38, [m(0, .6, 0), m(0, 4, .12), m(0, 8, -.1), m(0, 12.4, .1)], [.36, .34, .38, .46], 2.8, 14, 5); ball(0x7a4a2e, m(0, 12.6, .1), (.62, .5, .62), 2.2)
    for i in range(5): ring(RED if i % 2 == 0 else WHITE, m(0, 10.6 + i * .3, .05), .4, .15, 1.6, R, 18, 8)
    pts = [(-.7, .7), (-.75, 2.6), (.7, 2.6), (1.9, 3.1), (3.4, 4.35), (3.95, 4.2), (4.35, 2.9), (4.45, 1.5), (4.3, .1), (3.85, -1.25), (3.35, -1.4), (1.9, .1), (.7, .7)]
    turn = lambda x, y, z=0: m(z, y, x)
    slab(0x8b93c4, pts[:4] + [(2.6, 3.65), (2.6, -.45)] + pts[-2:], .82, .22, m(0, 0, 0), (0, -math.pi / 2, 0), 2.6, 3)
    slab(0xdfe6ff, [(2.35, 3.35), (3.4, 4.35), (3.95, 4.2), (4.35, 2.9), (4.45, 1.5), (4.3, .1), (3.85, -1.25), (3.35, -1.4), (2.35, -.2), (2.75, 1.5)], .5, .2, m(0, 0, 0), (0, -math.pi / 2, 0), 2.4, 3)
    # slab lies in x/y: x forward, so turn the last two parts upright and lean them like the handle
    for i in (-1, -2):
        col, line, vs, ns, fs = parts[i]; M = Matrix.Rotation(.42, 3, 'X'); parts[i] = (col, line, [tuple(M @ Vector(v)) for v in vs], [tuple(M @ Vector(n)) for n in ns], fs)
    for x in (-1, 1): ball(GOLD, m(x * .42, 1.65, 0), (.12, .34, .34), 1.6, R); tube(RED, [m(x * .24, 3.2, 3.55), m(x * .3, 1.5, 3.4), m(x * .24, -.5, 3.45)], [.05, .13, .05], 0, 6, 3)
    for i in range(8): a = i / 8 * TAU; ball([0x8d7a90, 0xa391a6][i % 2], (math.cos(a) * 1.9, .1, 1 + math.sin(a) * 3), (.8, .5 + i % 3 * .14, .7), 1.8, (0, a, .2), 9, 6)


@model('ufo')
def _():
    R = (.16, 0, .1); M = matrix((0, 1.3, 0), rot=R); at = lambda x, y, z: tuple(M @ Vector((x, y, z)))
    lathe(0x9aa3d4, [(0, 1.5), (2.7, 1.32), (5.2, .85), (7.1, .3), (7.45, 0), (7.1, -.35), (4.5, -1.0), (0, -1.5)], 48, 3, .45, at(0, 0, 0), R)
    ring(0x6a71aa, at(0, .02, 0), 7.35, .3, 2.2, R, 48, 9); ring(0xc7cdf2, at(0, 1.12, 0), 2.95, .26, 2, R, 32, 8)
    lathe(0x9bffe0, [(0, 3.45), (1.1, 3.3), (2.1, 2.65), (2.7, 1.7), (2.75, 1.1)], 30, 2.4, .5, at(0, 0, 0), R)
    for i in range(12):
        a = i / 12 * TAU; ball([RED, YELLOW, TEAL, 0x4f8fff, PINK, PURPLE][i % 6], at(math.cos(a) * 5.9, .66, math.sin(a) * 5.9), (.46, .32, .46), 1.6, R, 12, 8)
        ball(0x8d7a90, (math.cos(a + .2) * 8.3, .05, math.sin(a + .2) * 8.3), (1, .5 + i % 3 * .15, .9), 1.8, (0, a, .1), 9, 6)
    for i in range(6): a = i / 6 * TAU + .3; tube(0x6a71aa, [at(math.cos(a) * 3.5, 1.2, math.sin(a) * 3.5), at(math.cos(a) * 5.1, .9, math.sin(a) * 5.1)], .07, 0, 6)


@model('statue')
def _():
    lathe(0xd6d2e6, [(0, 0), (1.45, 0), (1.45, .3), (1.2, .5), (1.12, 1.75), (1.35, 1.95), (1.35, 2.2), (0, 2.2)], 28, 2.4, .1); ball(GOLD, (0, 1.12, 1.12), (.55, .5, .1), 1.6); paw(0xb5671a, (0, 1.12, 1.2), .42)
    F = 0xffc93c
    blob(F, [((0, 3.75, 0), (.72, .85, .6)), ((0, 3.2, 0), (.66, .5, .56)), *[((s * .36, 2.65, .08 * s), (.27, .5, .3)) for s in (-1, 1)], *[((s * .37, 2.32, .22 + .08 * s), (.3, .2, .46)) for s in (-1, 1)], ((0, 5.05, .08), (.86, .76, .76)), *[((s * .56, 5.72, 0), (.24, .42, .18), (0, 0, s * -.3)) for s in (-1, 1)],
              ((.82, 4.15, .3), (.26, .26, .3)), ((1.05, 4.55, .5), (.24, .35, .24)), ((-.8, 3.85, .3), (.26, .26, .3)), ((-.98, 3.65, .65), (.23, .23, .4)), ((0, 3.0, -.75), .2), ((.1, 3.2, -1.05), .19), ((.2, 3.6, -1.15), .17)], .07, 6, 1900, line=2.6)
    blob(CREAM, [((s * .2, 4.8, .76), (.26, .21, .2)) for s in (-1, 1)], .05, 3, 200, line=1.4); ball(PINK, (0, 4.98, .96), (.12, .08, .07), 1)
    for s in (-1, 1): eye(s, .36, 5.22, .66, .24, .3); ball(PINK, (s * .55, 5.74, .13), (.11, .24, .06), 0, (0, 0, s * -.3), 9, 7)
    lathe(RED, [(0, 2.95), (.74, 2.95), (.76, 3.35), (.7, 3.5), (0, 3.5)], 24, 2, .06, scale=(1, 1, .88)); ring(WHITE, (0, 3.5, 0), .68, .08, 1.4, scale=(1, 1, .88))
    for p in ((1.2, 5.05, .62), (-1.05, 3.62, 1.15)): blob(RED, [(p, (.46, .44, .46)), ((p[0] - (.3 if p[0] > 0 else -.3), p[1] - .02, p[2] + .16), .2)], .06, 4, 360, line=2); 
    ring(WHITE, (1.1, 4.7, .53), .27, .08, 1.2, (.3, 0, -.2), 16, 7); ring(WHITE, (-1.0, 3.63, .82), .25, .08, 1.2, (1.5, 0, 0), 16, 7)


def wheel(x, y, z, r, w, s):
    lathe(INK, [(0, -w / 2), (r * .8, -w / 2), (r, -w * .25), (r, w * .25), (r * .8, w / 2), (0, w / 2)], 20, 0, w * .2, (x, y, z), (0, 0, math.pi / 2))
    lathe(0xeceaf8, [(0, w * .62), (r * .35, w * .6), (r * .5, w * .5), (r * .5, w * .4)], 14, 0, .02, (x, y, z), (0, 0, -math.pi / 2 * s))


@model('car')
def _():
    blob(TONE, [((0, .72, 0), (.98, .42, 2.15)), *[((s * .72, .68, z), (.34, .42, .72)) for s in (-1, 1) for z in (-1.35, 1.35)], ((0, .82, 1.2), (.78, .34, .95)), ((0, .84, -1.45), (.76, .34, .7))], .085, 7, 1100, line=2.4)
    box(0xcdeffc, (0, 1.24, -.28), (1.56, .62, 2.05), .24, 2, taper=(.82, .74)); box(TONE, (0, 1.58, -.28), (1.34, .16, 1.55), .08, 2, seg=2)
    for s in (-1, 1): tube(TONE, [(s * .7, 1.0, .72), (s * .6, 1.52, .42)], .06, 0, 6); tube(TONE, [(s * .7, 1.0, -1.28), (s * .6, 1.52, -.98)], .06, 0, 6); tube(TONE, [(s * .74, 1.0, -.3), (s * .64, 1.52, -.3)], .055, 0, 6)
    for s in (-1, 1):
        ball(0xfff3b0, (s * .6, .82, 2.0), (.2, .19, .14), 1.6, u=12, v=8); ball(RED, (s * .62, .8, -2.06), (.2, .13, .1), 1.4, u=10, v=7)
        for z in (-1.35, 1.35): wheel(s * .9, .42, z, .42, .3, s)
    for z in (-2.1, 2.1): tube(0xe9ecff, [(-.85, .46, z * .97), (0, .46, z * 1.02), (.85, .46, z * .97)], .12, 1.6, 8, 3)


# --- Plants ------------------------------------------------------------------
@model('drumstick')
def _():
    lathe(BONE, [(.3, .3), (.24, 1.4), (.3, 3)], 10, 2, 0)
    for s in (-1, 1): ball(BONE, (s * .3, .25, 0), (.42, .42, .4), 1.8, u=10, v=7)
    lathe(TONE, [(0, 1.7), (.55, 1.72), (.72, 2.05), (1.15, 2.8), (1.75, 3.9), (1.82, 4.9), (1.35, 5.9), (.6, 6.35), (0, 6.42)], 16, 2.6, .3)
    ball(0xffb3b0, (-.95, 5.0, 1.28), (.2, .7, .16), 0, (0, -.65, -.12), 8, 6)


@model('mushroom')
def _():
    lathe(0xf6ead8, [(0, 0), (.75, 0), (.5, 1.2), (.44, 3), (.6, 4.3)], 12, 2.2, .4)
    lathe(0xffd3ea, [(.4, 4.2), (2.3, 4.05), (2.75, 4.3)], 18, 0, 0)
    lathe(TONE, [(2.55, 4.12), (2.9, 4.3), (2.75, 5.0), (2, 5.8), (1, 6.25), (0, 6.35)], 18, 2.8, .4)
    for i in range(7):
        a, q = i * 2.4, 1.75 if i else 0; ball(0xfff6d5, (math.cos(a) * q, 6.33 if not i else 5.88, math.sin(a) * q), (.46, .16, .46) if not i else (.4, .16, .4), 0, (math.sin(a) * .75 if i else 0, 0, -math.cos(a) * .75 if i else 0), 9, 6)
    lathe(0xf6ead8, [(.2, 0), (.16, 1.3)], 8, 1.4, 0, (1.4, 0, .7)); lathe(TONE, [(0, 1.15), (.66, 1.18), (.55, 1.6), (0, 1.82)], 12, 1.8, .2, (1.4, 0, .7))


@model('shroom')
def _():  # one metre wide, the game scales it
    lathe(BONE, [(0, 0), (.55, 0), (.42, .3), (.5, .6)], 18, 2, .1)
    lathe(TONE, [(0, .5), (.85, .48), (1, .58), (.96, .76), (.72, .92), (0, .98)], 28, 2.6, .1)
    for i in range(7): a, q = i * 2.4, .6 if i else 0; lathe(WHITE, [(0, 0), (.15 if i else .2, 0), (.12, .035), (0, .04)], 12, 0, .02, (math.cos(a) * q, .925 if i else .97, math.sin(a) * q), (math.sin(a) * .1 if i else 0, 0, -math.cos(a) * .1 if i else 0))


# --- Pickups, about one metre tall, centre at the origin ---------------------
def cross(pos, s, d=.08, rot=(0, 0, 0)): box(WHITE, pos, (s, s * .34, d), .05, 1.2, rot, 2); box(WHITE, pos, (s * .34, s, d * 1.02), .05, 1.2, rot, 2)


@model('snack')
def _():  # bandaged drumstick
    blob(0xc9693c, [((.12, .16, 0), (.36, .4, .33), (0, 0, -.5)), ((-.06, -.1, 0), (.22, .3, .21), (0, 0, -.5))], .035, 6, 600, line=2.4)
    bone((-.14, -.2, 0), (-.3, -.46, 0), .07, 1.8); ball(0xe8955c, (.0, .32, .24), (.06, .14, .04), 0, (0, -.3, -.5), 8, 6)
    ring(WHITE, (.1, .13, 0), .345, .06, 1.4, (0, 0, -.5), 22, 7, (1, 1.5, .93)); ball(WHITE, (.12, .14, .37), (.17, .17, .05), 1.4)
    box(RED, (.12, .14, .42), (.2, .07, .04), .02, 0, seg=2); box(RED, (.12, .14, .42), (.07, .2, .041), .02, 0, seg=2)


@model('feast')
def _():  # first aid lunch box
    box(RED, (0, -.1, 0), (1.0, .62, .5), .16, 2.6); box(0xffe9cf, (0, .1, 0), (1.03, .07, .53), .03, 1.4, seg=2); cross((0, -.12, .26), .36)
    tube(CREAM, [(-.26, .2, 0), (-.24, .4, 0), (.24, .4, 0), (.26, .2, 0)], .05, 1.8, 8, 4)
    for s in (-1, 1): box(GOLD, (s * .32, .08, .27), (.13, .17, .07), .03, 1.4, seg=2)


@model('shard')
def _():  # shield potion
    lathe(0x4f9bff, [(0, -.45), (.28, -.45), (.4, -.2), (.34, .05), (.14, .18), (.12, .28)], 22, 2.4, .1); lathe(0xbfe2ff, [(.12, .24), (.19, .26), (.19, .34), (.1, .35)], 18, 1.6, .03); lathe(0xc98d58, [(.11, .32), (.13, .48), (0, .5)], 14, 1.6, .03)
    ball(0xcdeaff, (-.2, -.08, .26), (.05, .14, .03), 0, (0, -.6, .2), 8, 6)
    for x, y, r in ((.1, -.28, .05), (.2, -.12, .035), (-.02, -.05, .03)): ball(WHITE, (x, y, .335 - abs(x) * .2), r, 0, u=8, v=6)


@model('plate')
def _():  # paw shield
    o = [(0, -.62), (.3, -.42), (.5, -.1), (.52, .38), (.28, .42), (0, .55), (-.28, .42), (-.52, .38), (-.5, -.1), (-.3, -.42)]
    slab(0xe9f1ff, o, .16, .06, line=2.6, seg=3); slab(TEAL, [(x * .8, y * .8) for x, y in o], .22, .06, line=1.4, seg=3); paw(WHITE, (0, -.02, .12), .36, thick=.12); paw(WHITE, (0, -.02, -.12), .36, thick=.12)


# --- Supply drop ---
@model('supply')
def _():  # chunky toy crate, stands on y = 0
    box(GOLD, (0, .86, 0), (1.9, 1.5, 1.9), .34, 3, seg=4)
    for y in (.3, 1.42): box(CREAM, (0, y, 0), (2.02, .26, 2.02), .12, 2.2, seg=3)
    for a in range(4):
        r = a * math.pi / 2; s, c = math.sin(r), math.cos(r)
        lathe(RED, [(0, -.1), (.5, -.1), (.5, .1), (0, .1)], 22, 2, .08, (s * .96, .86, c * .96), (math.pi / 2, r, 0))
        paw(WHITE, (s * 1.09, .84, c * 1.09), .4, (0, r, 0), .14)
    for sx in (-1, 1):
        for sz in (-1, 1): ball(RED, (sx * .84, .14, sz * .84), (.24, .18, .24), 2, u=14, v=9); ball(TEAL, (sx * .78, 1.62, sz * .78), .17, 1.8, u=14, v=9)
    ring(TEAL, (0, 1.72, 0), .3, .09, 2, (math.pi / 2, 0, 0), 20, 8)


@model('balloon')
def _():  # striped hot air balloon, hangs above the crate; y = 0 is the crate's handle
    pr = soften([(.55, 1.5), (1.15, 2.2), (2.2, 3.5), (2.55, 4.9), (2.0, 6.2), (1.0, 6.85), (0, 7)], .7, 5); G = 10
    for g in range(G):
        def f(u, v, g=g):
            x, y = pr[round(v * (len(pr) - 1))]; a = (g + u) / G * TAU; x *= 1 + .055 * math.sin(u * math.pi); return Vector((math.cos(a) * x, y, math.sin(a) * x))
        grid((RED, CREAM)[g % 2], f, 4, len(pr) - 1, 2.6)
    ring(TEAL, (0, 1.5, 0), .56, .11, 2, n=22, k=7); ball(GOLD, (0, 7.05, 0), (.3, .22, .3), 2, u=14, v=9)
    for a in range(4): r = (a + .5) * math.pi / 2; tube(CREAM, [(math.cos(r) * .3, .0, math.sin(r) * .3), (math.cos(r) * .5, 1.5, math.sin(r) * .5)], .045, 1.4, 6)
    for a in range(5): r = a * TAU / 5; ball(YELLOW, (math.cos(r) * 2.62, 4.75, math.sin(r) * 2.62), (.22, .22, .22), 1.8, u=12, v=8)


# --- Export: positions as 16 bit, normals as 8 bit, one base64 string per model ---
def pack(parts):
    P = np.concatenate([np.array(p[2], 'f4') for p in parts]); N = np.concatenate([np.array(p[3], 'f4') for p in parts]); lo, hi = P.min(0), P.max(0); k = float((hi - lo).max()) / 65535
    q = np.round((P - lo) / k).astype('<u2'); n = np.clip(np.round(N * 127), -127, 127).astype('i1'); I, head = [], []
    for color, line, vs, ns, fs in parts: I.append(np.array(fs, '<u2').ravel()); head.append([color, line, len(vs), len(fs) * 3])
    data = q.tobytes() + np.concatenate(I).tobytes() + n.tobytes()
    return head, [round(float(v), 4) for v in lo], k, base64.b64encode(data).decode()


rows, total = [], 0
for name, ps in models.items():
    head, lo, k, data = pack(ps); v = sum(h[2] for h in head); total += v
    print(f'{name}: {v} vertices, {len(head)} parts, {len(data) // 1024} KB')
    rows.append(f"  {name}: [{head}, {lo}, {k:.8g}, '{data}'],".replace(', ', ','))
with open(OUT, 'w', encoding='utf8', newline='\n') as f:
    f.write('// Erzeugt von tools/blender/models.py, nicht von Hand ändern.\n// Je Modell: Teile [Farbe, Kontur, Ecken, Indizes], Ursprung, Maßstab, Daten.\nexport const SCULPTS = {\n' + '\n'.join(rows) + '\n};\n')
print('total vertices', total, 'bytes', os.path.getsize(OUT))
