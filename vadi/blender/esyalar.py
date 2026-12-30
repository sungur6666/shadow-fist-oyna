# Oyundaki eşyaları Blender'da modeller: python esyalar.py <çıktı> <ad...>  ; her eşya malzemesine göre parçalı yazılır
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from ortak import *
bpy.ops.wm.read_factory_settings(use_empty=True); OUT = sys.argv[1]; WANT = sys.argv[2:]; UV = dict(wood=2, lacquer=2, metal=2, paint=2, gloss=2, plaster=5, marble=3.2, leaf=1.5, corr=1.6, glow=1)
P = []; WH = A([1., 1, 1])
def poly(q, pts):                                          # 2B çokgen uzaklığı
    pts = A(pts, float); d = np.full(q.shape[:-1], 1e9); s = np.ones(q.shape[:-1])
    for i in range(len(pts)):
        a, b = pts[i], pts[i - 1]; e = b - a; w = q - a; t = np.clip((w @ e) / (e @ e), 0, 1); d = np.minimum(d, ((w - e * t[..., None]) ** 2).sum(-1)); c1 = q[..., 1] >= a[1]; c2 = q[..., 1] < b[1]; c3 = e[0] * w[..., 1] > e[1] * w[..., 0]; s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)
def put(v, n, t, mat, col, tint, us=1):
    col = np.tile(lin(col) if isinstance(col, int) else col, (len(v), 1)) if not (isinstance(col, np.ndarray) and col.ndim == 2) else col; P.append(dict(v=v, n=n, t=t, mat=mat, c=col, tint=np.full(len(v), float(tint)), us=us))
def S(f, lo, hi, h, tris, mat, col=WH, tint=0, us=1, cf=None):
    q = sculpt('p', f, lo, hi, h, tris); bpy.data.objects.remove(q['o']); put(q['v'], q['n'], q['t'], mat, cf(q['v']) if cf else col, tint, us)
def B(c, s, mat, col=WH, tint=0, bev=.006, rot=None, seg=1, us=1, taper=None):   # pahlı kutu (bmesh)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
        if taper and v.co.y < 0: v.co.x *= taper; v.co.z *= taper
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, min(s) * .45), segments=seg, affect='EDGES', profile=.5)
    if rot is not None: bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix([list(r) for r in rot]).to_3x3())
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(c)); fromb(bm, mat, col, tint, 40, us)
def fromb(bm, mat, col, tint, ang, us=1):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(ang)); me.calc_loop_triangles(); L = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', L); cn = np.empty(len(me.loops) * 3); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    put(co[vi[L]], cn[L], np.arange(len(L)).reshape(-1, 3), mat, col, tint, us); bpy.data.meshes.remove(me)
def lathe(pr, mat, col=WH, tint=0, seg=24, c=(0, 0, 0), ang=35, ax='y', us=1):   # (yükseklik, yarıçap)
    bm = bmesh.new(); R = []
    for y, r in pr: R.append([bm.verts.new((math.sin(i / seg * math.tau) * r, y, math.cos(i / seg * math.tau) * r)) for i in range(seg)] if r > 1e-5 else [bm.verts.new((0, y, 0))])
    for p, q in zip(R, R[1:]):
        for i in range(seg):
            j = (i + 1) % seg; f = list(dict.fromkeys([p[i % len(p)], p[j % len(p)], q[j % len(q)], q[i % len(q)]]))
            if len(f) > 2: bm.faces.new(f)
    for r in (R[0], R[-1]):
        if len(r) > 1: bm.faces.new(r)
    if ax == 'x': bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.pi / 2, 3, 'Z'))
    if ax == 'z': bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(c)); fromb(bm, mat, col, tint, ang, us)
def ry(a): c, s = math.cos(a), math.sin(a); return A([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return A([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def rx(a): c, s = math.cos(a), math.sin(a); return A([[1, 0, 0], [0, c, -s], [0, s, c]])
RN = np.random.default_rng(5)
# ---------------- eşyalar ----------------
def araba():
    pr = [(-2.3, .31), (2.27, .31), (2.35, .4), (2.36, .6), (2.27, .73), (1.95, .8), (1.15, .925), (.6, .95), (-1.4, .97), (-2.1, .945), (-2.32, .88), (-2.37, .6), (-2.36, .4)]; cb = [(-1.68, .92), (-1.06, 1.39), (-.8, 1.45), (.2, 1.455), (.46, 1.4), (1.24, .9)]
    def low(p): x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; w = .905 - .085 * np.abs(z / 2.36) ** 5 - .055 * ((y - .66) / .34) ** 2 - .012 * sm(.68, .64, y) + .012 * np.exp(-(((np.hypot(np.abs(z) - 1.42, y - .34) - .41) / .035) ** 2)); d = smax(poly(np.stack([z, y], -1), pr), x - w, .07); d = smax(d, -np.maximum(np.hypot(np.abs(z) - 1.42, y - .34) - .395, .56 - x), .012); return d - .012 * sm(.3, .8, z) * sm(.62, .5, x) * sm(.8, .95, y + .1 * z)
    def cab(p): x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; return smax(poly(np.stack([z, y], -1), cb), x - (.8 - .31 * (y - .95) - .04 * (z / 1.3) ** 2), .075)
    def win(p): x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; q = np.stack([z, y], -1); s = np.minimum(np.minimum(poly(q, [(.11, 1.0), (.11, 1.375), (.36, 1.355), (.86, 1.0)]), poly(q, [(.03, 1.0), (.03, 1.375), (-.7, 1.375), (-.82, 1.0)])), poly(q, [(-.89, 1.0), (-.77, 1.365), (-.9, 1.34), (-1.3, 1.0)])); f = np.maximum(np.maximum(x - (.66 - .28 * (y - .95)), np.abs(y - 1.185) - .19), .28 - np.abs(z + .1) + .55 * (1.4 - y) * 0); f = np.where(z > 0, np.maximum(f, .36 + (1.4 - y) * .9 - z), np.maximum(f, z + .98 + (1.4 - y) * .75)); return np.minimum(np.maximum(s, .5 - x), f) - .012
    body = lambda p: smin(low(p), cab(p), .012)
    S(body, [-.95, .25, -2.42], [.95, 1.5, 2.42], .02, 4600, 'gloss', WH, 1); S(lambda p: smax(np.maximum(np.abs(cab(p) - .007) - .008, .985 - p[..., 1]), win(p), .004), [-.82, .96, -1.7], [.82, 1.48, 1.25], .0125, 1500, 'gloss', 0x07090d)
    side = lambda p: np.abs(np.minimum(low(p), cab(p)) - .0015) - .0025
    for z0, y1 in ((.98, .93), (.07, .985), (-.86, .985)):
        for s in (-1, 1): S(lambda p: np.maximum(np.maximum(side(p), np.abs(p[..., 2] - z0 + .12 * (z0 < -.5) * sm(.8, .5, p[..., 1])) - .004), np.maximum(.42 - p[..., 1], p[..., 1] - y1)), [min(s * .7, s * .93), .4, z0 - .16], [max(s * .7, s * .93), 1.0, z0 + .05], .0055, 90, 'paint', 0x050505)
    for s in (-1, 1):
        for k in (-1.42, 1.42):
            tyre = [(-.1, .2), (-.105, .3), (-.085, .332), (-.06, .34), (.06, .34), (.085, .332), (.105, .3), (.1, .2)]; lathe(tyre, 'paint', 0x0c0c0d, 0, 20, (s * .78, .34, k), 30, 'x'); lathe([(-.07 * s, .205), (.09 * s, .205), (.1 * s, .195), (.088 * s, .18), (.05 * s, .165), (.05 * s, .06), (.085 * s, .05), (.09 * s, 0)], 'metal', 0x9aa0a6, 0, 16, (s * .78 - s * .0, .34, k), 30, 'x')
            for i in range(5): a = i / 5 * math.tau; B((s * .858, .34 + math.cos(a) * .115, k + math.sin(a) * .115), (.03, .15, .042), 'metal', 0xb4bac0, 0, .008, rx(-a) if 1 else None)
        B((s * .985, .98, .82), (.17, .115, .1), 'gloss', WH, 1, .03); B((s * .9, .95, .84), (.09, .03, .05), 'paint', 0x0a0a0a)
        for z in (.2, -.72): B((s * .912, .845, z), (.022, .024, .17), 'metal', 0xaab0b6, 0, .008)
        B((s * .9, .52, 0), (.02, .05, 2.1), 'paint', 0x111214, 0, .008); B((s * .64, .645, 2.3), (.43, .15, .1), 'metal', 0x6a7076, 0, .02, ry(s * .12)); B((s * .86, .64, 2.22), (.1, .13, .16), 'gloss', 0xb8560f, 0, .02, ry(s * .5))
        B((s * .62, .78, -2.335), (.46, .17, .07), 'gloss', 0x5c0708, 0, .02, ry(-s * .08)); B((s * .55, .33, -2.36), (.05, .05, .12), 'metal', 0x555555, 0, .02)
    for i in range(5): B((0, .59 + i * .03, 2.352), (.72, .011, .03), 'metal', 0xa2a8ae, 0, 0)
    B((0, .65, 2.335), (.76, .19, .04), 'paint', 0x08080a, 0, .012); B((0, .755, 2.32), (.78, .018, .06), 'metal', 0xc2c8ce, 0, .006)
    for z, r in ((2.37, 0), (-2.37, 0)): B((0, .43, z), (1.72, .15, .12), 'paint', 0x15161a, 0, .035, None, 3); B((0, .5, z * 1.012), (1.66, .02, .1), 'metal', 0xa0a6ac, 0, .006)
    B((0, .44, 2.44), (.52, .115, .012), 'paint', 0xdcdcd8, 0, .003); B((0, .77, -2.372), (.52, .115, .012), 'paint', 0xdcdcd8, 0, .003); B((-.236, .44, 2.443), (.045, .11, .012), 'paint', 0x1a3a9a, 0, .002)
    for s in (-1, 1): B((s * .3, .955, 1.13), (.5, .008, .014), 'paint', 0x050505, 0, .003, ry(s * .1) @ rz(s * .06))
def araba_isik():
    for s in (-1, 1): S(lambda p: ell(p, [s * .64, .645, 2.335], [.19, .062, .045]), [s * .64 - .2, .57, 2.28], [s * .64 + .2, .72, 2.39], .012, 220, 'glow', 0xfff0cc); B((s * .62, .8, -2.365), (.4, .06, .03), 'glow', 0xb01414, 0, .01)
def masa():
    B((0, .985, 0), (1, .03, 1), 'lacquer', WH, 1, .008); 
def masa_ayak():                                           # birim yükseklik, tornalı ayak
    lathe([(0, .02), (.012, .03), (.05, .032), (.08, .022), (.1, .02), (.2, .024), (.55, .036), (.7, .038), (.74, .028), (.76, .038), (.79, .038), (.8, .03)], 'lacquer', WH, 1, 14); B((0, .9, 0), (.075, .2, .075), 'lacquer', WH, 1, .006)
def sandalye():
    S(lambda p: smax(rbox(p, [0, .455, .01], [.215, .021, .21], .02) + 0, np.hypot(p[..., 0], p[..., 2] - .03) - .262, .02) + .012 * np.exp(-((p[..., 0] / .13) ** 2 + ((p[..., 2] - .02) / .12) ** 2)) * (p[..., 1] > .45), [-.24, .42, -.22], [.24, .49, .25], .009, 420, 'lacquer', WH, 1)
    def fr(p): x = np.abs(p[..., 0]); q = np.stack([x, p[..., 1], p[..., 2]], -1); d = cap(q, [.2, .0, -.23], [.185, .47, -.185], .0125, .017); d = smin(d, cap(q, [.185, .47, -.185], [.185, .8, -.235], .017, .0145), .01); a = np.arctan2(p[..., 1] - .8, x); r = np.hypot(x, p[..., 1] - .8); arc = np.hypot(r - .185, p[..., 2] + .235 + .06 * np.maximum(0, p[..., 1] - .8)) - .0145; d = smin(d, np.where(p[..., 1] > .79, arc, 9.), .004); r2 = np.hypot(x, p[..., 1] - .72); arc2 = np.hypot(r2 - .115, p[..., 2] + .222) - .0095; d = np.minimum(d, np.where(p[..., 1] > .715, arc2, 9.)); return np.minimum(d, cap(q, [.115, .72, -.222], [.1, .47, -.185], .0095))
    S(fr, [-.23, -.01, -.29], [.23, 1.03, -.15], .0085, 1300, 'lacquer', WH, 1); S(lambda p: cap(np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1), [.195, 0, .205], [.165, .445, .165], .0115, .018), [-.23, -.01, .13], [.23, .46, .23], .008, 300, 'lacquer', WH, 1); S(lambda p: np.hypot(np.hypot(p[..., 0], p[..., 2] + .01) - .185, p[..., 1] - .2) - .009, [-.21, .18, -.21], [.21, .22, .19], .007, 420, 'lacquer', WH, 1)
def koltuk():                                              # kapitone deri koltuk
    btn = [(x, y) for j, y in enumerate((.62, .8, .98, 1.16)) for x in ((-.24, 0, .24) if j % 2 == 0 else (-.13, .13))]
    def back(p): d = rbox(p, [0, .82, -.3], [.385, .53, .085], .07); d = smin(d, cap(p, [-.34, 1.33, -.33], [.34, 1.33, -.33], .075), .03); q = p - A([0, 0, 0]); b = np.min([np.hypot(p[..., 0] - x, p[..., 1] - y) for x, y in btn], 0); return d + np.where(p[..., 2] > -.3, .03 * np.exp(-(b / .045) ** 2) - .012 * np.cos(np.minimum(b, .14) / .14 * 3.14), 0)
    S(back, [-.45, .25, -.45], [.45, 1.43, -.17], .016, 1900, 'paint', WH, 1); S(lambda p: rbox(p, [0, .235, 0], [.36, .13, .34], .03), [-.38, .08, -.36], [.38, .39, .36], .02, 300, 'paint', WH, 1); S(lambda p: rbox(p, [0, .43, .06], [.3, .075, .31], .055) - .018 * np.exp(-((p[..., 0] / .2) ** 2 + ((p[..., 2] - .05) / .2) ** 2)), [-.33, .33, -.28], [.33, .55, .4], .016, 700, 'paint', WH, 1)
    for s in (-1, 1): S(lambda p: smin(rbox(p, [s * .4, .4, .03], [.055, .3, .34], .04), np.maximum(np.hypot(p[..., 0] - s * .415, p[..., 1] - .69) - .095, np.abs(p[..., 2] - .03) - .365), .03), [s * .4 - .14, .08, -.36], [s * .4 + .14, .81, .42], .016, 700, 'paint', WH, 1); [B((s * .4, .05, z), (.065, .1, .065), 'lacquer', 0x9a6a50, 0, .01, None, 2, 1, .7) for z in (-.28, .33)]
    for x, y in btn: S(lambda p: ell(p, [x, y, -.235], [.017, .017, .012]), [x - .02, y - .02, -.26], [x + .02, y + .02, -.21], .006, 40, 'paint', WH, 1)
    for s in (-1, 1):
        for i in range(9): a = i / 9 * math.tau; B((s * .415 + math.cos(a) * .07, .69 + math.sin(a) * .07, .397), (.014, .014, .01), 'metal', 0xb08a3a, 0, 0)
def cay():
    lathe([(0, .03), (.003, .045), (.01, .058), (.012, .058), (.006, .042), (.005, 0)], 'metal', 0xc84036, 0, 26); lathe([(.008, .02), (.012, .0215), (.03, .0265), (.045, .0245), (.058, .019), (.066, .0195), (.066, 0)], 'glow', 0x9a2c08, 0, 20); lathe([(.066, .0198), (.092, .0285), (.093, .0272), (.068, .0185)], 'gloss', 0xaab4bc, 0, 20); S(lambda p: np.minimum(ell(p, [.036, .017, .022], [.008, .003, .012]), cap(p, [.034, .017, .015], [.02, .028, -.045], .0017)), [.01, .008, -.05], [.05, .034, .04], .0028, 160, 'metal', 0xc8ccd0)
def varil():
    pr = [(0, 0), (0, .285), (.004, .3), (.018, .304), (.03, .3), (.036, .291)]
    for y0 in (.3, .6): pr += [(y0 - .03, .291), (y0 - .012, .304), (y0 + .012, .304), (y0 + .03, .291)]
    pr += [(.865, .291), (.872, .3), (.884, .304), (.897, .3), (.9, .29), (.882, .284), (.88, 0)]; lathe(pr, 'metal', WH, 1, 36, (0, 0, 0), 30); lathe([(.88, .03), (.892, .03), (.895, .024), (.895, 0)], 'metal', 0x8a8a86, 0, 14, (.17, 0, .06)); lathe([(.88, .018), (.89, .018), (.89, 0)], 'metal', 0x8a8a86, 0, 12, (-.19, 0, -.04))
    for i, (w, h, y) in enumerate([(.2, .2, .45)]): S(lambda p: np.maximum(np.abs(np.hypot(p[..., 0], p[..., 2]) - .2925) - .0025, np.abs(p[..., 0]) + np.abs(p[..., 1] - y) - .115), [-.13, y - .13, .2], [.13, y + .13, .31], .007, 200, 'paint', 0xe8a812); S(lambda p: np.maximum(np.abs(np.hypot(p[..., 0], p[..., 2]) - .295) - .002, smin(np.hypot(p[..., 0], p[..., 1] - y + .03) - .03, poly(np.stack([p[..., 0], p[..., 1]], -1), [(-.026, y - .02), (.026, y - .02), (.004, y + .06)]), .01)), [-.06, y - .08, .25], [.06, y + .08, .31], .005, 120, 'paint', 0x0a0a0a)
def sandik():                                              # 1 m birim sandık
    B((0, .5, 0), (.93, .93, .93), 'wood', 0x8a8078, 1, 0)
    for f in range(4):
        R = ry(f * math.pi / 2)
        for i in range(5): g = RN.uniform(.78, 1.05); y = .1 + i * .2; B(R @ A([0, y, .47 + RN.uniform(-.004, .004)]), (.9, .188, .03), 'wood', WH * g, 1, .005, R, 1, 1)
        for s in (-1, 1): B(R @ A([s * .445, .5, .49]), (.11, 1., .028), 'wood', WH * .92, 1, .006, R, 1)
        for y in (.05, .95): B(R @ A([0, y, .4915]), (.8, .1, .026), 'wood', WH * 1.02, 1, .006, R, 1)
        L = math.hypot(.8, .8); B(R @ A([0, .5, .489]), (.09, L * .97, .022), 'wood', WH * .9, 1, .005, R @ rz(math.pi / 4 * (1 if f % 2 else -1)), 1)
        for x in (-.445, .445):
            for y in (.05, .14, .86, .95): B(R @ A([x + .02 * (1 if y < .5 else -1), y, .506]), (.014, .014, .006), 'metal', 0x4a4844, 0, 0, R, 1)
    for i in range(5): B((0, .985, -.4 + i * .2), (.97, .028, .19), 'wood', WH * RN.uniform(.8, 1.05), 1, .005, None, 1)
def konteyner():                                           # 7.4 x 2.6 x 2.5, uzun kenar x
    L, H, D = 7.4, 2.6, 2.5; n = 18
    for s in (-1, 1):
        bm = bmesh.new(); pts = []; w = (L - .3) / n
        for i in range(n): x = -(L - .3) / 2 + i * w; pts += [(x, 0), (x + w * .3, 0), (x + w * .5, -.045), (x + w * .8, -.045)]
        pts += [((L - .3) / 2, 0)]; r = [[bm.verts.new((x, y, s * (D / 2 - .03 + o))) for x, o in pts] for y in (.14, 1.3, 2.46)]
        for a, b in zip(r, r[1:]):
            for i in range(len(a) - 1): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]) if s > 0 else (b[i], b[i + 1], a[i + 1], a[i]))
        k = len(P); fromb(bm, 'metal', WH, 1, 20); q = P[k]
        if (q['n'][:, 2] * s).mean() < 0: q['n'] *= -1; q['t'] = q['t'][:, ::-1]
        for y, h in ((.07, .14), (2.53, .14)): B((0, y, s * (D / 2 - .04)), (L - .2, h, .08), 'metal', WH * .8, 1, .012)
    n = 9; B((-L / 2 + .07, 1.3, 0), (.05, 2.4, D - .2), 'metal', WH * .75, 1, 0)
    for i in range(n): B((-L / 2 + .045, 1.3, -1.02 + i * .255), (.06, 2.3, .13), 'metal', WH, 1, 0)
    B((0, 2.57, 0), (L - .1, .05, D - .1), 'metal', WH * .7, 1, .01)
    for i in range(10): B((-3.2 + i * .711, 2.6, 0), (.3, .03, D - .3), 'metal', WH * .85, 1, 0)
    for x in (-1, 1):
        for z in (-1, 1): B((x * (L / 2 - .07), 1.3, z * (D / 2 - .07)), (.14, 2.6, .14), 'metal', WH * .85, 1, .015); [B((x * (L / 2 - .08), y, z * (D / 2 - .08)), (.19, .16, .19), 'metal', 0x4a4a48, 0, .02) for y in (.08, 2.53)]
    for y in (.08, 2.52): B((L / 2 - .05, y, 0), (.1, .15, D - .2), 'metal', WH * .85, 1, .015)
    for s in (-1, 1):                                      # kapılar, sürgü milleri
        B((L / 2 - .05, 1.3, s * .57), (.05, 2.26, 1.1), 'metal', WH * .95, 1, .02)
        for y in (.6, 1.3, 2.0): B((L / 2 - .02, y, s * .57), (.03, .42, .92), 'metal', WH, 1, .02, None, 1)
        for z in (.24, .86): lathe([(.1, .02), (2.5, .02)], 'metal', 0x9a9c9c, 0, 6, (L / 2 + .035, 0, s * z)); [B((L / 2 + .03, y, s * z), (.05, .06, .1), 'metal', 0x7c7e7e, 0, 0) for y in (.18, .9, 1.7, 2.42)]; B((L / 2 + .06, 1.12, s * (z + .13)), (.025, .035, .34), 'metal', 0x8a8c8c, 0, .008, None, 1)
        for y in (.35, 1.3, 2.25): B((L / 2 - .01, y, s * 1.14), (.05, .14, .06), 'metal', 0x5a5a58, 0, 0)
    B((L / 2 - .003, 2.0, -.57), (.006, .3, .5), 'paint', 0xd8d8d4, 0, 0)
def selvi():                                               # birim boy (yükseklikle ölçeklenir)
    def f(p): y = p[..., 1]; a = np.arctan2(p[..., 0], p[..., 2]); r = np.interp(y, [.05, .1, .2, .4, .6, .8, .93, 1], [.03, .085, .112, .118, .098, .062, .026, .002]); n = noise3(p * A([1, .45, 1]), 62) * .016 + noise3(p * A([1, .5, 1]), 140, 4) * .009 + .008 * np.sin(a * 5 + y * 14); return (np.hypot(p[..., 0], p[..., 2]) - r - n * np.minimum(1, r / .05)) * .7
    S(f, [-.16, .03, -.16], [.16, 1.02, .16], .0088, 2600, 'leaf', WH, 1, 3, None); lathe([(0, .03), (.02, .022), (.1, .017)], 'wood', 0x9a7a60, 0, 10)
def noise3(p, f, s=0): x, y, z = p[..., 0] * f + s, p[..., 1] * f + s * 1.7, p[..., 2] * f + s * .6; return (np.sin(x + 1.7 * np.sin(y * 1.3 + z)) + np.sin(y * 1.1 + 1.3 * np.sin(z * 1.7 + x)) + np.sin(z * 1.2 + 1.5 * np.sin(x * 1.1 + y))) / 3
def direk():                                               # sokak lambası, kol +x yönünde
    lathe([(0, .17), (.05, .17), (.07, .14), (.32, .125), (.36, .15), (.4, .15), (.44, .1), (.5, .078), (1.1, .07), (1.13, .085), (1.17, .085), (1.2, .068), (4.6, .05), (4.63, .066), (4.68, .066), (4.7, .045), (4.95, .04), (5.02, .055), (5.09, .03), (5.14, 0)], 'metal', WH, 1, 16)
    S(lambda p: np.minimum(np.where(p[..., 0] < .62, np.hypot(np.hypot((p[..., 0] - .62) / 1.0, (p[..., 1] - 4.55) / .62) * .62 - .39, p[..., 2]) - .021, cap(p, [.6, 4.94, 0], [1.12, 4.94, 0], .021)), cap(p, [.03, 4.62, 0], [.5, 4.9, 0], .012)), [0, 4.5, -.05], [1.16, 5.0, .05], .013, 520, 'metal', WH, 1); lathe([(4.96, .03), (4.95, .06), (4.9, .1), (4.86, .23), (4.845, .235), (4.85, .215), (4.885, .1)], 'metal', WH, 1, 22, (1.1, 0, 0))
def direk_isik(): S(lambda p: ell(p, [1.1, 4.85, 0], [.13, .075, .13]), [.95, 4.76, -.15], [1.25, 4.94, .15], .016, 260, 'glow', WH, 1)
def sarkit():                                              # emaye sarkıt abajur; ağız y=0
    lathe([(0, .285), (.004, .292), (.012, .285), (.05, .22), (.1, .13), (.13, .06), (.16, .045), (.2, .04), (.21, .012), (.25, .008)], 'metal', WH, 1, 28); lathe([(.002, .28), (.045, .212), (.095, .122), (.12, .05), (.12, 0)][::-1], 'paint', 0xe8e0cc, 0, 28)
def ampul(): S(lambda p: smin(L2(p - A([0, .03, 0])) - .042, cap(p, [0, .05, 0], [0, .1, 0], .02), .02), [-.06, -.03, -.06], [.06, .13, .06], .008, 260, 'glow', WH, 1)
def fener():                                               # duvar feneri; gövde merkezi (0,0,0)
    B((0, -.17, 0), (.22, .03, .22), 'metal', 0x23262a, 0, .008); B((0, .17, 0), (.27, .03, .27), 'metal', 0x23262a, 0, .008); lathe([(.185, .16), (.25, .06), (.27, .05), (.3, .03), (.33, .035), (.36, 0)], 'metal', 0x23262a, 0, 4, (0, 0, 0), 20); lathe([(-.185, .05), (-.23, .02), (-.25, 0)], 'metal', 0x23262a, 0, 10)
    for x in (-1, 1):
        for z in (-1, 1): B((x * .1, 0, z * .1), (.018, .33, .018), 'metal', 0x23262a, 0, .004, None, 1)
    S(lambda p: rbox(p, [0, 0, 0], [.088, .155, .088], .02), [-.1, -.17, -.1], [.1, .17, .1], .02, 160, 'glow', WH, 1)
def sutun():                                               # birim yarıçap .3, boy 1 (y ölçeklenmez parçalar: taban, başlık)
    lathe([(0, .4), (.1, .4), (.1, .36), (.13, .385), (.18, .385), (.21, .35), (.22, .335), (.25, .35), (.29, .35), (.32, .31), (.36, .3)], 'plaster', WH, 1, 28)
def sutun_govde():                                         # yivli gövde
    n = 20; bm = bmesh.new(); R = []
    for y in (0, .02, .06, .5, .94, .98, 1):
        k = 0 if y in (0, .02, .98, 1) else 1; r = .3 * (1 - .13 * y ** 1.6); R.append([bm.verts.new((math.sin(a) * q, y, math.cos(a) * q)) for i in range(n) for a, q in ((math.tau * i / n, r), (math.tau * (i + .3) / n, r - k * .014), (math.tau * (i + .6) / n, r - k * .014), (math.tau * (i + .9) / n, r))])
    for p, q in zip(R, R[1:]):
        for i in range(n * 4): j = (i + 1) % (n * 4); bm.faces.new((p[i], p[j], q[j], q[i]))
    fromb(bm, 'plaster', WH, 1, 28)
def sutun_baslik():                                        # üst yüzey y=0
    lathe([(-.42, .262), (-.4, .29), (-.37, .29), (-.35, .265), (-.3, .27), (-.22, .33), (-.2, .36), (-.16, .36)], 'plaster', WH, 1, 28); B((0, -.07, 0), (.87, .14, .87), 'plaster', WH, 1, .025)
    for z in (-1, 1): S(lambda p: smax(np.abs(p[..., 2] - z * .3) - .07, np.minimum.reduce([smax(np.hypot(np.abs(p[..., 0]) - .33, p[..., 1] + .235) - .115, -(np.hypot(np.abs(p[..., 0]) - .33, p[..., 1] + .235) - .082) + 1 * (np.abs(p[..., 2]) < .35) , .01), np.hypot(np.abs(p[..., 0]) - .33, p[..., 1] + .235) - .045, rbox(p, [0, -.165, z * .3], [.33, .035, .07], .02)]), .01), [-.47, -.37, z * .3 - .09], [.47, -.11, z * .3 + .09], .014, 1100, 'plaster', WH, 1)
def pencere():                                             # cam 1.27 x 1.668, merkez (0,0), dışarı +z
    w, h = 1.27, 1.668
    for s in (-1, 1): B((s * (w / 2 + .055), 0, .045), (.13, h + .1, .1), 'paint', WH, 1, 0); B((s * (w / 2 - .012), 0, .03), (.045, h, .05), 'paint', WH * .85, 1, 0); B((s * (w / 2 + .06), -h / 2 - .19, .1), (.1, .13, .14), 'plaster', WH * .8, 1, .02, None, 1, 1, .6)
    B((0, h / 2 + .06, .05), (w + .27, .13, .12), 'paint', WH, 1, .012, None, 1); B((0, h / 2 + .15, .075), (w + .36, .06, .17), 'paint', WH, 1, .015, None, 1); B((0, -h / 2 - .075, .1), (w + .38, .09, .22), 'plaster', WH * .8, 1, .015, None, 1); B((0, -h / 2 + .015, .03), (w, .05, .05), 'paint', WH * .85, 1, 0); B((0, h / 2 - .015, .03), (w, .05, .05), 'paint', WH * .85, 1, 0); B((0, 0, .03), (.075, h, .045), 'paint', WH, 1, 0); B((0, h / 2 - .56, .035), (w, .07, .05), 'paint', WH, 1, 0)
def kepenk():
    w, h = 1.27, 1.668
    for s in (-1, 1):
        cx = s * (w / 2 + .44); B((cx - .29, 0, .055), (.06, h, .045), 'paint', WH, 1, 0); B((cx + .29, 0, .055), (.06, h, .045), 'paint', WH, 1, 0); [B((cx, y, .055), (.56, .07, .045), 'paint', WH, 1, 0) for y in (-h / 2 + .035, .1, h / 2 - .035)]
        for i in range(17):
            y = -h / 2 + .11 + i * .0905
            if abs(y - .1) > .06 and y < h / 2 - .08: B((cx, y, .05), (.54, .075, .012), 'paint', WH * .9, 1, 0, rx(.6))
def kapi():                                                # birim kanat: 1 x 1, kalınlık .12, hanın iki yüzü
    B((0, .5, 0), (1, 1, .07), 'wood', WH * .9, 1, 0)
    for z in (-1, 1):
        for i in range(6): B((-.4167 + i * .1667, .5, z * .042), (.158, 1, .02), 'wood', WH * RN.uniform(.75, 1.02), 1, .004, None, 1)
        for y in (.1, .5, .9): B((0, y, z * .058), (.98, .035, .016), 'metal', 0x4a4642, 0, .004, None, 1); [S(lambda p: ell(p, [x, y, z * .066], [.014, .011, .012]), [x - .02, y - .015, z * .066 - .015], [x + .02, y + .015, z * .066 + .015], .006, 40, 'metal', 0x6a655e) for x in (-.4, -.24, -.08, .08, .24, .4)]
def baba():                                                # rıhtım babası
    S(lambda p: smin(smin(stack(p, [[0, .2, .2, 0, 0], [.05, .19, .19, 0, 0], [.12, .13, .13, 0, 0], [.3, .12, .12, 0, 0], [.4, .15, .15, 0, 0]], 2), ell(p, [0, .42, 0], [.22, .075, .2]), .04), cap(p, [-.24, .4, 0], [.24, .4, 0], .05), .04), [-.32, -.01, -.23], [.32, .52, .23], .016, 900, 'metal', WH, 1)
def bank():
    for i in range(4): B((0, .44, -.17 + i * .115), (1.75, .035, .1), 'wood', WH * RN.uniform(.85, 1.05), 1, .008)
    for i in range(3): B((0, .6 + i * .125, .235 + i * .03), (1.75, .1, .032), 'wood', WH * RN.uniform(.85, 1.05), 1, .008, rx(-.24))
    for s in (-1, 1): S(lambda p: np.maximum(np.abs(p[..., 0] - s * .72) - .022, np.minimum.reduce([cap(p * A([0, 1, 1]), [0, 0, -.23], [0, .42, -.2], .022), cap(p * A([0, 1, 1]), [0, 0, .28], [0, .42, .2], .022), cap(p * A([0, 1, 1]), [0, .42, .2], [0, .93, .33], .022), cap(p * A([0, 1, 1]), [0, .405, -.22], [0, .405, .2], .022), np.abs(np.hypot(p[..., 1] - .5, p[..., 2] + .13) - .11) - .014, cap(p * A([0, 1, 1]), [0, .62, -.16], [0, .64, .24], .02)])), [s * .72 - .04, -.03, -.3], [s * .72 + .04, .97, .4], .013, 900, 'metal', 0x2a2c2e)
def avize():                                               # birim yarıçap; halka y=0
    S(lambda p: np.minimum(np.hypot(np.hypot(p[..., 0], p[..., 2]) - 1, p[..., 1]) - .028, np.hypot(np.hypot(p[..., 0], p[..., 2]) - .42, p[..., 1] - .1) - .02), [-1.05, -.05, -1.05], [1.05, .15, 1.05], .024, 1500, 'metal', WH, 1); lathe([(-.2, 0), (-.18, .03), (-.13, .05), (-.08, .03), (-.04, .1), (.04, .13), (.1, .1), (.16, .04), (.3, .03), (.36, .055), (.42, .02), (.5, 0)], 'metal', WH, 1, 18)
    for i in range(8):
        a = i * math.pi / 4; R = ry(a); B(R @ A([.56, .055, 0]), (.9, .022, .022), 'metal', WH, 1, .006, R @ rz(-.1), 1); x, z = math.cos(a), math.sin(a); lathe([(.02, .03), (.06, .075), (.075, .08), (.07, .04), (.08, .035), (.1, 0)], 'metal', WH, 1, 12, (x, 0, z)); lathe([(.08, .026), (.2, .024), (.215, 0)], 'paint', 0xe9dfc8, 0, 9, (x, 0, z)); lathe([(.21, .006), (.235, .02), (.27, .013), (.31, 0)], 'glow', 0xffdc9a, 0, 8, (x, 0, z))
def fiskiye():
    lathe([(0, 1.8), (.1, 1.8), (.13, 1.74), (.2, 1.64), (.55, 1.6), (.66, 1.66), (.72, 1.76), (.8, 1.8), (.85, 1.76), (.86, 1.6), (.82, 1.5), (.6, 1.44), (.5, 0)], 'plaster', WH, 1, 8, (0, 0, 0), 20); lathe([(.62, 1.46), (.63, 0)], 'gloss', 0x16303c, 0, 8)
    lathe([(.5, .3), (.9, .22), (1.05, .13), (1.2, .1), (1.3, .13), (1.36, .3), (1.46, .56), (1.5, .6), (1.53, .58), (1.44, .4), (1.42, .12), (1.62, .08), (1.72, .12), (1.8, .22), (1.83, .22), (1.79, .08), (1.9, .06), (2.02, .075), (2.12, 0)], 'plaster', WH, 1, 24)
    for i in range(8): a = (i + .5) * math.pi / 4; R = ry(a); B(R @ A([0, .37, 1.51]), (.72, .26, .05), 'plaster', WH * .85, 1, .02, R, 1)
def tek_ayak():
    lathe([(.1, .03), (.14, .055), (.2, .065), (.3, .045), (.5, .035), (.62, .05), (.66, .12), (.7, .14)], 'lacquer', WH, 1, 16)
    for i in range(4): R = ry(i * math.pi / 2 + .785); S(lambda p: cap(p, R @ A([.02, .15, 0]), R @ A([.3, .025, 0]), .034, .022), [-.34, -.01, -.34], [.34, .2, .34], .014, 160, 'lacquer', WH, 1)
def semaver():                                             # pirinç semaver, tepesinde demlik
    B((0, .02, 0), (.34, .04, .34), 'metal', WH * .8, 1, .01); lathe([(.04, .14), (.07, .12), (.1, .07), (.13, .065), (.17, .12), (.25, .18), (.36, .2), (.46, .185), (.5, .16), (.51, .19), (.53, .19), (.54, .11), (.6, .09), (.61, .11), (.62, 0)], 'metal', WH, 1, 24); lathe([(.62, .06), (.66, .095), (.72, .1), (.78, .07), (.8, .05), (.81, .055), (.83, .02), (.85, .022), (.87, 0)], 'metal', WH, 1, 18)
    S(lambda p: np.minimum.reduce([cap(p, [-.08, .68, 0], [-.19, .8, 0], .018, .01), np.hypot(np.hypot(p[..., 0] - .1, p[..., 1] - .72) - .055, p[..., 2]) - .009, cap(p, [-.18, .22, 0], [-.29, .22, 0], .016), cap(p, [-.27, .22, 0], [-.285, .17, 0], .014), cap(p, [-.24, .22, 0], [-.24, .28, 0], .01), cap(p, [-.24, .28, -.03], [-.24, .28, .03], .012), np.hypot(np.hypot(np.abs(p[..., 2]) - .2, p[..., 1] - .4) - .05, p[..., 0]) - .01]), [-.32, .14, -.28], [.18, .84, .28], .0095, 900, 'metal', WH, 1)
def bahce(): lathe([(0, .13), (.04, .13), (.08, .1), (.2, .085), (.24, .05), (.9, .04), (.94, .055), (.98, .038), (2.35, .03), (2.4, .05), (2.44, .05), (2.5, .035), (2.53, .11), (2.57, .115), (2.58, 0)], 'metal', WH, 1, 14); lathe([(2.84, .07), (2.87, .06), (2.89, .02), (2.95, 0)], 'metal', WH, 1, 12)
def bahce_isik(): S(lambda p: ell(p, [0, 2.71, 0], [.155, .165, .155]), [-.18, 2.52, -.18], [.18, 2.9, .18], .02, 340, 'glow', WH, 1)
def korkuluk():                                            # 2 m dökme demir bölme, x=0..2, taban y=0
    lathe([(0, .06), (.03, .06), (.05, .035), (.8, .03), (.83, .05), (.88, .055), (.93, .035), (.96, 0)], 'metal', WH, 1, 10); B((1, .82, 0), (2, .035, .06), 'metal', WH, 1, .01, None, 1); B((1, .12, 0), (2, .03, .035), 'metal', WH, 1, 0); B((1, .66, 0), (2, .02, .03), 'metal', WH, 1, 0)
    for i in range(1, 14): B((i / 7, .47, 0), (.016, .7, .016), 'metal', WH, 1, 0)
    S(lambda p: np.hypot(np.hypot((p[..., 0] + 1 / 7) % (2 / 7) - 1 / 7, p[..., 1] - .74) - .05, p[..., 2]) - .008, [.05, .67, -.02], [1.95, .81, .02], .0085, 900, 'metal', WH, 1)
def saat():                                                # duvar saati, yüzü +z
    lathe([(-.03, .17), (.02, .175), (.04, .17), (.045, .155), (.025, .148)], 'metal', WH, 1, 28, (0, 0, 0), 35, 'z'); lathe([(.02, .15), (.026, .15), (.026, 0)], 'paint', 0xe9e0c6, 0, 28, (0, 0, 0), 35, 'z')
    for i in range(12): a = i * math.tau / 12; B((math.sin(a) * .125, math.cos(a) * .125, .028), (.008, .026, .004), 'paint', 0x14100c, 0, 0, rz(-a))
    for a, L_, w in ((-1.0, .07, .012), (.9, .105, .008)): B((math.sin(a) * L_ / 2, math.cos(a) * L_ / 2, .031), (w, L_, .004), 'paint', 0x14100c, 0, 0, rz(-a))
def sehpa():                                               # sekizgen kakma sehpa, pirinç tepsi (üst y=.57)
    lathe([(.5, .24), (.505, .25), (.53, .25), (.535, .235), (.535, 0)], 'lacquer', WH, 1, 8, (0, 0, 0), 20); lathe([(.4, .2), (.5, .21), (.5, 0)], 'lacquer', WH * .8, 1, 8, (0, 0, 0), 20); lathe([(.535, .2), (.545, .235), (.575, .255), (.58, .25), (.552, .225), (.55, 0)], 'metal', 0xd0a860, 0, 28)
    for i in range(8): a = (i + .5) * math.pi / 4; R = ry(a); B(R @ A([.075, .2, .185]), (.022, .4, .022), 'lacquer', WH, 1, .004, R, 1); B(R @ A([0, .44, .197]), (.1, .04, .006), 'paint', 0xd9ceb0, 0, 0, R); B(R @ A([0, .03, .185]), (.15, .05, .02), 'lacquer', WH * .9, 1, .004, R, 1)
def cephane():                                             # sac mermi kutusu
    B((0, .095, 0), (.36, .19, .18), 'metal', 0x4d5a34, 0, .012); B((0, .2, 0), (.375, .035, .195), 'metal', 0x57653b, 0, .01); B((0, .1, .092), (.24, .09, .006), 'metal', 0x434e2d, 0, .004); B((0, .1, .096), (.17, .022, .002), 'paint', 0xe0c050, 0, 0); B((.19, .15, 0), (.014, .11, .06), 'metal', 0x2e3322, 0, .004); B((-.19, .17, 0), (.014, .05, .1), 'metal', 0x2e3322, 0, .004)
    S(lambda p: np.minimum(cap(np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1), [.08, .215, 0], [.07, .25, 0], .006), cap(p, [-.07, .25, 0], [.07, .25, 0], .009)), [-.1, .2, -.02], [.1, .27, .02], .005, 160, 'metal', 0x2e3322)
ALL = {k: v for k, v in list(globals().items()) if k in 'araba araba_isik masa masa_ayak sandalye koltuk cay varil sandik konteyner selvi direk direk_isik sarkit ampul fener sutun sutun_govde sutun_baslik pencere kepenk kapi baba bank avize fiskiye tek_ayak semaver bahce bahce_isik korkuluk saat sehpa cephane'.split()}
for name in WANT or ALL:
    P.clear(); ALL[name](); [p.setdefault('ao', np.ones(len(p['v']))) for p in P]; dim = max((p['v'].max(0) - p['v'].min(0)).max() for p in P)
    if name not in ('selvi',) or 1: ao(P, min(.45, max(.02, dim * .16)), .35, 24)
    out = {}
    for p in P:
        v, n, t = p['v'], p['n'], p['t']; fn = np.abs(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])); ax = np.repeat(fn.argmax(1), 3); vi = t.ravel(); sc = UV[p['mat']] / p['us']; q = v[vi]; uv = np.stack([np.where(ax == 0, q[:, 2], q[:, 0]), np.where(ax == 1, q[:, 2], q[:, 1])], -1) / sc
        if p['mat'] in ('wood', 'lacquer'): e = v.max(0) - v.min(0); swap = e[1] > max(e[0], e[2]); uv = uv[:, ::-1] if swap else uv
        c = p['c'] * (p['ao'] ** 1.2)[:, None]; row = np.round(np.c_[q, n[vi], c[vi], uv, p['tint'][vi]], 4); u, inv = np.unique(row, axis=0, return_inverse=True); out.setdefault(p['mat'], []).append((u, inv.reshape(-1, 3)))
    ms = []
    for m, L_ in out.items():
        k = 0; R, T = [], []
        for u, i in L_: R.append(u); T.append(i + k); k += len(u)
        R, T = np.concatenate(R), np.concatenate(T); ms.append(dict(name=m, mat=m, v=R[:, :3], n=R[:, 3:6], c=np.clip(R[:, 6:9], 0, 1), uv=R[:, 9:11], tint=R[:, 11], t=T))
    kb = write(os.path.join(OUT, name + '.vlk'), ms) // 1024; print('ESYA', name, {m['name']: len(m['t']) for m in ms}, kb, 'KB'); o = show(ms, name, .45)
    if len(WANT) == 1: c = (o.bound_box[0], o.bound_box[6]); b = [Vector(x) for x in c]; r = (b[1] - b[0]).length; m = (b[0] + b[1]) / 2; at = (m.x, m.z, -m.y); preview(os.path.join(OUT, name + '.png'), (at[0] + r * 1.05, at[1] + r * .5, at[2] + r * 1.35), at, (480, 400), 50, [((at[0] + r * 1.2, at[1] + r * 1.4, at[2] + r * .7), 38 * r * r, r * .4, (1, .85, .68)), ((at[0] - r * 1.3, at[1] + r, at[2] + r * .6), 26 * r * r, r * .5, (.6, .75, 1)), ((at[0], at[1] + r * .3, at[2] + r * 1.6), 9 * r * r, r, (1, 1, 1))])
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, name + '.blend'), compress=True)
