# Ortak araçlar: işaretli uzaklık alanından (SDF) yontma, Blender'da sadeleştirme, AO pişirme ve sıkı ikili dışa aktarım.
import bpy, bmesh, math, json, struct, os
import numpy as np
from skimage import measure
from mathutils import Vector, Matrix
A = np.asarray
def lin(h):                                               # 0xRRGGBB -> doğrusal
    c = np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
L2 = lambda v: np.sqrt((v * v).sum(-1))
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ell(p, c, r): q = (p - A(c)); r = A(r); k0 = L2(q / r); k1 = L2(q / (r * r)); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def cap(p, a, b, r0, r1=None):
    a, b = A(a, float), A(b, float); r1 = r0 if r1 is None else r1; d = b - a; h = np.clip(((p - a) @ d) / max(1e-9, d @ d), 0, 1); return L2(p - a - h[..., None] * d) - (r0 + (r1 - r0) * h)
def rbox(p, c, h, r, R=None):
    q = p - A(c)
    if R is not None: q = q @ A(R)
    q = np.abs(q) - A(h) + r; return L2(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def stack(p, rows, e=2.0):                                # y boyunca (y, rx, rz, ox, oz) üstelips kesitleri
    R = A(rows, float); y = p[..., 1]; o = np.argsort(R[:, 0]); R = R[o]
    def cub(i):                                           # yumuşak ara değer
        Y = R[:, 0]; V = R[:, i]; m = np.gradient(V, Y); k = np.clip(np.searchsorted(Y, y) - 1, 0, len(Y) - 2); h = Y[k + 1] - Y[k]; t = np.clip((y - Y[k]) / h, 0, 1); return V[k] * (1 + 2 * t) * (1 - t) ** 2 + m[k] * h * t * (1 - t) ** 2 + V[k + 1] * t * t * (3 - 2 * t) + m[k + 1] * h * t * t * (t - 1)
    rx, rz, ox, oz = np.maximum(cub(1), .004), np.maximum(cub(2), .004), cub(3), cub(4); u, v = (p[..., 0] - ox) / rx, (p[..., 2] - oz) / rz; g = (np.abs(u) ** e + np.abs(v) ** e + 1e-9) ** (1 / e); rad = np.hypot(p[..., 0] - ox, p[..., 2] - oz); d = rad * (1 - 1 / np.maximum(g, .02)); cy = np.maximum(R[0, 0] - y, y - R[-1, 0]); return np.where(cy > 0, np.hypot(np.maximum(d, 0), cy) if False else np.maximum(d, cy), d)
def grid_mesh(f, lo, hi, h):                              # SDF -> ağ (marching cubes)
    lo, hi = A(lo, float), A(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]; V = np.empty(n, np.float32)
    for s in range(0, n[0], 24): P = np.stack(np.meshgrid(ax[0][s:s + 24], ax[1], ax[2], indexing='ij'), -1); V[s:s + 24] = f(P)
    V[0], V[-1], V[:, 0], V[:, -1], V[:, :, 0], V[:, :, -1] = [np.maximum(q, h) for q in (V[0], V[-1], V[:, 0], V[:, -1], V[:, :, 0], V[:, :, -1])]
    if V.min() > 0: raise ValueError('bos')
    v, t, _, _ = measure.marching_cubes(V, 0, spacing=(h,) * 3, gradient_direction='ascent'); return v + lo, t
def mesh(name, v, t):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(q) for q in v], [], [tuple(map(int, q)) for q in t]); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def apply(o):
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; return o
def sculpt(name, f, lo, hi, h, tris, normal=None):        # SDF -> Blender nesnesi -> sadeleştirme; normaller alanın eğiminden
    v, t = grid_mesh(f, lo, hi, h); o = mesh(name, v, t); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / max(1, len(t))); apply(o); V, T = arrays(o); e = h * .6; N = np.stack([f(V + d) - f(V - d) for d in np.eye(3) * e], -1); N /= np.maximum(L2(N), 1e-9)[:, None]; fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T[:, ::-1].copy() if (fn * N[T[:, 0]]).sum() < 0 else T; return dict(o=o, v=V, t=T, n=N)
def arrays(o):
    me = o.data; me.calc_loop_triangles(); v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); t = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('vertices', t); return v.reshape(-1, 3), t.reshape(-1, 3)
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def ao(parts, dist=.12, floor=.42, n=40):                  # BVH ile köşe başına ortam kapanması
    from mathutils.bvhtree import BVHTree
    V, T, k = [], [], 0
    for p in parts: V.append(p['v']); T.append(p['t'] + k); k += len(p['v'])
    V, T = np.concatenate(V), np.concatenate(T); b = BVHTree.FromPolygons(V.tolist(), T.tolist()); g = (1 + 5 ** .5) / 2; D = []
    for i in range(n): z = 1 - (i + .5) / n; a = 2 * math.pi * i / g; r = math.sqrt(1 - z * z); D.append((r * math.cos(a), r * math.sin(a), z))
    for p in parts:
        out = np.ones(len(p['v']))
        for i, (v, nn) in enumerate(zip(p['v'], p['n'])):
            q = Vector(nn).to_track_quat('Z', 'Y'); s = 0; o = Vector(v) + Vector(nn) * .003
            for d in D:
                h = b.ray_cast(o, q @ Vector(d), dist)
                if h[0] is not None: s += 1 - h[3] / dist
            out[i] = max(floor, 1 - s / n * 1.5)
        p['ao'] = out
def write(path, meshes):                                   # [{name, v, n, t, c, (uv), (bi, bw), mat}] -> nicelenmiş ikili
    head, buf = [], b''
    def put(a):
        nonlocal buf; b = a.tobytes(); o = len(buf); buf += b + b'\0' * (-len(b) % 4); return o
    for m in meshes:
        v = A(m['v'], float); lo, hi = v.min(0), v.max(0); s = float(max((hi - lo).max(), 1e-6)); nv = len(v); q = np.zeros((nv, 4), np.uint16); q[:, :3] = np.round((v - lo) / s * 65535); N = np.zeros((nv, 4), np.int8); N[:, :3] = np.round(np.clip(m['n'], -1, 1) * 127); C = np.zeros((nv, 4), np.uint8); C[:, :3] = np.round(np.sqrt(np.clip(m['c'], 0, 1)) * 255); C[:, 3] = np.round(np.clip(m.get('tint', np.zeros(nv)), 0, 1) * 255)
        h = dict(name=m['name'], mat=m.get('mat', ''), nv=nv, ni=int(m['t'].size), lo=[round(float(x), 6) for x in lo], s=round(s, 7), p=put(q), n=put(N), c=put(C), i=put(A(m['t']).astype(np.uint16).ravel()))
        assert nv < 65536
        if 'uv' in m: h['u'] = put(A(m['uv'], np.float32))
        if 'bi' in m: w = np.round(m['bw'] * 255).astype(int); w[:, 0] += 255 - w.sum(1); h['bi'] = put(m['bi'].astype(np.uint8)); h['bw'] = put(w.astype(np.uint8))
        head.append(h)
    j = json.dumps(head, separators=(',', ':'), ensure_ascii=True).encode(); j += b' ' * (-len(j) % 4); open(path, 'wb').write(b'VADI' + struct.pack('<I', len(j)) + j + buf); return len(buf)
def preview(path, cam, at, res=(700, 900), lens=60, lights=None):
    sc = bpy.context.scene; B = lambda p: Vector((p[0], -p[2], p[1]))
    if not sc.world: w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.09, .1, .13, 1)
    if not sc.camera:
        for loc, e, s, c in lights or [((-1.6, 2.6, 2.4), 70, .9, (1, .82, .62)), ((2.2, 2.2, -1.6), 60, .8, (.55, .72, 1)), ((1.8, 1.4, 2.4), 18, 1.6, (1, 1, 1))]:
            d = bpy.data.lights.new('l', 'AREA'); d.energy = e; d.size = s; d.color = c; o = bpy.data.objects.new('l', d); o.location = B(loc); o.rotation_euler = (B(at) - o.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
        c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(c); sc.camera = c
    c = sc.camera; c.data.lens = lens; c.location = B(cam); c.rotation_euler = (B(at) - c.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.engine = 'CYCLES'; sc.cycles.samples = 20; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 3; sc.view_settings.view_transform = 'AgX'; sc.render.resolution_x, sc.render.resolution_y = res; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
_vm = None
def show(parts, name, rough=.7):                           # parçaları köşe renkli tek Blender nesnesine çevir (önizleme + .blend)
    global _vm; V, T, C, N, k = [], [], [], [], 0
    for p in parts: V.append(p['v']); T.append(p['t'] + k); C.append(p['c']); N.append(p['n']); k += len(p['v'])
    V, T, C, N = map(np.concatenate, (V, T, C, N)); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; o = mesh(name, np.stack([V[:, 0], -V[:, 2], V[:, 1]], -1), T); me = o.data; me.validate(); ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[C, np.ones(len(C))].ravel()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices(np.stack([N[:, 0], -N[:, 2], N[:, 1]], -1).tolist())
    if not _vm: _vm = bpy.data.materials.new('renk'); _vm.use_nodes = True; t = _vm.node_tree; a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); t.links.new(a.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough
    me.materials.append(_vm); return o
