# Birinci şahıs elleri: python eller.py <çıktı>. Silah uzayı: z namlu, y yukarı, sağ taraf -x.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from ortak import *
bpy.ops.wm.read_factory_settings(use_empty=True); OUT = sys.argv[1]; SK, SL, SH = lin(0xb8845f), lin(0x23262e), lin(0xd4d0c6)
def rx(a): c, s = math.cos(a), math.sin(a); return A([[1, 0, 0], [0, c, -s], [0, s, c]])
def chain(p, pts, rs, k=.004):
    d = None
    for a, b, r0, r1 in zip(pts, pts[1:], rs, rs[1:]): e = cap(p, a, b, r0, r1); d = e if d is None else smin(d, e, k)
    for q, r in zip(pts[1:-1], rs[1:-1]): d = smin(d, L2(p - A(q)) - r * 1.07, .004)          # boğum
    return d
def right(p):                                              # kabza çerçevesinde sarılı sağ el
    ys = [.022, -.002, -.023, -.042]; d = rbox(p, [-.021, -.012, -.03], [.0125, .037, .033], .0125); d = smin(d, ell(p, [-.012, -.036, -.046], [.021, .025, .024]), .014)
    for i, y in enumerate(ys): d = smin(d, cap(p, [-.02, -.03 + y * .4, -.07], [-.032, y, .004], .013, .0112), .012)
    F = [chain(p, [[-.031, .022, .004], [-.026, .031, .036], [-.017, .037, .058], [-.002, .037, .062]], [.0108, .0098, .009, .0078])]
    for y in ys[1:]: r = .0104 if y > -.03 else .0092; F.append(chain(p, [[-.031, y, .004], [-.021, y - .001, .034], [.012, y - .002, .036], [.0235, y - .002, .014]], [r * 1.05, r, r * .95, r * .8]))
    d = smin(d, np.minimum.reduce(F), .006); return smin(d, chain(p, [[-.014, .0, -.058], [.012, .023, -.034], [.0235, .032, -.004], [.0225, .034, .022]], [.0165, .0135, .0112, .009]), .01)
def left(p):                                               # el kundağını alttan kavrayan sol el
    d = rbox(p, [.006, -.0365, 0], [.026, .0115, .041], .0115); d = smin(d, ell(p, [.024, -.038, -.026], [.019, .017, .025]), .012); F = []
    for z, r in ((.034, .0102), (.0125, .0106), (-.009, .0102), (-.0295, .0092)): d = smin(d, cap(p, [.02, -.042, -.03 + z * .5], [-.018, -.036, z], .012, .011), .01); F.append(chain(p, [[-.018, -.0355, z], [-.0355, -.015, z + .001], [-.0355, .009, z + .002], [-.0275, .0245, z + .002]], [r * 1.05, r, r * .95, r * .8]))
    d = smin(d, np.minimum.reduce(F), .006); return smin(d, chain(p, [[.026, -.036, -.022], [.037, -.016, .006], [.0365, .006, .026], [.031, .02, .036]], [.0155, .013, .0108, .0088]), .01)
def left2(p):                                              # tabancada sağ elin üstünü saran sol el
    ys = [.012, -.0095, -.0305, -.049]; d = rbox(p, [.036, -.02, -.008], [.0125, .036, .032], .0125); F = []
    for i, y in enumerate(ys): r = [.0102, .0106, .0102, .0092][i]; d = smin(d, cap(p, [.046, -.034 + y * .4, -.05], [.037, y, .022], .0125, .011), .012); F.append(chain(p, [[.037, y, .022], [.021, y - .001, .0535], [-.017, y - .002, .0555], [-.0415, y - .002, .036]], [r * 1.05, r, r * .95, r * .82]))
    d = smin(d, np.minimum.reduce(F), .006); return smin(d, chain(p, [[.04, .0, -.034], [.034, .02, -.004], [.031, .0265, .024], [.028, .027, .046]], [.0155, .0128, .0106, .0088]), .01)
def build(name, f, C, R, wrist, dr, watch, lo, hi):
    C = A(C, float); R = A(R); wr = C + R @ A(wrist, float); dr = A(dr, float); dr /= L2(dr); loc = lambda p: (p - C) @ R; parts = []
    skin = lambda p: smin(f(loc(p)), cap(p, wr, wr + dr * .11, .0265, .029) * 1.0, .028)
    def add(g, lo, hi, h, n, c, cf=None):
        q = sculpt(name, g, lo, hi, h, n); bpy.data.objects.remove(q.pop('o')); q['c'] = np.tile(c, (len(q['v']), 1)); q['c'] = cf(q['v'], q['c']) if cf else q['c']; parts.append(q)
    def tone(v, c): q = loc(v); n = np.sin(v[:, 0] * 90 + 2 * np.sin(v[:, 2] * 70)) * np.sin(v[:, 1] * 80); return c * (1 + .06 * n)[:, None]
    add(skin, C + A(lo), C + A(hi), .0026, 3600, SK, tone); t = lambda p: (p - wr) @ dr
    def ring(p): u = p - wr; k = t(p); return L2(u - k[..., None] * dr), k
    def cf(p): r, k = ring(p); return np.maximum(np.abs(r - .0375) - .0022, np.maximum(.048 - k, k - .085))
    def sl(p):
        r, k = ring(p); u = p - wr; a = np.arctan2(u[..., 0], u[..., 1] - k * dr[1]); R0 = np.interp(k, [.06, .2, .5], [.0435, .052, .066]) + .003 * np.sin(k * 75 + 3 * np.sin(a)) * sm(.07, .14, k) + .0016 * np.sin(k * 150 + a * 5); return np.maximum(np.maximum(r - R0, .031 - r + np.maximum(0, k - .1) * 9), np.maximum(.062 - k, k - .46))
    e0, e1 = np.minimum(wr, wr + dr * .1) - .045, np.maximum(wr, wr + dr * .1) + .045; add(cf, e0, e1, .003, 420, SH); e0, e1 = np.minimum(wr, wr + dr * .47) - .07, np.maximum(wr, wr + dr * .47) + .07; add(sl, e0, e1, .0052, 1500, SL)
    if watch:
        up = A([0, 1., 0]) - dr * dr[1]; up /= L2(up); w0 = wr + dr * .03; s = np.cross(dr, up)
        def wt(p): r, k = ring(p); band = np.maximum(np.abs(r - .0295) - .0022, np.abs(k - .03) - .0085); u = p - w0; h = u @ up; q = np.hypot(u @ dr, u @ s); return np.minimum(band, np.maximum(q - .0165, np.abs(h - .031) - .0042))
        def wc(v, c): u = v - w0; h = u @ up; q = np.hypot(u @ dr, u @ s); return np.where(((q < .0135) & (h > .0335))[:, None], lin(0x0b1018), np.where((q < .0175)[:, None] & (h > .02)[:, None], lin(0xb9bcc2), lin(0x2a1a12)))
        add(wt, w0 - .045, w0 + .045, .0022, 900, SK, wc)
    ao(parts, .05, .35, 30); k = 0; T = []
    for q in parts: q['c'] = q['c'] * (q['ao'] ** 1.15)[:, None]; T.append(q['t'] + k); k += len(q['v'])
    return dict(name=name, t=np.concatenate(T), **{a: np.concatenate([q[a] for q in parts]) for a in 'vnc'})
E3 = np.eye(3); lo, hi = [-.13, -.17, -.2], [.12, .09, .1]; dR = [-.06, -.5, -.86]; dL = [.32, -.5, -.8]
M = [build('sag_tabanca', right, [0, -.058, -.036], rx(.24), [-.022, -.036, -.082], dR, 0, lo, hi), build('sag_kales', right, [0, -.058, -.061], rx(.26), [-.022, -.036, -.082], dR, 0, lo, hi), build('sag_pompali', right, [0, -.046, -.112], rx(.42), [-.022, -.04, -.08], [-.1, -.74, -.66], 0, lo, [.12, .12, .12]),
     build('sol_tabanca', left2, [0, 0, 0], rx(.24), [.046, -.046, -.074], [.42, -.5, -.75], 1, lo, [.15, .09, .1]), build('sol_uzun', left, [0, 0, 0], E3, [.03, -.05, -.062], dL, 1, [-.08, -.16, -.19], [.13, .06, .08])]
print('ELLER', [(m['name'], len(m['t'])) for m in M], write(os.path.join(OUT, 'eller.vlk'), M) // 1024, 'KB')
for i, m in enumerate(M): o = show([m], m['name'], .55); o.location.x = (i - 2) * .3
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'eller.blend'), compress=True); preview(os.path.join(OUT, 'eller.png'), (.15, .75, 1.5), (0, -.09, -.06), (1500, 520), 45)
