# Karakterleri Blender'da yontar: python karakterler.py <kimlik> <çıktı> ; ölçü metre, z ileri, y yukarı, karakterin sağı -x
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from ortak import *
bpy.ops.wm.read_factory_settings(use_empty=True); np.seterr(all='ignore')
LOOKS = dict(
  adam=dict(suit=0x23262e, shirt=0xdcd8ce, tie=0x17181d, skin=0xb98563, hair=0x15100d, mus=1, side=1),
  adam2=dict(suit=0x3b3733, shirt=0x1c1c20, skin=0xa87352, hair=0x1a130e, glass=1, slick=1),
  tetikci=dict(suit=0x40281a, shirt=0x6a6c66, skin=0xb27d5b, hair=0x0e0b0a, leather=1, beard=1, pants=0x262e3e),
  tetikci2=dict(suit=0x26292e, shirt=0x6b1d1d, skin=0xa26e4d, hair=0x120e0c, leather=1, cap=0x3f3b35, mus=1, pants=0x35302b),
  koruma=dict(suit=0x181a20, shirt=0xd0cdc6, tie=0x5c1015, skin=0xb07b5a, hair=0x100c0a, vest=1, bald=1, beard=1, wide=1.1),
  rifat=dict(suit=0x4a1a20, shirt=0xd8d0bc, skin=0xa8714e, hair=0x57524b, mus=2, patch=1, chain=1, wide=1.1, old=1),
  sarraf=dict(suit=0x2c2d36, shirt=0xe4e0d6, tie=0x7a1218, skin=0xc09070, hair=0x9b978f, mus=1, coat=0x1d1c21, chain=1, wide=1.06, old=1, slick=1),
  davut=dict(suit=0x65583e, shirt=0xc8bfa8, skin=0xb98563, hair=0xbab6ac, mus=2, vestC=0x3f3829, old=1),
  poyraz=dict(suit=0x1b1e25, shirt=0x24262c, skin=0xb8845f, hair=0x14100d, beard=1, coat=0x1b1e25, side=1),
  yuru=dict(suit=0x1b1e26, shirt=0x24262c, skin=0xb8845f, hair=0x14100d, beard=1, coat=0x272a33, cloth=1, scarf=0x480c10, side=1),
  nihat=dict(suit=0x434952, shirt=0xe0dcd2, tie=0x26324a, skin=0xbb8a68, hair=0x6b665f, old=1, side=1))
ID, OUT = sys.argv[1], sys.argv[2]; L = LOOKS[ID]; W = L.get('wide', 1); Q = float(sys.argv[3]) if len(sys.argv) > 3 else 1
BN = dict(root=0, hips=1, torso=2, head=3, uaR=4, faR=5, uaL=6, faL=7, thR=8, shR=9, ftR=10, thL=11, shL=12, ftL=13, gun=14)
# dinlenme duruşu (oyundaki iskeletle aynı): kollar gövdeden biraz açık
HIP, TOR = .94, 1.0; SH = A([.2, TOR + .425, 0]); AR = .42; dirA = A([math.sin(AR), -math.cos(AR), 0]); EL = SH + dirA * .29; WR = EL + dirA * .25; TH = A([.092, HIP - .02, 0]); KN = TH - [0, .44, 0]; AN = KN - [0, .42, 0]
P = []
def mir(p): q = p.copy(); q[..., 0] = np.abs(q[..., 0]); return q
def noise(p, f, s=0): x, y, z = p[..., 0] * f + s, p[..., 1] * f + s * 1.7, p[..., 2] * f + s * .6; return (np.sin(x + 1.7 * np.sin(y * 1.3 + z)) + np.sin(y * 1.1 + 1.3 * np.sin(z * 1.7 + x)) + np.sin(z * 1.2 + 1.5 * np.sin(x * 1.1 + y))) / 3
def add(name, f, lo, hi, h, tris, col, w, var=.06, cf=None):
    p = sculpt(name, f, lo, hi, h, int(tris * Q * (.52 if h > .004 else .8))); bpy.data.objects.remove(p.pop('o')); c = lin(col) if not isinstance(col, np.ndarray) else col; p['c'] = np.tile(c, (len(p['v']), 1)) * (1 + var * noise(p['v'], 26, 3))[:, None]; p['name'] = name
    if cf: p['c'] = cf(p['v'], p['c'], p['n'])
    p['w'] = w(p['v']); P.append(p); return p
def one(b): return lambda v: {b: np.ones(len(v))}
# --- ağırlıklar ---
def w_arm(v, base=None):
    R = v[:, 0] < 0; q = mir(v); t = (q - SH) @ dirA; e = sm(.29 - .05, .29 + .05, t); s = sm(-.045, .085, t); o = {}
    for k, m in (('R', R), ('L', ~R)): o['ua' + k] = m * s * (1 - e); o['fa' + k] = m * s * e
    o['torso'] = 1 - s; return o
def w_torso(v):
    q = mir(v); y = v[:, 1]; h = 1 - sm(HIP - .02, TOR + .12, y); t = (q - SH) @ dirA; off = q[:, 0] - (SH[0] - .055); s = sm(0, .075, off) * sm(TOR + .27, TOR + .36, y) * .75; o = dict(hips=h, torso=(1 - h) * (1 - s)); R = v[:, 0] < 0
    for k, m in (('R', R), ('L', ~R)): o['ua' + k] = m * (1 - h) * s
    lo = sm(HIP - .1, HIP - .3, y)
    if L.get('coat') and lo.max() > 0:                    # palto eteği bacaklarla biraz açılır
        for k, m in (('L', R), ('R', ~R)): o['th' + k] = o['hips'] * lo * .45 * m * sm(0, .1, q[:, 0])
        o['hips'] = o['hips'] - o['thR'] - o['thL']
    return o
def w_leg(v):
    y = v[:, 1]; R = v[:, 0] < 0; hp = sm(HIP - .11, HIP + .03, y); kn = 1 - sm(KN[1] - .06, KN[1] + .06, y); an = 1 - sm(AN[1] + .0, AN[1] + .075, y); mid = sm(.028, 0, np.abs(v[:, 0])) * sm(HIP - .22, HIP - .08, y); o = dict(hips=np.maximum(hp, mid)); r = 1 - o['hips']
    for k, m in (('L', R), ('R', ~R)): o['th' + k] = r * m * (1 - kn); o['sh' + k] = r * m * kn * (1 - an); o['ft' + k] = r * m * kn * an
    return o
def w_neck(v): h = sm(TOR + .48, TOR + .56, v[:, 1]); return dict(torso=1 - h, head=h)
# --- gövde alanı ---
hv = 1 if W > 1.05 else 0
T0 = [[-.2, .172, .125, 0, -.012], [-.1, .168, .118, 0, -.01], [0, .156, .108, 0, 0], [.1, .152, .108, 0, .006], [.2, .164, .116, 0, .008], [.3, .182, .122, 0, .004], [.38, .188, .117, 0, -.004], [.44, .165, .1, 0, -.012], [.48, .12, .083, 0, -.018], [.52, .076, .07, 0, -.016], [.56, .058, .062, 0, -.008]]
T0 = [[y + TOR, rx * W, rz * W + hv * .012 * math.exp(-((y - .06) / .12) ** 2), ox, oz + hv * .01 * math.exp(-((y - .06) / .12) ** 2)] for y, rx, rz, ox, oz in T0]
def torso(p, off=0):
    d = stack(p, T0, 2.35); q = mir(p); d = smin(d, ell(q, SH + [-.03, -.012, 0], [.085, .062, .072]), .05)     # omuz
    return d - off
def folds(p, k=1): y = p[..., 1] - TOR; return k * (.0035 * np.sin((y * 46) + 5 * p[..., 0] / .15 + 2 * np.sin(p[..., 0] * 17)) * np.exp(-((y - .08) / .09) ** 2) + .0022 * noise(p, 21, 5))
opn = .03 if L.get('leather') else .13; yo = TOR + opn; hw = lambda y: np.clip((y - yo) / (.5 - opn) * .078, 0, .078)
if L.get('coat'): opn = .06; yo = TOR + .06; hw = lambda y: np.clip((y - yo) / .44 * .1, 0, .1)
SUIT = L['coat'] if L.get('coat') else L['suit']; jo = .014 if L.get('coat') else .009; bot = TOR - (.62 if L.get('coat') and not L.get('cloth') else .12 if L.get('leather') or L.get('cloth') else .21)
if L.get('leather'): bot = TOR - .1
def coatskirt(p): return stack(p, [[TOR - .66, .262, .215, 0, -.03], [TOR - .45, .235, .188, 0, -.024], [TOR - .2, .203 * W, .15 * W, 0, -.015], [TOR - .02, .168 * W, .12 * W, 0, -.004], [TOR + .12, .15 * W, .1 * W, 0, 0]], 2.2)
def jacket(p):
    d = torso(p, jo) + folds(p, .9 if L.get('leather') else .7)
    if L.get('coat') and not L.get('cloth'): d = smin(d, coatskirt(p) - .004 * np.sin(np.arctan2(p[..., 0], p[..., 2]) * 9) * sm(TOR - .1, TOR - .6, p[..., 1]), .03)
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; v = np.maximum(np.abs(x) - hw(y), yo - y); v = np.where(z > -.01, v, 9.); d = smax(d, -v * .9, .004)
    slit = np.where((y < yo) & (z > 0), np.abs(x - .004) - (.0016 + (.05 * sm(yo - .1, bot, y) if L.get('coat') else .035 * sm(TOR - .06, bot, y) ** 2)), 9.); d = np.maximum(d, -slit)
    d = np.maximum(d, -(torso(p, -.004) if not L.get('coat') or L.get('cloth') else np.where(y > TOR - .1, torso(p, -.004), coatskirt(p) + .013))); return np.maximum(np.maximum(d, bot - y), y - (TOR + .52))
add('ceket', jacket, [-.3, bot - .02, -.27], [.3, TOR + .54, .25], .0062, 3000, SUIT, w_torso, .1)
def sleeve(p):
    q = mir(p); t = (q - SH) @ dirA; cr = q - SH - t[..., None] * dirA; r = np.interp(t, [-.03, .08, .26, .32, .5], [.066, .064, .054, .053, .043]) * (1 + (W - 1) * .7); r = r + .0042 * np.sin(t * 95 + 4 * np.arctan2(cr[..., 2], cr[..., 0])) * np.exp(-((t - .29) / .07) ** 2) + .0028 * np.sin(t * 60 + 3 * cr[..., 2] / .05) * np.exp(-((t - .06) / .07) ** 2) + .0016 * noise(p, 30, 9); d = L2(cr * A([1, 1, .96])) - r; d = smax(d, t - .515, .006); d = smax(d, .02 - t, .05); d = smin(d, ell(q, SH + [-.012, -.014, 0], [.066 * W, .062, .066]), .045)
    return np.maximum(d, -np.maximum(L2(cr) - .034, .47 - t))
add('kol', sleeve, [-.5, .82, -.13], [.5, 1.55, .13], .006, 2000, SUIT, w_arm, .1)
def cuff(p): q = mir(p); t = (q - SH) @ dirA; cr = q - SH - t[..., None] * dirA; return np.maximum(np.maximum(np.abs(L2(cr) - .0355) - .003, t - .527), .49 - t)
add('manset', cuff, [-.46, .9, -.06], [.46, 1.03, .06], .0032, 260, L['shirt'], w_arm, 0)
# gömlek
def region(dist, col, name, reg, tris, h=.0042, var=.03, th=.0035, lo=None, hi=None, w=w_torso): add(name, lambda p: smax(np.abs(torso(p, dist)) - th, np.where(p[..., 2] > 0, reg(p[..., 0], p[..., 1]), 9.), .003), lo or [-.2, TOR - .12, 0], hi or [.2, TOR + .53, .2], h, tris, col, w, var)
region(.001, L.get('vestC', L['shirt']) if L.get('vestC') else L['shirt'], 'gomlek', lambda x, y: np.maximum(np.maximum(np.abs(x) - hw(y) - .02, yo - .03 - y), y - TOR - .525), 420, .005)
if L.get('vestC'): region(.004, L['shirt'], 'gomlek_ust', lambda x, y: np.maximum(np.abs(x) - (y - TOR - .24) * .24, y - TOR - .52), 200)
for y in (.2, .28, .36) if not L.get('tie') and not L.get('scarf') else (): add('dugme', lambda p: ell(p, [0, TOR + y, np.interp(y, [.1, .2, .3, .4], [.121, .131, .133, .12]) * (W if W < 1.05 else W)], [.0055, .0055, .004]), [-.01, TOR + y - .01, .1], [.01, TOR + y + .01, .18], .002, 40, 0xb8b2a4 if L['shirt'] > 0x808080 else 0x0c0c0e, w_torso, 0)
if L.get('tie'):
    region(.0095, L['tie'], 'kravat', lambda x, y: np.maximum(np.abs(x) - np.interp(y - TOR, [.1, .2, .42, .47], [.03, .026, .012, .011]), np.maximum(yo - .04 - y, y - TOR - .474)), 300, .0036)
    add('dugum', lambda p: rbox(p, [0, TOR + .474, .074 * W], [.0135, .0165, .0095], .007) + np.maximum(0, (TOR + .47 - p[..., 1]) * .25), [-.03, TOR + .43, .03], [.03, TOR + .5, .11], .0028, 120, L['tie'], w_torso, .03)
if L.get('chain'): region(.009, 0xd0a94a, 'zincir', lambda x, y: np.abs(np.hypot(x / .052, (y - TOR - .44) / .115) - 1) * .05 - .0035 + .9 * np.maximum(0, y - TOR - .45), 260, .0034, 0)
# yaka: klapa
lap = lambda y: .012 + .042 * np.clip((y - yo) / (.36 - opn), 0, 1) ** .8 * (1 - .75 * sm(TOR + .37, TOR + .4, y)) + .022 * sm(TOR + .385, TOR + .42, y)
def lapel(x, y): a = np.abs(x); return np.maximum(np.maximum(hw(y) - .004 - a, a - hw(y) - lap(y)), np.maximum(yo - y, y - TOR - .5))
if not L.get('scarf'): region(jo + .006, L['suit'] if not L.get('coat') else SUIT, 'klapa', lapel, 700, .0042, .05, .0042)
P[-1]['c'] *= 1.0 if L.get('scarf') else 1.35
def coll(p): y = p[..., 1] - TOR; s = np.abs(p[..., 0]); d = stack(p, [[TOR + .45, .092, .088, 0, -.014], [TOR + .5, .076, .076, 0, -.012], [TOR + .555, .066, .069, 0, -.006]], 2.1); d = np.abs(d) - .0038; g = np.where(p[..., 2] > 0, .006 + .16 * np.maximum(0, .515 - y) - s, -9.); return np.maximum(d, np.maximum(g, np.maximum(.452 + .035 * sm(.07, 0, p[..., 2]) - y, y - .545)))
if not L.get('scarf'): add('yaka', coll, [-.12, TOR + .43, -.12], [.12, TOR + .57, .11], .0042, 420, L['shirt'], w_torso, 0)
def jcoll(p): y = p[..., 1] - TOR; d = np.abs(stack(p, [[TOR + .43, .112, .1, 0, -.02], [TOR + .5, .087, .086, 0, -.018], [TOR + .53, .08, .08, 0, -.014]], 2.1)) - .006; return np.maximum(d, np.maximum(p[..., 2] - .02, np.maximum(.44 - y, y - .528)))
add('ense', jcoll, [-.13, TOR + .42, -.14], [.13, TOR + .54, .04], .005, 260, SUIT, w_torso, .05); P[-1]['c'] *= 1.25
if not L.get('leather'):
    for s in (-1, 1): add('cep', lambda p: np.maximum(np.maximum(np.abs(torso(p, jo + .003)) - .0035, np.abs(p[..., 0] - s * .115) - .046), np.maximum(np.abs(p[..., 1] - TOR + .055 - .1 * (np.abs(p[..., 0]) - .11)) - .017, -p[..., 2])), [-.2, TOR - .11, 0], [.2, TOR, .2], .0042, 110, SUIT, w_torso, 0)
else: add('fermuar', lambda p: np.maximum(np.abs(torso(p, jo + .001)) - .003, np.maximum(np.abs(np.abs(p[..., 0]) - hw(p[..., 1]) - .004) - .003, np.maximum(TOR - .09 - p[..., 1], np.maximum(p[..., 1] - TOR - .45, -p[..., 2])))), [-.12, TOR - .1, 0], [.12, TOR + .46, .19], .0036, 260, 0x9a9890, w_torso, 0)
if L.get('vest'):
    def vest(p): y = p[..., 1] - TOR; d = torso(p, .028); d = np.maximum(d, -torso(p, .004)); d = smax(d, np.maximum(.03 - y, y - .43), .012); return smax(d, -(ell(mir(p), [.215 * W, TOR + .36, 0], [.075, .14, .3])), .012)
    add('yelek', vest, [-.24, TOR, -.2], [.24, TOR + .45, .23], .006, 1000, 0x23262a, w_torso, .12)
    for x in (-.085, 0, .085): add('ceplik', lambda p: rbox(p, [x, TOR + .125, .172], [.036, .055, .019], .009) + .002 * (np.abs(p[..., 1] - TOR - .145) < .004), [x - .05, TOR + .05, .13], [x + .05, TOR + .2, .21], .0055, 160, 0x2f3338, w_torso, .1)
# pantolon, kemer
PT = L.get('pants', L['suit'])
def pants(p):
    q = mir(p); y = p[..., 1]; r = np.interp(y, [.05, .1, .3, .48, .52, .7, .86, .93], [.057, .055, .06, .058, .06, .075, .086, .088]) * (1 + (W - 1) * .6); cx = np.interp(y, [.06, .5, .92], [.092, .092, .086]); cz = np.interp(y, [.06, .3, .5, .92], [-.004, -.012, .002, 0]); a = np.arctan2(q[..., 0] - cx, q[..., 2] - cz); r = r + .0035 * np.sin(y * 85 + a * 2) * (np.exp(-((y - .5) / .06) ** 2) + 1.3 * np.exp(-((y - .1) / .05) ** 2)) + .0022 * noise(p, 23, 2) + .003 * np.maximum(0, np.cos(a)) ** 24
    d = np.hypot(q[..., 0] - cx, (q[..., 2] - cz) * .94) - r; d = np.maximum(d, np.maximum(.045 + .016 * sm(-.02, .05, p[..., 2]) - y, y - .95)); h = stack(p, [[.8, .14, .08, 0, -.004], [.86, .162, .107, 0, -.008], [.93, .152, .103, 0, 0], [1.03, .148, .1, 0, 0]], 2.2) / 1.0; h = np.maximum(h, .85 - y); return np.maximum(smin(d, h, .03), y - 1.01)
add('pantolon', pants, [-.23, .03, -.15], [.23, 1.02, .16], .0065, 2200, PT, w_leg, .1)
add('kemer', lambda p: np.maximum(np.abs(torso(p, .003)) - .003, np.abs(p[..., 1] - TOR + .02) - .017), [-.2, TOR - .05, -.16], [.2, TOR + .01, .17], .0052, 240, 0x15110e, one('hips'), 0)
if L.get('leather'): add('toka', lambda p: rbox(p, [0, TOR - .02, .118 * W], [.02, .015, .006], .003), [-.03, TOR - .05, .08], [.03, TOR + .01, .16], .003, 70, 0xb8a878, one('hips'), 0)
# ayakkabı
def shoe(p):
    q = mir(p) - [.092, 0, 0]; x, y, z = q[..., 0], q[..., 1], q[..., 2]; wz = np.interp(z, [-.075, -.03, .04, .12, .19, .215], [.03, .037, .038, .047, .036, .012]); up = np.interp(z, [-.08, -.03, .03, .09, .17, .22], [.075, .09, .088, .06, .042, .03]); d = np.maximum(np.abs(x) - wz, np.maximum(z - .212, -.072 - z)); body = smax(smax(d, y - up, .035), .012 - y, .002); an = cap(q, [0, .06, -.012], [0, .115, -.012], .036); body = smin(body, an, .025); sole = smax(d - .003, np.maximum(y - .014 - .004 * (z < -.005), -y), .002); return np.minimum(body, sole)
add('ayakkabi', shoe, [-.155, -.004, -.09], [.155, .14, .23], .0045, 1000, 0x15110f, w_leg, .02, lambda v, c, n: np.where(v[:, 1:2] < .012, lin(0x070606), c))
# --- el: yarı kapalı parmaklar ---
def handsdf(q):                                           # yerel: -y parmak ucu yönü, +z ön (başparmak), +x dış sırt
    d = rbox(q, [0, -.05, .004], [.0145, .043, .039], .0135); d = smin(d, cap(q, [0, .02, 0], [0, -.03, .002], .0255, .026), .02)
    for i, (z, l, r) in enumerate([(.033, 1, .0098), (.012, 1.1, .0102), (-.009, 1.02, .0098), (-.028, .82, .0088)]): a = A([.002, -.088, z]); b = a + A([-.008, -.036 * l, 0]); c = b + A([-.024, -.016 * l, -.001]); e = c + A([-.019, .009, -.001]); d = smin(d, np.minimum(np.minimum(cap(q, a, b, r * 1.04, r), cap(q, b, c, r, r * .93)), cap(q, c, e, r * .93, r * .82)), .0055)
    d = smin(d, np.minimum(cap(q, [-.004, -.024, .034], [-.012, -.056, .055], .0145, .0115), cap(q, [-.012, -.056, .055], [-.022, -.083, .05], .0115, .009)), .009); return d
def hands(p): q = mir(p) - WR; ex = A([math.cos(AR), math.sin(AR), 0]); return handsdf(np.stack([q @ ex, -(q @ dirA), q[..., 2]], -1))
sk = lin(L['skin']); add('el', hands, [-.53, .72, -.05], [.53, .99, .085], .0042, 1500, L['skin'], w_arm, .05, lambda v, c, n: c * A([1, .93, .9]))
# --- baş ---
O = A([0, TOR + .475, 0]); old = L.get('old', 0)
def head(p):
    q = mir(p - O); x, y, z = q[..., 0], q[..., 1], q[..., 2]; g = lambda c, r, a: a * np.exp(-(((q - A(c)) / A(r)) ** 2).sum(-1))
    d = ell(q, [0, .205, -.012], [.0765, .092, .096]); d = smin(d, ell(q, [0, .125, .024], [.058, .072, .066]), .045); d = smin(d, ell(q, [.03, .098, .014], [.034, .03, .05]), .03)      # kafatası, yüz, çene
    d = smin(d, ell(q, [0, .078, .067], [.022, .017, .018]), .024); d = smin(d, stack(q, [[-.06, .062, .062, 0, -.018], [.03, .053, .056, 0, -.014], [.12, .054, .056, 0, -.012]], 2), .025)       # çene ucu, boyun
    d = smin(d, cap(q, [.012, .192, .083], [.044, .19, .07], .0095, .008), .016); d = smin(d, ell(q, [.043, .142, .066], [.019, .014, .016]), .022)       # kaş kemeri, elmacık
    d = smax(d, -ell(q, [.031, .17, .096], [.0185, .0115, .014]), .014)                                     # göz çukuru
    n = smin(cap(q, [0, .178, .09], [0, .141, .112], .0062, .0088), ell(q, [.0105, .137, .099], [.0085, .0075, .011]), .008); d = smin(d, n, .009); d = smax(d, -ell(q, [.0065, .1305, .105], [.0036, .003, .0055]), .003)      # burun
    d = smin(d, ell(q, [.0305, .1705, .0785], [.0152, .0128, .0148]), .004); d = np.maximum(d, -np.maximum(np.maximum(ell(q, [.0305, .1698, .094], [.0138, .0058, .0125]), -.2), -.2))       # göz kapağı + açıklığı
    d = smin(d, np.minimum(cap(q, [0, .1135, .0965], [.0195, .1105, .0845], .0046, .0022), cap(q, [0, .1045, .0945], [.017, .1075, .0845], .0056, .0024)), .0055); d = smax(d, -cap(q, [0, .1092, .1035], [.021, .1095, .0895], .0013), .0025)      # dudak
    ear = ell(q, [.0775, .163, -.012], [.0085, .031, .019]); ear = smax(ear, -ell(q, [.086, .166, -.007], [.007, .02, .011]), .005); d = smin(d, ear, .007)
    d = d + g([.026, .125, .088], [.007, .016, .02], .0022 * (1 + 1.6 * old)) + g([.03, .155, .092], [.013, .003, .02], .0012 * (1 + 2 * old)) + g([.052, .115, .05], [.014, .02, .03], .002)
    if old: d = d + .0011 * np.sin(y * 520) * np.exp(-(((q - [0, .23, .08]) / [.045, .016, .04]) ** 2).sum(-1))
    return np.maximum(d, -.045 - y)
def skinc(v, c, n):
    q = mir(v - O); g = lambda c0, r: np.exp(-(((q - A(c0)) / A(r)) ** 2).sum(-1))[:, None]; c = c * (1 + g([0, .135, .11], [.02, .014, .02]) * A([.12, -.1, -.12]) + g([.045, .13, .07], [.022, .02, .03]) * A([.08, -.05, -.06]) + g([.08, .165, -.01], [.02, .035, .03]) * A([.1, -.08, -.1])); c = c * (1 - g([.031, .167, .09], [.018, .012, .02]) * A([.22, .3, .28])); lips = sm(.0215, .017, q[:, 0]) * sm(.0065, .0035, np.abs(q[:, 1] - .1088)) * sm(.075, .085, q[:, 2]); c = c * (1 - lips[:, None] * A([.18, .46, .42]))
    st = sm(.142, .118, q[:, 1] - .25 * np.maximum(0, .06 - q[:, 2]) + .0) * sm(.03, .06, q[:, 1]) * sm(-.03, .01, q[:, 2]) * (1 - lips); mu = g([.012, .124, .1], [.018, .006, .02])[:, 0]; k = .0 if L.get('beard') else .3; c = c * (1 - k * np.maximum(st, mu)[:, None] * A([.8, .65, .5]))
    if L.get('bald'): c = c * (1 - .22 * (sm(.2, .235, q[:, 1] + .5 * np.maximum(0, -q[:, 2])) * .9)[:, None])
    return c
add('bas', head, O + [-.1, -.05, -.12], O + [.1, .31, .135], .0026, 4600, L['skin'], w_neck, .04, skinc)
if not L.get('glass'):
    for s in (-1, 1):
        if L.get('patch') and s > 0: continue
        E0 = O + [s * .0302, .17, .0787]; add('goz', lambda p: L2(p - E0) - .0126, E0 - .015, E0 + .015, .0013, 900, 0xc9c3b8, one('head'), 0, lambda v, c, n: np.where((np.hypot(v[:, 0] - E0[0] + s * .0004, v[:, 1] - E0[1]) < .003)[:, None], lin(0x030202), np.where((np.hypot(v[:, 0] - E0[0] + s * .0004, v[:, 1] - E0[1]) < .0068)[:, None], lin(0x2c180a), c)))
hc = L['hair']; rib = lambda p, f, a: a * np.sin(p[..., 0] * f + 5 * np.sin(p[..., 2] * 24 + p[..., 1] * 20) + p[..., 1] * 60)
def brow(p): q = mir(p - O); return smin(cap(q, [.0125, .1885, .0945], [.032, .1945, .0885], .0034, .0032), cap(q, [.032, .1945, .0885], [.05, .1885, .0735], .0032, .0014), .003) + rib(p, 900, .0006)
add('kas', brow, O + [-.06, .175, .06], O + [.06, .205, .105], .0017, 380, hc, one('head'), .1)
if L.get('mus'):
    k = 1.45 if L['mus'] > 1 else 1
    def mus(p): q = mir(p - O); d = cap(q, [.003, .1235, .1015], [.021 * k, .1155 - .006 * (k - 1), .0885 - .012 * (k - 1)], .0058 * k, .0028 * k); return d + rib(p, 1100, .0008)
    add('biyik', mus, O + [-.05, .09, .06], O + [.05, .14, .125], .0019, 420, hc, one('head'), .15)
hz = lambda x, y, z: .232 + .004 * np.sin(x * 60) - .55 * np.maximum(0, .052 - z) - .5 * np.maximum(0, np.abs(x) - .05)    # saç çizgisi (y)
def hair(p):
    q = p - O; m = mir(q); x, y, z = q[..., 0], q[..., 1], q[..., 2]; line = np.where(z > .0, hz(x, y, z), np.interp(z, [-.12, -.05, -.02, 0], [.085, .1, .135, hz(np.abs(x), y, 0).mean()])); th = .0085 + .012 * sm(.2, .29, y); sc = ell(m, [0, .205, -.012], [.0765, .092, .096])
    if L.get('side'): th = th + .009 * sm(.24, .3, y) * (1 - .6 * np.exp(-((x - .035) / .006) ** 2)) + .006 * sm(.05, .09, z) * sm(.23, .26, y); r = .0011 * np.sin(x * 330 + 40 * z + 4 * np.sin(z * 45))
    elif L.get('slick'): r = .0016 * np.sin(x * 520 + 2 * np.sin(z * 30)); th = th * .8
    else: r = .0018 * noise(p, 260, 1) * 1.6
    if L.get('cap'): th = .006
    return smax(smax(sc - th - r, line - y, .006), -(sc + .004), .002)
if not L.get('bald'): add('sac', hair, O + [-.105, .06, -.13], O + [.105, .335, .125], .0032, 1500, hc, one('head'), .25)
if L.get('beard'):
    def beard(p): q = mir(p - O); x, y, z = q[..., 0], q[..., 1], q[..., 2]; top = np.interp(x, [0, .02, .035, .055, .075], [.0985, .1, .118, .135, .175]); m = np.maximum(np.maximum(y - top, .045 - y), -.018 - z + .4 * np.maximum(0, .1 - y)); a = head(p); must = np.maximum(np.maximum(np.abs(y - .1235 + .15 * x) - .0055, x - .03), .08 - z); gate = np.minimum(m, must); gate = np.maximum(gate, -(np.hypot(x / .0215, (y - .1088) / .0095) - 1) * .01); return smax(np.abs(a - .0015) - .0024 - .0009 * noise(p, 420, 2), gate, .005)
    add('sakal', beard, O + [-.09, .03, -.03], O + [.09, .19, .125], .0026, 1300, hc, one('head'), .2); P[-1]['c'] = P[-1]['c'] * .75 + lin(L['skin']) * .09
if L.get('glass'):
    for s in (-1, 1): add('cam', lambda p: np.maximum(rbox(p - O, [s * .0325, .168, .0985], [.0235, .0165, .004], .0038, None) , -9), O + [min(0, s * .06), .14, .08], O + [max(0, s * .06), .195, .115], .0028, 160, 0x08090b, one('head'), 0)
    add('cerceve', lambda p: np.minimum(cap(mir(p - O), [.056, .176, .096], [.079, .178, .0], .0022), cap(mir(p - O), [0, .174, .101], [.012, .175, .1005], .0021)), O + [-.09, .16, -.01], O + [.09, .19, .11], .0024, 160, 0x141414, one('head'), 0)
if L.get('patch'):
    add('bant', lambda p: np.maximum(np.maximum(np.hypot((p[..., 0] - O[0] - .031) / .0235, (p[..., 1] - O[1] - .17) / .0205) - 1, -1) * .02, np.abs(head(p) - .007) - .004), O + [.0, .14, .06], O + [.065, .2, .125], .0026, 200, 0x0a0a0b, one('head'), 0)
    add('kayis', lambda p: np.maximum(np.abs(np.minimum(head(p), ell(mir(p - O), [0, .205, -.012], [.0765, .092, .096]) - .012) - .002) - .0026, np.abs(p[..., 1] - O[1] - .178 - .35 * (p[..., 0]) - .1 * p[..., 2] * -1) - .0035), O + [-.11, .12, -.13], O + [.11, .24, .125], .0034, 300, 0x0a0a0b, one('head'), 0)
if L.get('cap'):
    def kasket(p): q = p - O; d = ell(q, [0, .243, -.006], [.1, .056, .113]); d = smin(d, ell(q, [0, .262, .03], [.086, .035, .085]), .03); d = smax(d, .222 + .1 * np.maximum(0, -q[..., 2]) * 0 - q[..., 1], .006); br = np.maximum(ell(q, [0, .222, .083], [.078, .022, .062]), np.abs(q[..., 1] - .222 + .28 * np.maximum(0, q[..., 2] - .06)) - .0045); return np.minimum(d + .0012 * noise(p, 60, 4), np.maximum(br, .04 - q[..., 2]))
    add('kasket', kasket, O + [-.115, .18, -.135], O + [.115, .31, .16], .0045, 800, L['cap'], one('head'), .12)
if L.get('scarf'):
    def scarf(p): q = p - A([0, TOR, 0]); x, y, z = q[..., 0], q[..., 1], q[..., 2]; a = np.arctan2(x, z); r = np.hypot(x / 1.12, z + .008); t1 = np.hypot((r - .089 - .004 * np.sin(a * 3)), (y - .478 + .014 * np.cos(a)) * .62) - .0235; t2 = np.hypot((r - .077), (y - .525 + .012 * np.cos(a + .7)) * .72) - .0195; return smin(t1, t2, .006) + .0026 * np.sin(a * 11 + y * 130) + .0012 * noise(p, 90, 3)
    add('atki', scarf, A([-.15, TOR + .4, -.15]), A([.15, TOR + .59, .14]), .0046, 1300, L['scarf'], w_torso, .12)
# --- AO, ağırlık, dışa aktarım ---
ao(P, .1, .38, 28)
for p in P:
    p['c'] = p['c'] * (p['ao'] ** 1.25)[:, None]; n = len(p['v']); M_ = np.zeros((n, 15))
    for k, w in p['w'].items(): M_[:, BN[k]] = np.maximum(0, w)
    M_ /= np.maximum(M_.sum(1), 1e-9)[:, None]; i = np.argsort(-M_, 1)[:, :4]; w = np.take_along_axis(M_, i, 1); p['bi'] = i; p['bw'] = w / w.sum(1)[:, None]
def join(ps, name):
    k = 0; T = []
    for p in ps: T.append(p['t'] + k); k += len(p['v'])
    return dict(name=name, t=np.concatenate(T), **{q: np.concatenate([p[q] for p in ps]) for q in ('v', 'n', 'c', 'bi', 'bw')})
J = join(P, ID); size = write(os.path.join(OUT, ID + '.vlk'), [J]); show([J], ID); print('KARAKTER', ID, 'ucgen', len(J['t']), 'kose', len(J['v']), 'KB', size // 1024)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, ID + '.blend'), compress=True)
preview(os.path.join(OUT, ID + '.png'), (-1.5, 1.45, 3.1), (0, .92, 0), (480, 900), 58); preview(os.path.join(OUT, ID + '_yuz.png'), (-.42, 1.68, .95), (0, O[1] + .14, 0), (560, 600), 70)
