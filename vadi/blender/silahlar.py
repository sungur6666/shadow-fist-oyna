# Silahları Blender'da modeller, dokuları Cycles ile pişirir, GLB + .blend yazar.
# Kullanım: python silahlar.py <tabanca|kales|pompali> <çıktı klasörü> [doku boyu]
# Ölçü metre. Oyun ekseni: z namlu yönü, y yukarı. Blender karşılığı: (x, -z, y). Silahın sağı -x.
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, Matrix
kind, out = sys.argv[1], sys.argv[2]; RES = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
random.seed(4); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; COL = sc.collection
P = []                                   # (nesne, düğüm adı)
def B(x, y, z): return (x, -z, y)
MATS = {}
def mat(n):
    if n not in MATS: MATS[n] = bpy.data.materials.new(n)
    return MATS[n]
def obj(name, bm, m, node='body', bev=0, seg=2, ang=32, keep=True):
    me = bpy.data.meshes.new(name); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); COL.objects.link(o); me.materials.append(mat(m)); o['bev'] = bev; o['seg'] = seg; o['ang'] = ang
    if keep: P.append((o, node))
    return o
def prof(name, pts, w, m, bev=.0012, x=0, **k):         # (z,y) profilini x boyunca kalınlaştır
    bm = bmesh.new(); a = [bm.verts.new(B(x - w / 2, y, z)) for z, y in pts]; b = [bm.verts.new(B(x + w / 2, y, z)) for z, y in pts]; bm.faces.new(a); bm.faces.new(b[::-1]); n = len(pts)
    for i in range(n): j = (i + 1) % n; bm.faces.new((a[i], b[i], b[j], a[j]))
    return obj(name, bm, m, bev=bev, **k)
def sect(name, pts, z0, z1, m, bev=.0008, **k):          # (x,y) kesitini namlu boyunca uzat
    bm = bmesh.new(); a = [bm.verts.new(B(x, y, z0)) for x, y in pts]; b = [bm.verts.new(B(x, y, z1)) for x, y in pts]; bm.faces.new(a); bm.faces.new(b[::-1]); n = len(pts)
    for i in range(n): j = (i + 1) % n; bm.faces.new((a[i], b[i], b[j], a[j]))
    return obj(name, bm, m, bev=bev, **k)
def lathe(name, pr, m, y=0, x=0, seg=28, sx=1, sy=1, **k):  # (z,r) profilini namlu ekseninde döndür
    bm = bmesh.new(); R = []
    for z, r in pr: R.append([bm.verts.new(B(x + math.sin(i / seg * math.tau) * r * sx, y + math.cos(i / seg * math.tau) * r * sy, z)) for i in range(seg)] if r > 1e-6 else [bm.verts.new(B(x, y, z))])
    for p, q in zip(R, R[1:]):
        for i in range(seg):
            j = (i + 1) % seg; f = [p[i % len(p)], p[j % len(p)], q[j % len(q)], q[i % len(q)]]; f = list(dict.fromkeys(f))
            if len(f) > 2: bm.faces.new(f)
    if len(R[0]) > 1: bm.faces.new(R[0])
    if len(R[-1]) > 1: bm.faces.new(R[-1][::-1])
    return obj(name, bm, m, **k)
def box(name, x, y, z, w, h, d, m, bev=.0006, rx=0, **k):
    c, s = math.cos(rx), math.sin(rx); pts = [(z + a * c - b * s, y + a * s + b * c) for a, b in ((-d / 2, -h / 2), (d / 2, -h / 2), (d / 2, h / 2), (-d / 2, h / 2))]; return prof(name, pts, w, m, bev, x=x, **k)
def pin(name, y, z, r, w, m='steel', x=0, **k):          # enine pim
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=18, radius1=r, radius2=r, depth=w, matrix=Matrix.Translation(B(x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')); return obj(name, bm, m, bev=k.pop('bev', .0004), **k)
def cut(o, *cs, op='DIFFERENCE'):
    for c in cs:
        md = o.modifiers.new('b', 'BOOLEAN'); md.object = c; md.operation = op; md.solver = 'EXACT'; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
        for q in list(P):
            if q[0] == c: P.remove(q)
        bpy.data.objects.remove(c)
    if len(o.data.materials) > 1:
        for p in o.data.polygons: p.material_index = 0
        while len(o.data.materials) > 1: o.data.materials.pop()
    return o
def tube(name, path, r, m, seg=10, flat=1, **k):          # yol boyunca boru (x,y,z)
    bm = bmesh.new(); V = [Vector(B(*p)) for p in path]; rings = []
    for i, v in enumerate(V):
        t = (V[min(i + 1, len(V) - 1)] - V[max(i - 1, 0)]).normalized(); u = Vector((1, 0, 0)); u = (u - t * u.dot(t)); u = u.normalized() if u.length > .1 else Vector((0, 0, 1)); w = t.cross(u); rings.append([bm.verts.new(v + u * math.cos(a / seg * math.tau) * r * flat + w * math.sin(a / seg * math.tau) * r) for a in range(seg)])
    for p, q in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((p[i], p[(i + 1) % seg], q[(i + 1) % seg], q[i]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1][::-1]); return obj(name, bm, m, **k)
def loft(name, rings, m, seg=24, e=1, **k):               # (z,y,rx,ry) kesitlerinden dolgun gövde
    bm = bmesh.new(); pw = lambda v: math.copysign(abs(v) ** e, v); R = [[bm.verts.new(B(pw(math.sin(i / seg * math.tau)) * rx, y + pw(math.cos(i / seg * math.tau)) * ry, z)) for i in range(seg)] for z, y, rx, ry in rings]
    for p, q in zip(R, R[1:]):
        for i in range(seg): bm.faces.new((p[i], p[(i + 1) % seg], q[(i + 1) % seg], q[i]))
    bm.faces.new(R[0]); bm.faces.new(R[-1][::-1]); return obj(name, bm, m, **k)
def bez(p0, p1, p2, p3, n=10):
    return [tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d for a, b, c, d in zip(p0, p1, p2, p3)) for t in [i / n for i in range(n + 1)]]
def checker(name, quad, x, s, m, nu=10, nv=20, h=.0009, **k):   # tırtıklı kabza yüzeyi; quad: 4 (z,y)
    bm = bmesh.new(); G = []
    for j in range(nv + 1):
        row = []
        for i in range(nu + 1):
            u, v = i / nu, j / nv; a = [quad[0][c] * (1 - u) + quad[1][c] * u for c in (0, 1)]; b = [quad[3][c] * (1 - u) + quad[2][c] * u for c in (0, 1)]; z, y = a[0] * (1 - v) + b[0] * v, a[1] * (1 - v) + b[1] * v; ed = min(i, nu - i, j, nv - j) == 0; row.append(bm.verts.new(B(x + s * (0 if ed else .0011 + (h if (i + j) % 2 else 0)), y, z)))
        G.append(row)
    for j in range(nv):
        for i in range(nu): bm.faces.new((G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]))
    o = obj(name, bm, m, ang=20, **k); 
    n = sum((p.normal.x for p in o.data.polygons)); 
    if n * s < 0: o.data.flip_normals()
    return o
def rib(w, t, r=.004):                                     # üst köşeleri yuvarlak kesit
    return [(-w, 0), (w, 0), (w, t - r)] + [(w - r + r * math.cos(a), t - r + r * math.sin(a)) for a in [math.pi / 2 * i / 5 for i in range(1, 6)]] + [(-w + r - r * math.sin(a), t - r + r * math.cos(a)) for a in [math.pi / 2 * i / 5 for i in range(0, 5)]] + [(-w, t - r)]

if kind == 'tabanca':
    sl = sect('surgu', [(x, y + .013) for x, y in rib(.0133, .0375, .0055)], -.052, .166, 'metal', .0007, node='slide')
    for i in range(8): z = -.046 + i * .0042; cut(sl, prof('c', [(z, .017), (z + .0019, .017), (z + .0049, .044), (z + .003, .044)], .0035, 'metal', 0, x=.0138), prof('c', [(z, .017), (z + .0019, .017), (z + .0049, .044), (z + .003, .044)], .0035, 'metal', 0, x=-.0138))
    for i in range(6): z = .13 + i * .0042; cut(sl, prof('c', [(z, .018), (z + .0019, .018), (z + .0045, .04), (z + .0026, .04)], .0033, 'metal', 0, x=.0138), prof('c', [(z, .018), (z + .0019, .018), (z + .0045, .04), (z + .0026, .04)], .0033, 'metal', 0, x=-.0138))
    cut(sl, box('c', -.0115, .043, .054, .022, .021, .05, 'metal', 0), box('c', 0, .0135, .06, .019, .009, .2, 'metal', 0))
    lathe('hazne', [(.03, 0), (.03, .0088), (.078, .0088), (.079, .0075), (.166, .0075)], 'steel', y=.0345, node='slide'); box('tirnak', -.0128, .0385, .017, .0018, .0045, .024, 'steel', .0004, node='slide')
    g = box('gez', 0, .053, -.041, .021, .0075, .011, 'metal', .0008, node='slide'); cut(g, box('c', 0, .0555, -.041, .0042, .0065, .02, 'metal', 0)); prof('arpacik', [(.146, .049), (.158, .049), (.1555, .0565), (.149, .0565)], .0036, 'metal', .0004, node='slide'); pin('nokta', .054, .0485, .0001, .0001, 'paint', node='slide')
    for x in (-.0062, .0062): lathe('nk', [(-.0469, 0), (-.0469, .0012), (-.0465, .0012)], 'paint', y=.0538, x=x, seg=10, node='slide')
    lathe('nk', [(.1484, 0), (.1484, .0013), (.149, .0013)], 'paint', y=.0538, seg=10, node='slide')
    lathe('susturucu', [(.166, .0085), (.17, .0085), (.17, .0152), (.172, .0168), (.18, .0168), (.1805, .0158), (.183, .0158), (.1835, .0168), (.186, .0168), (.1865, .0158), (.189, .0158), (.1895, .0168), (.314, .0168), (.3145, .0158), (.3185, .0158), (.319, .0168), (.332, .0168), (.335, .0145), (.335, .0062), (.31, .0055), (.31, 0)], 'metal', y=.031, seg=40, node='body', ang=30)
    fr = prof('govde', [(-.05, .0125), (.152, .0125), (.152, -.002), (.146, -.0055), (.062, -.0062), (.055, -.011), (-.002, -.013), (-.012, -.02), (-.036, -.02), (-.052, -.006), (-.066, .0015), (-.068, .006), (-.058, .009)], .0235, 'metal', .0016, seg=3)
    for i in range(3): cut(fr, box('c', 0, -.0065, .085 + i * .017, .03, .004, .007, 'metal', 0))
    for s in (-1, 1): cut(fr, box('c', s * .0118, .002, .108, .003, .0028, .08, 'metal', 0))
    grip = [(-.054, .006), (-.001, .004), (-.001, -.006)] + bez((-.001, -.006), (-.008, -.03), (-.012, -.05), (-.022, -.105), 7)[1:] + [(-.0225, -.108), (-.069, -.1), (-.07, -.096)] + bez((-.07, -.096), (-.066, -.07), (-.05, -.045), (-.052, -.012), 7)[1:]
    prof('kabza', grip, .0235, 'metal', .0045, seg=4, ang=25); prof('sarjor_taban', [(-.0195, -.1085), (-.071, -.0995), (-.073, -.106), (-.02, -.116)], .0245, 'poly', .0014, node='mag'); prof('sarjor', [(-.024, -.09), (-.062, -.084), (-.0655, -.101), (-.0265, -.109)], .017, 'steel', .001, node='mag')
    for s in (-1, 1):
        prof('yanak', [(-.013, -.014), (-.041, -.014), (-.0455, -.05), (-.0625, -.093), (-.0285, -.1), (-.0195, -.055)], .0035, 'wood', .0013, x=s * .0128, seg=3); checker('tirtik', [(-.0165, -.031), (-.0415, -.031), (-.058, -.082), (-.0275, -.088)], s * .0146, s, 'wood', 12, 26)
        for y, z in ((-.022, -.028), (-.0915, -.0445)): pin('vida', y, z, .0033, .0012, 'steel', x=s * .0148); box('yarik', s * .01545, y, z, .0003, .0009, .0052, 'poly', 0, rx=.5)
    gd = bez((.057, -.0085), (.0595, -.03), (.056, -.0435), (.036, -.0425), 9) + bez((.036, -.0425), (.018, -.0415), (.006, -.039), (-.004, -.028), 7)[1:]; tube('korkuluk', [(0, y, z) for z, y in gd], .0021, 'metal', 8, 2.1, ang=50)
    prof('tetik', [(.017, -.008), (.025, -.008), (.0265, -.016), (.023, -.024), (.0165, -.033), (.0135, -.032), (.0185, -.023), (.0195, -.016)], .0068, 'steel', .001, seg=3)
    prof('horoz', [(-.052, .012), (-.044, .014), (-.049, .033), (-.0575, .043), (-.0635, .0405), (-.0595, .0335), (-.0545, .025)], .0075, 'steel', .001, node='body'); prof('emniyet', [(-.042, .0), (-.036, .004), (-.012, .0045), (-.012, .001), (-.035, -.002), (-.04, -.005)], .003, 'steel', .0006, x=.0132); prof('surgu_mandal', [(.008, .003), (.03, .007), (.052, .0085), (.056, .0045), (.03, .002), (.01, -.0005)], .0025, 'steel', .0006, x=.0128)
    pin('sarjor_mandal', -.022, -.004, .0035, .029, 'steel'); pin('pim', .004, .03, .0019, .0245); pin('pim2', -.004, -.022, .0016, .0245)
elif kind == 'kales':
    w = .0165; rc = prof('govde', [(-.095, -.011), (.198, -.011), (.198, .034), (-.095, .034)], w * 2, 'metal', .0014)
    for s in (-1, 1):
        cut(rc, prof('c', [(.062, -.002), (.106, -.002), (.103, .013), (.065, .013)], .003, 'metal', 0, x=s * (w + .0002))); prof('ray', [(-.093, .031), (.196, .031), (.196, .0345), (-.093, .0345)], .0022, 'metal', .0005, x=s * (w + .0006))
        for z, y in ((-.082, .02), (-.082, 0), (.02, .001), (.036, -.004), (.125, .021), (.125, -.003), (.182, .022), (.182, .0), (-.05, -.003)): pin('percin', y, z, .003, .0012, 'metal', x=s * (w + .0005), bev=.0004)
    cv = [(-w + .001, 0), (w - .001, 0), (w - .001, .014)] + [((w - .001) * math.cos(a), .014 + .0175 * math.sin(a)) for a in [math.pi * i / 14 for i in range(1, 14)]] + [(-w + .001, .014)]
    ck = sect('kapak', [(x, y + .035) for x, y in cv], -.09, .128, 'metal', .0008, ang=28); cut(ck, box('c', -.014, .046, .083, .02, .0125, .068, 'metal', 0))
    for z in (-.072, -.055, -.038, .012, .03): sect('kaburga', [(x * 1.035, .035 + y * 1.035) for x, y in cv], z, z + .006, 'metal', .0009, ang=28)
    cy = lathe('mekanizma', [(.045, 0), (.045, .0092), (.118, .0092), (.118, 0)], 'steel', y=.0465, x=-.004, node='slide'); tube('kurma', [(-.012, .047, .1), (-.026, .047, .102), (-.036, .0485, .101), (-.0415, .049, .099)], .0042, 'steel', 12, ang=50, node='slide')
    prof('emniyet', [(-.03, .022), (-.022, .031), (.07, .026), (.074, .0195), (.068, .0185), (-.02, .0165)], .0018, 'steel', .0004, x=-w - .0022); pin('emniyet_mil', .024, -.024, .0058, .003, 'steel', x=-w - .002)
    # gez, gaz tüpü, namlu
    prof('gez_blok', [(.128, .034), (.2, .034), (.2, .06), (.176, .067), (.14, .073), (.128, .066)], .028, 'metal', .0018); prof('gez_yaprak', [(.13, .0835), (.182, .067), (.182, .071), (.131, .0895)], .0125, 'metal', .0005); gz = box('gez', 0, .0945, .133, .0135, .0125, .004, 'metal', .0005); cut(gz, prof('c', [(.12, .0955), (.146, .0955), (.146, .108), (.12, .108)], .0032, 'metal', 0)); box('gez_surgu', 0, .0765, .162, .0185, .0075, .008, 'metal', .0009)
    lathe('namlu', [(.19, .0112), (.4, .0104), (.401, .0088), (.7, .0082)], 'metal', y=.0315); lathe('gaz', [(.2, .0098), (.405, .0098), (.405, .0112), (.418, .0112)], 'metal', y=.0585)
    lathe('alt_el', [(.2, .0212), (.215, .0232), (.26, .0268), (.3, .0262), (.35, .0232), (.405, .0212), (.41, .0195)], 'wood', y=.0155, seg=32, sx=.93, sy=1.02, ang=40); lathe('ust_el', [(.21, .0178), (.225, .0188), (.375, .0182), (.388, .0165)], 'wood', y=.0565, seg=32, sy=.95, ang=40)
    for z, a in ((.199, .0235), (.408, .0215)): lathe('bilezik', [(z, .008), (z, a), (z + .012, a), (z + .012, .008)], 'metal', y=.0175, seg=32, bev=.0008, sy=1.08)
    prof('gaz_blok', [(.44, .022), (.476, .022), (.476, .043), (.46, .068), (.43, .071), (.414, .068), (.414, .05), (.43, .045)], .0205, 'metal', .003, seg=3); lathe('gaz_blok_b', [(.434, .0135), (.482, .0135)], 'metal', y=.0315, bev=.0012)
    prof('arpacik_blok', [(.622, .02), (.662, .02), (.662, .043), (.652, .075), (.632, .075), (.622, .045)], .0165, 'metal', .002, seg=3); lathe('arpacik_b', [(.616, .0128), (.668, .0128)], 'metal', y=.0315, bev=.0012); pin('ap', .078, .642, .0055, .02, 'metal')
    for s in (-1, 1): tube('kulak', [(s * .0085, .074, .642), (s * .0112, .084, .642), (s * .0112, .094, .642), (s * .008, .1035, .642)], .0028, 'metal', 10, ang=50)
    prof('arpacik', [(.6405, .072), (.6435, .072), (.6432, .1), (.6408, .1)], .0021, 'steel', .0002); lathe('agiz', [(.676, .0095), (.676, .0118), (.682, .0126), (.7, .0126), (.718, .0118)], 'metal', y=.0315, ang=30); mz = lathe('kompansator', [(.7, .0105), (.7, .0118), (.744, .0118), (.744, .0066), (.71, .0066), (.71, 0)], 'metal', y=.0315, ang=30); cut(mz, prof('c', [(.722, .05), (.76, .05), (.76, .018), (.741, .018)], .05, 'metal', 0)); lathe('harbi', [(.4, .0026), (.7, .0026), (.704, .0036), (.708, .0036), (.709, .002)], 'steel', y=.0135)
    # kabza, dipçik, tetik
    prof('kabza', [(-.072, -.009), (-.03, -.009)] + bez((-.03, -.009), (-.036, -.03), (-.05, -.055), (-.054, -.094), 8)[1:] + [(-.06, -.1), (-.088, -.095)] + bez((-.09, -.09), (-.082, -.06), (-.066, -.04), (-.072, -.012), 8), .029, 'poly2', .0085, seg=5, ang=25)
    for s in (-1, 1): checker('tirtik', [(-.043, -.028), (-.066, -.028), (-.0815, -.084), (-.0585, -.088)], s * .0137, s, 'poly2', 8, 20)
    loft('dipcik', [(-.094, .0145, .0145, .0185), (-.11, .013, .0152, .0205), (-.14, .0075, .0165, .0215), (-.2, -.006, .0175, .0285), (-.27, -.024, .0185, .0415), (-.325, -.0375, .019, .0535), (-.335, -.04, .0188, .0555)], 'wood', 32, .72, ang=45); loft('dipcik_plaka', [(-.334, -.04, .0194, .0563), (-.3385, -.0412, .0194, .0568), (-.34, -.0415, .018, .0555)], 'metal', 32, .72, ang=40); tube('kayis', [(.0175, -.008, -.27), (.026, -.012, -.262), (.026, -.024, -.262), (.026, -.024, -.29), (.026, -.012, -.29), (.0175, -.008, -.282)], .0017, 'metal', 8, ang=50)
    tube('korkuluk', [(0, y, z) for z, y in [(-.028, -.0115), (-.0255, -.03), (-.018, -.0435), (-.004, -.047), (.03, -.046), (.043, -.04), (.047, -.0265), (.0495, -.0115)]], .0019, 'metal', 8, 3.4, ang=50); prof('tetik', [(.0, -.009), (.01, -.009), (.0115, -.018), (.0085, -.027), (.0, -.037), (-.0035, -.0355), (.0028, -.026), (.0045, -.018)], .0075, 'steel', .001, seg=3); prof('sarjor_mandal', [(.044, -.011), (.053, -.011), (.055, -.03), (.0495, -.0455), (.0455, -.044), (.049, -.03)], .012, 'steel', .0009)
    # kavisli şarjör
    def arc(r, a0, a1, n=14): return [(.052 + .335 - r * math.cos(a) + 0, -.002 - r * math.sin(a)) for a in [a0 + (a1 - a0) * i / n for i in range(n + 1)]]
    A0, A1 = -.02, .62; F, K = arc(.27, A0, A1), arc(.335, A0, A1); prof('sarjor', F + K[::-1], .0245, 'metal', .0025, node='mag', seg=3, ang=25)
    for r in (.283, .295, .307, .319):
        f, k = arc(r - .0022, .16, A1 - .035), arc(r + .0022, .16, A1 - .035); prof('sarjor_oluk', f + k[::-1], .0272, 'metal', .0012, node='mag', ang=25)
    f, k = arc(.268, A1 - .02, A1 + .008, 3), arc(.3385, A1 - .02, A1 + .008, 3); prof('sarjor_taban', f + k[::-1], .0275, 'metal', .0012, node='mag')
else:
    rc = prof('govde', [(-.1, .004), (-.084, -.0125), (.158, -.0125), (.166, -.004), (.166, .043), (.158, .0485), (-.072, .0485), (-.094, .04)], .034, 'metal', .0042, seg=4); cut(rc, box('c', -.016, .032, .055, .014, .0165, .078, 'metal', 0), box('c', 0, -.012, .052, .02, .012, .085, 'metal', 0)); lathe('surgu', [(.012, 0), (.012, .0095), (.096, .0095), (.096, 0)], 'steel', y=.033, x=-.0055); box('kaldirici', 0, -.0085, .05, .017, .0018, .08, 'steel', .0004)
    lathe('namlu', [(.16, .0135), (.2, .0128), (.655, .0112), (.6575, .0112), (.6605, .0104), (.6605, .0092), (.6, .0092), (.6, 0)], 'metal', y=.0345, seg=36); lathe('boru', [(.16, .0118), (.556, .0118)], 'metal', y=.0085, seg=32); lathe('boru_kapak', [(.553, .0132), (.556, .0138), (.574, .0138), (.578, .012), (.58, .008), (.58, 0)], 'metal', y=.0085, seg=32, ang=30)
    for i in range(14): a = i / 14 * math.tau; box('t', math.sin(a) * .0137, .0085 + math.cos(a) * .0137, .565, .0013, .0013, .013, 'metal', 0)
    prof('bag', [(.535, -.004), (.55, -.004), (.55, .043), (.535, .043)], .0195, 'metal', .006, seg=4)
    box('serit', 0, .0513, .4, .0062, .0022, .5, 'metal', .0003)
    for i in range(12): box('ayak', 0, .0475, .17 + i * .0415, .0045, .0065, .011, 'metal', 0)
    lathe('arpacik', [(.6435, 0), (.6445, .0018), (.6465, .0026), (.6485, .0018), (.6495, 0)], 'brass', y=.0549, seg=14)
    pr = [(.246, .0165), (.25, .0215)]
    for i in range(11): z = .258 + i * .0145; pr += [(z, .0232), (z + .0085, .0232), (z + .0102, .0208), (z + .0128, .0208)]
    pr += [(.424, .0225), (.43, .0165)]; lathe('kizak', pr, 'wood', y=.0085, seg=36, sx=.96, node='mag', ang=30); 
    for s in (-1, 1): box('kol', s * .0135, .0085, .205, .0022, .008, .1, 'steel', .0004, node='mag')
    loft('dipcik', [(-.088, .016, .0165, .0265), (-.105, .0125, .0163, .0245), (-.135, .001, .0162, .0205), (-.165, -.0095, .0172, .0215), (-.21, -.02, .0185, .0285), (-.28, -.0345, .0195, .0435), (-.34, -.0455, .02, .056)], 'wood', 32, .82, ang=45); loft('lastik', [(-.34, -.0455, .0202, .0563), (-.345, -.0465, .0202, .0565), (-.3455, -.0466, .0188, .055), (-.3475, -.0469, .0188, .055), (-.348, -.047, .0202, .0565), (-.36, -.049, .02, .056), (-.366, -.05, .016, .05)], 'poly', 32, .82, ang=40)
    for s in (-1, 1): checker('tirtik', [(-.122, .009), (-.166, -.003), (-.172, -.018), (-.13, -.008)], s * .0158, s, 'wood', 16, 9, .0008)
    tube('korkuluk', [(0, y, z) for z, y in [(-.056, -.0125), (-.054, -.029), (-.046, -.042), (-.03, -.0455), (.0, -.0445), (.014, -.037), (.0205, -.024), (.023, -.0125)]], .002, 'metal', 8, 3, ang=50); prof('tetik', [(-.02, -.012), (-.01, -.012), (-.0085, -.02), (-.0115, -.028), (-.019, -.0375), (-.022, -.036), (-.0165, -.027), (-.015, -.02)], .0075, 'steel', .001, seg=3); prof('tetik_plaka', [(-.068, -.0105), (.034, -.0105), (.034, -.0145), (-.064, -.0145)], .021, 'metal', .0008); pin('emniyet', -.0035, -.038, .0042, .037, 'steel'); pin('pim', .0, .03, .0028, .0352); pin('pim2', .002, -.012, .0028, .0352)
    prof('fisek_tasiyici', [(-.052, -.004), (.092, -.004), (.092, .034), (-.052, .034)], .0025, 'poly', .001, x=.0185)
    for i in range(5):
        z = -.036 + i * .0275; bm = bmesh.new(); 
        for y0, y1, r, m in ((-.017, .031, .0102, 'red'), (.029, .0445, .0104, 'brass')):
            bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=r, radius2=r, depth=y1 - y0, matrix=Matrix.Translation(B(.0295, (y0 + y1) / 2, z))); obj('fisek', bm, m, bev=.0012, ang=30)
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=.0114, radius2=.0114, depth=.0018, matrix=Matrix.Translation(B(.0295, .0445, z))); obj('fisek_dip', bm, 'brass', bev=.0004); prof('halka', [(z - .0125, .004), (z + .0125, .004), (z + .0125, .015), (z - .0125, .015)], .0235, 'poly', .0095, x=.0295, seg=4)

# --- pah kır, düzelt, düğümlere birleştir ---
def finish(o):
    bpy.context.view_layer.objects.active = o; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if not o.name.startswith('tirtik') else None; bm.to_mesh(o.data); bm.free()
    if o['bev']: md = o.modifiers.new('bevel', 'BEVEL'); md.width = o['bev']; md.segments = o['seg']; md.limit_method = 'ANGLE'; md.angle_limit = math.radians(28); md.use_clamp_overlap = True; md.harden_normals = False
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(o['ang']))
lod = []
for o, n in P:
    c = o.copy(); c.data = o.data.copy(); COL.objects.link(c); lod.append(c)
for o, n in P: finish(o)
nodes = {}
for n in ('body', 'mag', 'slide'):
    L = [o for o, k in P if k == n]
    if not L: continue
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]; bpy.context.view_layer.objects.active = L[0]; bpy.ops.object.join(); L[0].name = n; nodes[n] = L[0]
# düşmanların elindeki sade sürüm (pahsız), malzeme rengiyle
HEX = dict(metal=(.018, .019, .023), steel=(.16, .165, .175), wood=(.17, .05, .016), poly=(.008, .008, .009), poly2=(.085, .024, .012), brass=(.6, .36, .1), red=(.35, .02, .015), paint=(.9, .9, .85))
bpy.ops.object.select_all(action='DESELECT'); keep = []
for c in lod:
    if any(c.name.startswith(q) for q in ('tirtik', 'yarik', 'vida', 'percin', 'nk', 'nokta', 'pim', 'ayak', 't.')) or c.name == 't': bpy.data.objects.remove(c); continue
    c.select_set(True); keep.append(c)
bpy.context.view_layer.objects.active = keep[0]; bpy.ops.object.join(); LO = keep[0]; LO.name = 'lod'; md = LO.modifiers.new('d', 'DECIMATE'); md.decimate_type = 'COLLAPSE'; tri = sum(len(p.vertices) - 2 for p in LO.data.polygons); md.ratio = min(1, 1900 / tri); LO.data = bpy.data.meshes.new_from_object(LO.evaluated_get(bpy.context.evaluated_depsgraph_get())); LO.modifiers.clear()
ca = LO.data.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
for p in LO.data.polygons:
    p.use_smooth = True
    for l in p.loop_indices: ca.data[l].color = (*HEX[LO.data.materials[p.material_index].name.split('.')[0]], 1)
LO.data.set_sharp_from_angle(angle=math.radians(40)); LO.hide_render = True
# --- tek atlas UV ---
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in nodes.values()]; bpy.context.view_layer.objects.active = nodes['body']; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0025, area_weight=.2); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0025, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
# --- malzemeler: yayım olarak renk ya da ORM verir, Cycles pişirir ---
def shader(m, mode, img):
    n0 = m.name.split('.')[0]; m.use_nodes = True; T = m.node_tree; T.nodes.clear(); N = lambda t, **k: (lambda q: [setattr(q, a, b) for a, b in k.items()] and q or q)(T.nodes.new(t)); L = T.links.new
    out_ = N('ShaderNodeOutputMaterial'); em = N('ShaderNodeEmission'); L(em.outputs[0], out_.inputs[0]); tx = N('ShaderNodeTexImage'); tx.image = img; T.nodes.active = tx
    geo = N('ShaderNodeNewGeometry'); bev = N('ShaderNodeBevel', samples=8); bev.inputs[0].default_value = .0016; dot = N('ShaderNodeVectorMath', operation='DOT_PRODUCT'); L(geo.outputs['True Normal'], dot.inputs[0]); L(bev.outputs[0], dot.inputs[1]); tc = N('ShaderNodeTexCoord')
    def noise(scale, det=4, st=None):
        n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = det; mp = N('ShaderNodeMapping'); L(tc.outputs['Object'], mp.inputs[0]); mp.inputs['Scale'].default_value = st or (1, 1, 1); L(mp.outputs[0], n.inputs['Vector']); return n.outputs[0]
    def mth(op, a, b=None, cl=False):
        q = N('ShaderNodeMath', operation=op, use_clamp=cl)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            else: L(v, q.inputs[i])
        return q.outputs[0]
    def rng(v, a, b, c=0, d=1): q = N('ShaderNodeMapRange'); L(v, q.inputs[0]); [setattr(q.inputs[i + 1], 'default_value', x) for i, x in enumerate((a, b, c, d))]; return q.outputs[0]
    def mix(f, a, b):
        q = N('ShaderNodeMix', data_type='RGBA'); s = [i for i in q.inputs if i.enabled]
        for i, v in zip(s, (f, a, b)):
            if isinstance(v, (int, float)): i.default_value = v
            elif isinstance(v, tuple): i.default_value = (*v, 1)
            else: L(v, i)
        return [o for o in q.outputs if o.enabled][0]
    edge = mth('MULTIPLY', rng(dot.outputs['Value'], .995, .86), rng(noise(160), .38, .62)); ao = N('ShaderNodeAmbientOcclusion', samples=16); ao.inputs['Distance'].default_value = .014; occ = rng(ao.outputs['AO'], .1, .85, .28, 1); dirt = noise(55, 6); scr = rng(noise(300, 2, (1, .05, 1)), .66, .72); grain = mth('ADD', mth('MULTIPLY', noise(38, 8, (3, .16, 1.4)), .75), mth('MULTIPLY', noise(420, 3, (1, .035, 1)), .25))
    base = HEX[n0]; bright = (.36, .37, .385)
    if n0 == 'wood': col = mix(rng(grain, .36, .64), (.075, .02, .007), (.36, .125, .04)); col = mix(mth('MULTIPLY', edge, .55), col, (.5, .25, .11)); rough = rng(grain, .3, .7, .5, .34); metal = 0
    elif n0 in ('metal', 'steel', 'brass'):
        dk = tuple(c * .72 for c in base); lt = tuple(c * 1.35 for c in base); col = mix(rng(dirt, .35, .65), dk, lt); w = mth('ADD', mth('MULTIPLY', edge, .8), mth('MULTIPLY', scr, .16), True); col = mix(w, col, bright if n0 != 'brass' else (.8, .55, .22)); rough = mth('SUBTRACT', rng(dirt, .3, .7, .32, .5), mth('MULTIPLY', w, .12)); metal = rng(w, 0, 1, .75 if n0 == 'metal' else 1, 1)
    else: col = mix(rng(dirt, .3, .7), tuple(c * .75 for c in base), tuple(c * 1.3 for c in base)); col = mix(mth('MULTIPLY', edge, .3), col, tuple(min(1, c * 2 + .05) for c in base)); rough = rng(dirt, .3, .7, .55, .75) if n0 != 'poly2' else rng(dirt, .3, .7, .3, .45); metal = 0
    if mode == 'c':
        q = N('ShaderNodeVectorMath', operation='SCALE'); L(col, q.inputs[0]); L(occ, q.inputs['Scale']); L(q.outputs[0], em.inputs[0])
    else:
        q = N('ShaderNodeCombineColor'); 
        for i, v in enumerate((occ, rough, metal)): 
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            else: L(v, q.inputs[i])
        L(q.outputs[0], em.inputs[0])
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 12; sc.cycles.use_denoising = False; sc.render.bake.margin = 5; sc.render.bake.use_clear = False; IM = {}
for mode in 'cr':
    im = IM[mode] = bpy.data.images.new('t_' + mode, RES, RES, alpha=False); im.colorspace_settings.name = 'sRGB' if mode == 'c' else 'Non-Color'
    for m in MATS.values(): shader(m, mode, im)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in nodes.values()]; bpy.context.view_layer.objects.active = nodes['body']; bpy.ops.object.bake(type='EMIT')
# --- son malzeme + dışa aktarım ---
F = bpy.data.materials.new('silah'); F.use_nodes = True; T = F.node_tree; bs = next(n for n in T.nodes if n.type == 'BSDF_PRINCIPLED'); a = T.nodes.new('ShaderNodeTexImage'); a.image = IM['c']; T.links.new(a.outputs[0], bs.inputs['Base Color']); b = T.nodes.new('ShaderNodeTexImage'); b.image = IM['r']; s = T.nodes.new('ShaderNodeSeparateColor'); T.links.new(b.outputs[0], s.inputs[0]); T.links.new(s.outputs[1], bs.inputs['Roughness']); T.links.new(s.outputs[2], bs.inputs['Metallic'])
for o in nodes.values(): o.data.materials.clear(); o.data.materials.append(F)
VM = bpy.data.materials.new('renk'); LO.data.materials.clear(); LO.data.materials.append(VM)
for im in IM.values(): im.pack()
for o in list(COL.objects):
    if o not in nodes.values() and o != LO: bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=os.path.join(out, kind + '.glb'), export_format='GLB', use_selection=True, export_image_format='JPEG', export_image_quality=80, export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True)
print('UCGEN', kind, {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in nodes.items()}, 'lod', sum(len(p.vertices) - 2 for p in LO.data.polygons))
# --- önizleme ---
LO.location.x = 50; w_ = bpy.data.worlds.new('w'); sc.world = w_; w_.use_nodes = True; w_.node_tree.nodes['Background'].inputs[0].default_value = (.05, .055, .07, 1); cx = {'tabanca': .12, 'kales': .19, 'pompali': .15}[kind]; ln = {'tabanca': .46, 'kales': 1.2, 'pompali': 1.12}[kind]
def light(loc, e, sz, c): d = bpy.data.lights.new('l', 'AREA'); d.energy = e; d.size = sz; d.color = c; o = bpy.data.objects.new('l', d); o.location = B(*loc); o.rotation_euler = (Vector(B(0, 0, cx)) - o.location).to_track_quat('-Z', 'Y').to_euler(); COL.objects.link(o)
light((-1.1, 1.2, cx + .5), 26, .5, (1, .8, .6)); light((-.5, .5, cx - 1.3), 18, .4, (.6, .75, 1)); light((.6, 1.4, cx), 14, 1, (1, 1, 1)); light((-1.4, -.3, cx), 5, 1.2, (1, 1, 1))
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); COL.objects.link(cam); sc.camera = cam; cd.lens = 70; dv = Vector((-.86, .24, .42)).normalized() * ln * 2.15; cam.location = B(dv.x, dv.y, cx + dv.z); cam.rotation_euler = (Vector(B(0, -.03 if kind != 'tabanca' else -.025, cx)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.resolution_x = 1100; sc.render.resolution_y = 560; sc.cycles.samples = 40; sc.render.filepath = os.path.join(out, kind + '.png'); sc.view_settings.view_transform = 'AgX'; bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, kind + '.blend'), compress=True); bpy.ops.render.render(write_still=True)
