// Karakterler (tek çizim çağrılı iskeletli model) ve silahlar
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import gT from '../assets/tabanca.glb'; import gK from '../assets/kales.glb'; import gP from '../assets/pompali.glb';
const C = new THREE.Color();
// Blender'da modellenmiş silahlar (blender/silahlar.py)
export const GUNS = {};
export async function loadGuns() { const L = new GLTFLoader(); await Promise.all(Object.entries({ tabanca: gT, kales: gK, pompali: gP }).map(async ([k, b]) => { const r = await L.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''), g = GUNS[k] = {}; r.scene.updateMatrixWorld(true); r.scene.traverse(o => { if (o.isMesh) { g[o.name] = o.geometry.applyMatrix4(o.matrixWorld); if (o.name === 'body') g.m = o.material } }); for (const t of [g.m.map, g.m.roughnessMap]) t.anisotropy = 8 })) }
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.b = []; this.i = [] }
  add(g, col, bone = 0, m) {
    if (m) { g = g.clone().applyMatrix4(m) } const o = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal; const K = col === null ? g.attributes.color : null; if (!K) C.set(col);
    for (let i = 0; i < P.count; i++) { if (K) C.setRGB(K.getX(i), K.getY(i), K.getZ(i)); this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(C.r, C.g, C.b); this.b.push(bone, 0, 0, 0) }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(o + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(o + i); return this;
  }
  out(skin) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); if (skin) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.b, 4)); const w = new Float32Array(this.p.length / 3 * 4); for (let i = 0; i < w.length; i += 4) w[i] = 1; g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)) } return g }
}
// halkalar: [y, rx, rz, ox, oz]
export function loft(R, seg = 16, e = 1, capped = true) {
  const p = [], ix = []; const pw = v => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (const [y, rx, rz, ox = 0, oz = 0] of R) for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2; p.push(ox + pw(Math.sin(a)) * rx, y, oz + pw(Math.cos(a)) * rz) }
  const up = R[R.length - 1][0] > R[0][0];
  for (let r = 0; r < R.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + (i + 1) % seg, c = a + seg, d = b + seg; up ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d) }
  if (capped) for (const r of [0, R.length - 1]) { const k = p.length / 3, q = R[r]; p.push(q[3] || 0, q[0], q[4] || 0); for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + (i + 1) % seg; (r === 0) === up ? ix.push(k, b, a) : ix.push(k, a, b) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const M = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
const sph = (r, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b);
const bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
// yandan profil: [z,y] noktaları, x kalınlığı
export function ext(pts, w, bev = .003) { const s = new THREE.Shape(pts.map(q => new THREE.Vector2(...q))); const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * bev, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -(w - 2 * bev) / 2); g.rotateY(-Math.PI / 2); return g }
const tube = (r, z0, z1, y = 0, x = 0, seg = 14) => { const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); return g };

/* ---------- silahlar: orijin kabza üstü, namlu +Z ----------  parça: [geo, renk, tür] */
export function gunParts(t) {
  const P = [], a = (g, c, k = 'metal') => P.push([g, c, k]); const K = 0x202226, K2 = 0x34373c, S = 0x6e737a, W = 0x6a3417, B = 0x111214;
  if (t === 'tabanca') {
    a(ext([[-.045, .012], [.165, .012], [.17, .02], [.17, .044], [.165, .05], [-.05, .05], [-.052, .03]], .028, .004), K2);                  // sürgü
    for (let i = 0; i < 6; i++) a(ext([[-.04 + i * .008, .02], [-.037 + i * .008, .02], [-.037 + i * .008, .046], [-.04 + i * .008, .046]], .0295, 0), B);
    a(ext([[-.05, .012], [.15, .012], [.15, -.004], [.055, -.006], [.05, -.012], [-.04, -.012]], .025, .003), K);
    a(ext([[-.045, .006], [.004, .004], [-.012, -.05], [-.02, -.105], [-.066, -.1], [-.056, -.05]], .029, .006), B, 'poly');
    a(ext([[.004, -.008], [.055, -.008], [.055, -.012], [.046, -.036], [.006, -.036], [.002, -.03], [.008, -.031], [.043, -.031], [.049, -.012], [.004, -.012]], .01, .001), K); a(ext([[.018, -.01], [.024, -.01], [.02, -.028], [.015, -.028]], .006, .001), S);
    a(tube(.0165, .165, .33, .031), B); a(tube(.0175, .17, .185, .031), K2); a(tube(.0085, .329, .3315, .031), 0x000000);
    a(ext([[.15, .05], [.16, .05], [.157, .058], [.152, .058]], .004, 0), S); a(ext([[-.045, .05], [-.036, .05], [-.036, .058], [-.045, .058]], .006, 0).translate(.007, 0, 0), B); a(ext([[-.045, .05], [-.036, .05], [-.036, .058], [-.045, .058]], .006, 0).translate(-.007, 0, 0), B);
    a(ext([[.02, .026], [.06, .026], [.06, .044], [.02, .044]], .0288, 0), S);
    return { P, muz: [0, .031, .335], left: [-.012, -.05, -.005], sight: .057, mag: null };
  }
  if (t === 'kales') {
    a(ext([[-.09, -.01], [.2, -.01], [.2, .035], [.17, .052], [-.09, .052], [-.1, .02]], .038, .005), K2); a(ext([[-.095, .05], [.13, .05], [.11, .072], [-.085, .068]], .034, .006), K);
    a(ext([[.2, -.012], [.42, 0], [.42, .034], [.2, .036]], .046, .009), W, 'wood'); a(ext([[.21, .042], [.4, .044], [.4, .068], [.21, .068]], .034, .009), W, 'wood');
    a(tube(.0085, .4, .72, .032), K); a(tube(.011, .4, .52, .058), K); a(tube(.0125, .68, .74, .032), K2); a(tube(.006, .739, .7415, .032), 0);
    a(ext([[.63, .03], [.655, .03], [.648, .1], [.639, .1]], .008, .001), K); a(ext([[.12, .066], [.18, .066], [.17, .08], [.12, .084]], .016, .002), K);
    a(ext([[-.095, .042], [-.13, .036], [-.33, .012], [-.345, -.1], [-.33, -.105], [-.12, -.012], [-.095, -.012]], .036, .008), W, 'wood'); a(ext([[-.332, .014], [-.342, .013], [-.357, -.1], [-.347, -.104]], .038, .003), B);
    a(ext([[-.07, -.006], [-.028, -.006], [-.045, -.095], [-.085, -.09]], .028, .007), W, 'wood');
    a(ext([[-.025, -.01], [.05, -.01], [.05, -.014], [.042, -.045], [-.02, -.045], [-.02, -.04], [.038, -.04], [.045, -.014], [-.025, -.014]], .01, .001), K); a(ext([[-.005, -.01], [.003, -.01], [.004, -.034], [-.001, -.034]], .006, 0), S);
    const mg = ext([[.055, 0], [.115, 0], [.125, -.06], [.148, -.12], [.18, -.172], [.132, -.196], [.098, -.14], [.072, -.07]], .026, .004); a(tube(.006, .02, .06, .035, .024), S);
    return { P, mag: [mg, K], muz: [0, .032, .745], left: [0, -.012, .31], sight: .101 };
  }
  // pompalı
  a(ext([[-.09, -.012], [.16, -.012], [.165, .04], [.15, .05], [-.08, .046], [-.1, .02]], .036, .006), K2); a(tube(.0125, .15, .66, .034), K); a(tube(.0115, .15, .56, .008), K); a(tube(.0135, .55, .575, .008), K2); a(tube(.0095, .659, .6615, .034), 0); a(sph(.005), 0xd9b25a, undefined); P[P.length - 1][0].translate(0, .05, .648);
  a(ext([[-.095, .038], [-.14, .026], [-.35, .006], [-.36, -.105], [-.345, -.11], [-.15, -.03], [-.1, -.055], [-.07, -.05], [-.05, -.012], [-.09, -.012]], .034, .009), W, 'wood'); a(ext([[-.348, .006], [-.36, .005], [-.373, -.104], [-.36, -.11]], .036, .003), B); a(ext([[-.04, -.01], [.03, -.01], [.03, -.014], [.022, -.04], [-.034, -.04], [-.034, -.035], [.018, -.035], [.024, -.014], [-.04, -.014]], .01, .001), K); a(ext([[.02, .01], [.09, .01], [.09, .032], [.02, .032]], .0375, 0), S);
  const pump = ext([[.25, -.018], [.42, -.018], [.43, .008], [.42, .028], [.25, .028], [.24, .008]], .044, .011);
  return { P, mag: [pump, W, 'wood'], muz: [0, .034, .665], left: [0, -.01, .33], sight: .054, pump: true };
}

/* ---------- karakter ---------- */
const BN = { root: 0, hips: 1, torso: 2, head: 3, uaR: 4, faR: 5, uaL: 6, faL: 7, thR: 8, shR: 9, ftR: 10, thL: 11, shL: 12, ftL: 13, gun: 14 };
export const LOOKS = {
  adam: { suit: 0x1b1d23, shirt: 0xe6e2d8, tie: 0x15161a, skin: 0xb98563, hair: 0x15100d, mus: 1, gun: 'tabanca' },
  adam2: { suit: 0x33302e, shirt: 0x1c1c20, tie: 0, skin: 0xa87352, hair: 0x1a130e, glass: 1, gun: 'tabanca' },
  tetikci: { suit: 0x3a2417, shirt: 0x5a5c58, tie: 0, skin: 0xb27d5b, hair: 0x0e0b0a, leather: 1, beard: 1, pants: 0x232a38, gun: 'kales' },
  tetikci2: { suit: 0x23262a, shirt: 0x6b1d1d, tie: 0, skin: 0xa26e4d, hair: 0x120e0c, leather: 1, cap: 0x3b3833, mus: 1, pants: 0x2f2b27, gun: 'kales' },
  koruma: { suit: 0x101216, shirt: 0xd9d6cf, tie: 0x5c1015, skin: 0xb07b5a, hair: 0x100c0a, vest: 1, bald: 1, beard: 1, big: 1.08, gun: 'pompali' },
  rifat: { suit: 0x4a1a20, shirt: 0xe0d8c4, tie: 0, skin: 0xa8714e, hair: 0x4b463f, mus: 2, patch: 1, big: 1.06, gun: 'pompali', chain: 1 },
  sarraf: { suit: 0x25262e, shirt: 0xf0ece2, tie: 0x7a1218, skin: 0xc09070, hair: 0x9b978f, mus: 1, coat: 0x17161a, big: 1.05, gun: 'kales', chain: 1 },
  davut: { suit: 0x5c5038, shirt: 0xcfc6ae, tie: 0, skin: 0xb98563, hair: 0xbab6ac, mus: 2, vestC: 0x3a3426, gun: null },
  poyraz: { suit: 0x14161b, shirt: 0x24262c, tie: 0, skin: 0xb8845f, hair: 0x14100d, beard: 1, coat: 0x121419, gun: null },
  yuru: { suit: 0x1b1e26, shirt: 0x24262c, tie: 0, skin: 0xb8845f, hair: 0x14100d, beard: 1, coat: 0x272a33, cloth: 1, scarf: 0x480c10, gun: null },
  nihat: { suit: 0x3b4048, shirt: 0xe8e4da, tie: 0x26324a, skin: 0xbb8a68, hair: 0x6b665f, glass: 0, gun: null },
};
const cache = {};
function charGeo(id) {
  if (cache[id]) return cache[id]; const L = LOOKS[id], G = new Geo(), pants = L.pants ?? L.suit, S = L.suit;
  const T = [[-.06, .155, .105, 0, 0], [.04, .15, .102, 0, 0], [.16, .158, .11, 0, .004], [.3, .182, .124, 0, .008], [.4, .196, .122, 0, .002], [.465, .178, .1, 0, -.008], [.505, .11, .075, 0, -.012], [.53, .062, .06, 0, -.01]];
  const fz = y => { for (let i = 0; i < T.length - 1; i++) if (y <= T[i + 1][0]) { const t = (y - T[i][0]) / (T[i + 1][0] - T[i][0]); return [T[i][1] + (T[i + 1][1] - T[i][1]) * t, T[i][2] + (T[i + 1][2] - T[i][2]) * t, T[i][4] + (T[i + 1][4] - T[i][4]) * t] } return [.06, .06, -.01] };
  const strip = (pts, col, off) => { // pts: [y,xL,xR]
    const p = [], ix = [], N = 5; for (const [y, a, b] of pts) for (let k = 0; k <= N; k++) { const x = a + (b - a) * k / N, [rx, rz, oz] = fz(y); p.push(x, y, oz + rz * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x / rx), 2 / .85)), .425) + off) }
    for (let r = 0; r < pts.length - 1; r++) for (let k = 0; k < N; k++) { const a = r * (N + 1) + k; ix.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); G.add(g, col, BN.torso) };
  const ys = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  G.add(loft(T, 22, .85), S, BN.torso);
  const open = L.leather ? .02 : .15, hw = y => Math.max(.003, (y - open) / (.5 - open) * .07);
  strip(ys(open, .505, 8).map(y => [y, -hw(y) - .006, hw(y) + .006]), L.shirt, .004);
  if (L.tie) strip(ys(.12, .49, 6).map(y => [y, -.012 - (y < .2 ? .008 : 0), .012 + (y < .2 ? .008 : 0)]), L.tie, .009);
  if (L.chain) strip([[.33, -.008, .008], [.345, -.03, .03], [.352, -.03, .03]], 0xd0a94a, .012);
  const lap = new THREE.Color(S).multiplyScalar(L.leather ? 1.5 : 1.7).getHex();
  for (const s of [-1, 1]) strip(ys(open, .47, 6).map(y => { const h = hw(y), w = .008 + .04 * Math.sin(Math.PI * Math.min(1, (y - open) / (.5 - open) * 1.02)); return s > 0 ? [y, h, h + w] : [y, -h - w, -h] }), lap, .009);
  if (L.vest) G.add(loft([[.06, .166, .128, 0, .004], [.2, .176, .134, 0, .006], [.36, .19, .14, 0, .004], [.4, .15, .13, 0, .002]], 18, .75), 0x23262a, BN.torso), [-.07, 0, .07].forEach(x => G.add(bx(.052, .08, .03), 0x2e3236, BN.torso, M(x, .13, .14)));
  if (L.vestC) strip(ys(.0, .4, 6).map(y => [y, -.1, .1]), L.vestC, .003);
  strip(ys(.02, .11, 1).map(y => [y, .001, .005]), 0x0b0b0d, .012); for (const y of [.05, .1]) G.add(sph(.007, 6, 4), 0x0b0b0d, BN.torso, M(.012, y, fz(y)[1] + .01));
  // kalça + palto
  G.add(loft([[-.09, .15, .1], [-.02, .158, .108], [.07, .154, .104]], 18, .85), pants, BN.hips); G.add(loft([[.035, .153, .105], [.06, .153, .105]], 18, .85), 0x0c0b0b, BN.hips);
  if (!L.leather) G.add(loft([[-.13, .178, .128], [-.02, .168, .118], [.09, .156, .106]], 20, .85, false), S, BN.hips);
  if (L.coat) { const cg = loft([[-.52, .24, .2, 0, -.03], [-.3, .215, .175, 0, -.02], [-.05, .185, .14, 0, -.01], [.1, .172, .122]], 22, .85, false); if (!L.cloth) G.add(cg, L.coat, BN.hips); const T2 = T.map((r, i) => [r[0], r[1] + .016, r[2] + (i > 5 ? .012 : .002), 0, r[4] - .012]); G.add(loft(T2, 22, .85), L.coat, BN.torso); for (const s of [-1, 1]) strip(ys(.05, .5, 6).map(y => s > 0 ? [y, .05 + y * .05, .1] : [y, -.1, -.05 - y * .05]), L.coat, .02) }
  // baş
  const sk = L.skin; G.add(loft([[-.03, .058, .06, 0, -.01], [.06, .052, .056, 0, -.004], [.075, .05, .066, 0, .02], [.1, .066, .084, 0, .016], [.14, .073, .094, 0, .01], [.18, .077, .097, 0, .004], [.22, .077, .097, 0, 0], [.26, .067, .085, 0, -.004], [.285, .044, .058, 0, -.006], [.295, .012, .02, 0, -.006]], 20, .93), sk, BN.head);
  G.add(ext([[.09, .195], [.118, .15], [.108, .142], [.088, .142]], .024, .006), sk, BN.head); G.add(bx(.092, .013, .02), sk, BN.head, M(0, .198, .092)); G.add(bx(.04, .006, .01), 0x7a4438, BN.head, M(0, .117, .099));
  for (const s of [-1, 1]) { G.add(sph(.02, 8, 6), sk, BN.head, M(s * .078, .17, -.002, 0, 0, 0, [.45, 1.3, .9])); if (!(L.patch && s > 0)) { G.add(sph(.0115, 8, 6), 0xe9e4da, BN.head, M(s * .031, .178, .088)); G.add(sph(.0062, 6, 5), 0x20130b, BN.head, M(s * .031, .178, .0965)) } G.add(bx(.034, .008, .012), L.hair, BN.head, M(s * .032, .2, .099, 0, s * .2, -s * .12)) }
  if (L.patch) { G.add(sph(.022, 10, 6), 0x0a0a0a, BN.head, M(.032, .178, .088, 0, .2, 0, [1, 1, .4])); G.add(loft([[.2, .08, .101], [.206, .08, .101]], 18, .93, false), 0x0a0a0a, BN.head) }
  if (L.glass) { for (const s of [-1, 1]) { G.add(sph(.023, 10, 6), 0x08090b, BN.head, M(s * .032, .177, .096, 0, 0, 0, [1.05, .8, .35])); G.add(bx(.003, .005, .1), 0x111111, BN.head, M(s * .078, .184, .045)) } G.add(bx(.02, .004, .004), 0x111111, BN.head, M(0, .183, .103)) }
  if (L.mus) { const w = L.mus > 1 ? 1.35 : 1; for (const s of [-1, 1]) G.add(cap(.0075 * w, .024 * w), L.hair, BN.head, M(s * .017 * w, .13, .1, 0, s * .25, Math.PI / 2 - s * .22 * w)) }
  if (L.beard) G.add(loft([[.07, .053, .07, 0, .021], [.1, .069, .0875, 0, .017], [.128, .0735, .09, 0, .008], [.165, .0785, .08, 0, -.012]], 20, .93, false), new THREE.Color(L.hair).lerp(new THREE.Color(sk), .28).getHex(), BN.head);
  if (!L.bald) { G.add(loft([[.1, .066, .06, 0, -.045], [.16, .081, .074, 0, -.034], [.205, .083, .084, 0, -.022], [.235, .083, .1, 0, -.004], [.27, .074, .094, 0, -.002], [.298, .05, .068, 0, -.006], [.308, .014, .02, 0, -.008]], 20, .93), L.hair, BN.head) }
  if (L.scarf) { G.add(loft([[.45, .115, .1, 0, -.006], [.475, .128, .116, 0, -.002], [.505, .118, .108, 0, 0], [.525, .1, .092, 0, 0]], 18), L.scarf, BN.torso); G.add(loft([[.505, .098, .09, 0, .004], [.53, .108, .102, 0, .004], [.555, .1, .094, 0, .004], [.57, .08, .078, 0, 0]], 18), new THREE.Color(L.scarf).multiplyScalar(.8).getHex(), BN.torso) }
  if (L.cap) { G.add(loft([[.222, .088, .108, 0, 0], [.25, .096, .116, 0, .004], [.29, .085, .1, 0, 0], [.31, .03, .04]], 18, .95), L.cap, BN.head); G.add(loft([[.222, .07, .05, 0, .1], [.232, .07, .05, 0, .1]], 14), L.cap, BN.head) }
  G.add(loft([[-.005, .074, .072, 0, -.012], [.055, .062, .066, 0, -.006]], 16, 1, false), L.shirt, BN.head);
  // kollar
  for (const [u, f] of [[BN.uaR, BN.faR], [BN.uaL, BN.faL]]) {
    const A = L.vest && !L.coat ? L.shirt : L.coat || S; G.add(sph(.074, 12, 8), A, u, M(0, -.01, 0, 0, 0, 0, [.95, 1, .95])); G.add(loft([[.03, .06, .062], [-.1, .06, .062], [-.3, .049, .05]], 12), A, u); G.add(sph(.05, 10, 6), A, f); G.add(loft([[.02, .049, .05], [-.12, .046, .046], [-.245, .039, .039]], 12), A, f);
    G.add(loft([[-.24, .035, .035], [-.258, .035, .035]], 12), L.shirt, f); G.add(loft([[-.25, .024, .027], [-.28, .026, .036], [-.33, .024, .038], [-.35, .014, .026]], 10), sk, f); G.add(cap(.0105, .035), sk, f, M(.004, -.295, .034, .5, 0, 0));
  }
  for (const [t, s, k] of [[BN.thR, BN.shR, BN.ftR], [BN.thL, BN.shL, BN.ftL]]) { G.add(loft([[.05, .084, .092], [-.12, .082, .088], [-.42, .06, .064], [-.47, .056, .06]], 14), pants, t); G.add(loft([[.03, .056, .06, 0, .002], [-.14, .058, .066, 0, -.008], [-.36, .052, .062], [-.41, .052, .064]], 14), pants, s); G.add(loft([[.03, .036, .04], [.0, .042, .058, 0, .006], [-.03, .044, .115, 0, .05], [-.05, .045, .13, 0, .056], [-.062, .044, .128, 0, .056]], 14, .9), 0x0d0b0a, k) }
  if (L.gun && GUNS[L.gun]) G.add(GUNS[L.gun].lod, null, BN.gun); else if (L.gun) { const g = gunParts(L.gun); for (const [q, c] of g.P) G.add(q, c, BN.gun); if (g.mag) G.add(g.mag[0], g.mag[1], BN.gun) }
  return cache[id] = G.out(true);
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
function ik(A, B, from, to, pole, la, lb) {
  A.position.copy(from); _a.copy(to).sub(from); let d = Math.min(_a.length(), la + lb - .002); d = Math.max(d, .06); _y.copy(_a).normalize().negate(); _z.copy(pole).addScaledVector(_y, -pole.dot(_y)).normalize(); _x.crossVectors(_y, _z); _m.makeBasis(_x, _y, _z);
  const a = Math.acos(Math.min(1, Math.max(-1, (la * la + d * d - lb * lb) / (2 * la * d)))), k = Math.PI - Math.acos(Math.min(1, Math.max(-1, (la * la + lb * lb - d * d) / (2 * la * lb)))); A.quaternion.setFromRotationMatrix(_m).multiply(_q.setFromAxisAngle(X, -a)); B.quaternion.setFromAxisAngle(X, k);
}
export function litMat(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, envMapIntensity: .5, ...o }); const U = m.userData.u = { uAmb: { value: new THREE.Color(.2, .2, .25) }, uCol: { value: new THREE.Color(0, 0, 0) }, uDir: { value: new THREE.Vector3(0, 1, 0) }, uHit: { value: 0 }, uRim: { value: .2 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAmb,uCol,uDir; uniform float uHit,uRim;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{vec3 ld=normalize((viewMatrix*vec4(uDir,0.)).xyz); float nl=max(0.,dot(normal,ld)*.9+.1); reflectedLight.indirectDiffuse+=(uAmb*(.72+.28*(normal.y))+uCol*nl)*diffuseColor.rgb; vec3 hv=normalize(ld+normalize(vViewPosition)); reflectedLight.directSpecular+=uCol*pow(max(0.,dot(normal,hv)),mix(60.,10.,material.roughness))*mix(.4,.03,material.roughness); float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.); reflectedLight.directSpecular+=(uAmb+uCol*.3)*rim*uRim; reflectedLight.indirectSpecular*=clamp(dot(uAmb,vec3(1.)),0.,1.); reflectedLight.indirectDiffuse+=vec3(.7,.1,.05)*uHit;}') }; return m;
}
/* Adım döngüsü: basan ayak dünyada kilitlidir, yalnızca havadaki ayak yer değiştirir */
class Gait {
  constructor() { this.f = [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, sw: false, s: 0, px: 0, pz: 0, py: 0, st: .3, pit: 0, lift: 0, tm: 1 })); this.ph = .1; this.init = false; this.hit = 0; this.spd = 0 }
  up(dt, X, Z, yaw, vx, vz, o) { // dünya konumu ve hızı
    const v = Math.hypot(vx, vz), S = Math.sin(yaw), C = Math.cos(yaw), F = this.f, side = [-1, 1]; this.spd += (v - this.spd) * Math.min(1, dt * 10); const mv = v > .12, SL = Math.min(2.7, .72 + .46 * v), Tc = SL / Math.max(v, .12), be = Math.max(.42, .66 - .045 * v); this.hit = 0;
    const neu = i => { const lx = side[i] * o.wide, lz = i ? o.fz : o.bz; return [X + lx * C + lz * S, Z - lx * S + lz * C] };
    if (!this.init || Math.hypot(F[0].x - X, F[0].z - Z) > 2) { this.init = true; for (let i = 0; i < 2; i++) { const n = neu(i); Object.assign(F[i], { x: n[0], z: n[1], yaw, sw: false, pit: 0, lift: 0 }) } }
    if (mv) this.ph = (this.ph + dt / Tc) % 1;
    for (let i = 0; i < 2; i++) {
      const f = F[i], p = (this.ph + i * .5) % 1;
      if (mv) {
        const far = Math.hypot(f.x - X, f.z - Z) > SL * .62 + .12;
        if (!f.sw && (p >= be || far)) { f.sw = true; f.s = 0; f.px = f.x; f.pz = f.z; f.py = f.yaw; f.p0 = f.pit; f.tm = Math.max(.14, p >= be ? (1 - p) * Tc : Tc * (1 - be)) }
        if (!f.sw) { const e = p / be; f.st = e; f.pit = e < .14 ? -.3 * (1 - e / .14) * Math.min(1, v) : e > .62 ? Math.pow((e - .62) / .38, 1.5) * .72 * Math.min(1.1, v / 1.2) : 0; f.lift = 0 }
      } else if (!f.sw) { f.pit *= Math.exp(-dt * 12); if (f.pit < .02 && f.pit > -.02) f.pit = 0; const n = neu(i), a = Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw)); if (!F[1 - i].sw && (Math.hypot(n[0] - f.x, n[1] - f.z) > .13 || Math.abs(a) > .6)) { f.sw = true; f.s = 0; f.px = f.x; f.pz = f.z; f.py = f.yaw; f.p0 = f.pit; f.tm = .34 } }
      if (f.sw) {
        f.s = Math.min(1, f.s + dt / f.tm); const s = f.s, left = (1 - s) * f.tm, ah = mv ? left + be * Tc * .5 : 0, w = mv ? [X + side[i] * o.wide * .72 * C + vx * ah, Z - side[i] * o.wide * .72 * S + vz * ah] : neu(i), e = s * s * (3 - 2 * s); f.x = f.px + (w[0] - f.px) * e; f.z = f.pz + (w[1] - f.pz) * e; f.yaw = f.py + Math.atan2(Math.sin(yaw - f.py), Math.cos(yaw - f.py)) * e; f.pit = s < .55 ? f.p0 + (.12 - f.p0) * (s / .55) : .12 + ((mv ? -.3 * Math.min(1, v) : 0) - .12) * ((s - .55) / .45); f.lift = Math.sin(Math.PI * Math.min(1, s * 1.04)) * (.045 + .035 * v); if (s >= 1) { f.sw = false; f.lift = 0; this.hit = Math.min(1.5, .5 + v * .4); this.hi = i }
      }
    }
  }
}
// ayak bileği kayması: topuk ya da burun etrafında dönme
const ankle = th => { const s = Math.sin(th), c = Math.cos(th); return th >= 0 ? [.062 * c + .15 * s, .15 + .062 * s - .15 * c] : [.062 * c - .05 * s, -.05 + .062 * s + .05 * c] };
const HIP = .94, G0 = { tabanca: { up: [0, .4, .4], lo: [.23, -.06, .06], loR: [1.35, 0, 0] }, kales: { up: [.09, .36, .2], lo: [.1, .12, .2], loR: [.55, -.75, 0] }, pompali: { up: [.09, .35, .2], lo: [.1, .12, .2], loR: [.55, -.75, 0] } };
export class Char {
  constructor(id) {
    const L = this.L = LOOKS[id]; this.id = id; this.gt = L.gun; const b = this.b = {}, list = []; for (const k in BN) list.push(b[k] = new THREE.Bone());
    b.root.add(b.hips); b.hips.add(b.torso); b.torso.add(b.head, b.uaR, b.uaL, b.gun); b.uaR.add(b.faR); b.uaL.add(b.faL); b.root.add(b.thR, b.thL); b.thR.add(b.shR); b.thL.add(b.shL); b.shR.add(b.ftR); b.shL.add(b.ftL);
    b.head.position.set(0, .535, 0); b.torso.position.y = .06; for (const k of ['faR', 'faL']) b[k].position.y = -.29; for (const k of ['shR', 'shL']) b[k].position.y = -.44; for (const k of ['ftR', 'ftL']) b[k].position.y = -.42;
    this.mat = litMat({ roughness: L.leather ? .45 : .75 }); this.u = this.mat.userData.u; const g = this.g = new THREE.Group(); g.add(b.root); this.mesh = new THREE.SkinnedMesh(charGeo(id), this.mat); this.mesh.frustumCulled = false; g.add(this.mesh); this.mesh.bind(new THREE.Skeleton(list, list.map(() => new THREE.Matrix4())), new THREE.Matrix4()); if (L.big) g.scale.setScalar(L.big);
    if (L.gun) this.gi = gunParts(L.gun);
    this.gait = new Gait(); this.ph = 0; this.aim = 0; this.cr = 0; this.dead = 0; this.vx = 0; this.vz = 0; this.pitch = 0; this.fl = 0; this.rec = 0; this.t = Math.random() * 9; this.sit = 0; this.fy = 1; this.w = 0; this.pose(0)
  }
  // vx,vz: yerel hız (z ileri)
  pose(dt, wantAim = 0, wantCr = 0) {
    const b = this.b, sp = Math.hypot(this.vx, this.vz); this.t += dt; this.ph += dt * (2.2 + sp * 1.75) * (sp > .1 ? 1 : 0); this.aim += (wantAim - this.aim) * Math.min(1, dt * 7); this.cr += (wantCr - this.cr) * Math.min(1, dt * 6); this.w += ((sp > .1 ? 1 : 0) - this.w) * Math.min(1, dt * 8); this.rec *= Math.exp(-dt * 14); this.fl *= Math.exp(-dt * 7);
    const P = this.ph * Math.PI / 1.6, st = Math.min(.42, .16 + sp * .085) * this.w, br = Math.sin(this.t * 1.7) * .004, dx = sp > .1 ? this.vx / sp : 0, dz = sp > .1 ? this.vz / sp : 1, D = this.dead, e = D ? 1 - Math.pow(1 - Math.min(1, D), 2.4) : 0;
    let hy = HIP - .012 - this.cr * .38 + br; if (this.sit) hy = .52; const run = Math.min(1, sp / 4.5), G = this.gait, gp = this.g.position, yw = this.g.rotation.y, sc = this.g.scale.x, cS = Math.sin(yw), cC = Math.cos(yw), foot = []; let hx = 0, roll = 0, tw = Math.sin(P) * .12 * this.w;
    if (!D && !this.sit) {
      G.up(dt, gp.x, gp.z, yw, this.vx * cC + this.vz * cS, -this.vx * cS + this.vz * cC, { wide: .098 + this.cr * .05, fz: this.cr * .16 + this.aim * .1 + .02, bz: -this.cr * .2 - this.aim * .13 - .02 });
      for (const f of G.f) { const [ay, az] = ankle(f.pit), wx = f.x + Math.sin(f.yaw) * az * sc - gp.x, wz = f.z + Math.cos(f.yaw) * az * sc - gp.z; foot.push([(wx * cC - wz * cS) / sc, ay + f.lift, (wx * cS + wz * cC) / sc, f.yaw - yw, f.pit]) }
      const a = G.f[0].sw ? 0 : 1, c = G.f[1].sw ? 0 : 1, load = (c - a) || 0; this.ld = (this.ld || 0) + (load - (this.ld || 0)) * Math.min(1, dt * 7); hx = this.ld * .032 * this.w; roll = -this.ld * .045 * this.w; tw = Math.max(-.22, Math.min(.22, (foot[0][2] - foot[1][2]) * .24 * this.w * Math.max(0, dz)));
      let top = hy; foot.forEach((q, i) => { const X0 = q[0] - (i ? .092 : -.092) - hx, h2 = X0 * X0 + q[2] * q[2]; const y = q[1] + .02 + Math.sqrt(Math.max(.04, .846 * .846 - h2)); if (!G.f[i].sw || h2 > .2) top = Math.min(top, y) }); if (G.hit) this.sink = (this.sink || 0) + G.hit * .55; this.sv = (this.sv || 0); this.sink = (this.sink || 0) * Math.exp(-dt * 13); this.hy = this.hy === undefined ? top : Math.min(top, this.hy + (top - this.hy) * Math.min(1, dt * 11)); this.hy = Math.max(this.hy, .42); hy = this.hy - Math.min(.022, this.sink * .03); this.lf = foot
    }
    b.hips.position.set(hx, hy, 0); b.hips.rotation.set(.05 * run, tw, roll); b.torso.rotation.set(.06 + run * .16 * this.w + this.cr * .3 - this.pitch * .6 * this.aim - this.fl * .4, -tw * 1.9 * (1 - this.aim * .7) + this.fl * .5 * this.fy, -roll * 1.3); b.head.rotation.set(-.04 - this.cr * .26 - this.pitch * .3 + (this.sit ? Math.sin(this.t * .6) * .03 : 0), this.look || 0, this.fl * .3);
    for (const [s, th, sh, ft, o] of [[1, b.thR, b.shR, b.ftR, 0], [-1, b.thL, b.shL, b.ftL, Math.PI]]) {
      const S = Math.sin(P + o), Cc = Math.cos(P + o); const q = this.sit ? [s * .13, .065, .44, 0, 0] : foot[s > 0 ? 1 : 0] || this.lf?.[s > 0 ? 1 : 0] || [s * .1, .065, 0, 0, 0]; _b.set(q[0], q[1] + .003, q[2]);
      if (D) { _b.x += s * .09 * e; _b.y += .03 * e; _b.z += s * .13 * e }
      ik(th, sh, _z.set(hx + s * .092 * Math.cos(tw), hy - .02 + s * .092 * roll, -s * .092 * Math.sin(tw)).clone(), _b, new THREE.Vector3(s * .1, .05, 1), .44, .42); ft.quaternion.copy(th.quaternion).multiply(sh.quaternion).invert(); if (!D && !this.sit) ft.quaternion.multiply(_q2.setFromEuler(new THREE.Euler(q[4], q[3], 0, 'YXZ')))
    }
    const sR = new THREE.Vector3(-.2, .425, 0), sL = new THREE.Vector3(.2, .425, 0), pR = new THREE.Vector3(-.55, -1, -.35), pL = new THREE.Vector3(.55, -1, -.2);
    if (this.gt && !D && !this.sit) {
      const g = G0[this.gt], a = this.aim * this.aim * (3 - 2 * this.aim), l = (p, q) => p + (q - p) * a; b.gun.position.set(-l(g.lo[0], g.up[0]), l(g.lo[1], g.up[1]), l(g.lo[2], g.up[2]) - this.rec * .06); const c = .06 + run * .16 * this.w + this.cr * .3; b.gun.rotation.set(l(g.loR[0], -c - this.pitch * .4 - this.rec * .16), l(-g.loR[1], 0), 0); b.gun.updateMatrix();
      const L = this.gi.left; const hr = new THREE.Vector3(0, -.03, -.03).applyMatrix4(b.gun.matrix), hl = new THREE.Vector3(...L).applyMatrix4(b.gun.matrix); const pull = (h, s) => { const v = h.clone().sub(s); return s.clone().add(v.setLength(Math.max(.05, v.length() - .06))) };
      ik(b.uaR, b.faR, sR, pull(hr, sR), pR, .29, .25); if (this.gt === 'tabanca' && a < .5) this.swing(b.uaL, b.faL, sL, pL, P, 1); else ik(b.uaL, b.faL, sL, pull(hl, sL), pL, .29, .25)
    } else if (D) { ik(b.uaR, b.faR, sR, new THREE.Vector3(-.2 - .32 * e, .3 + .12 * e, .1 * (1 - e) - .06), pR, .29, .25); ik(b.uaL, b.faL, sL, new THREE.Vector3(.22 + .1 * e, -.05 + .4 * e, .25 * (1 - e) + .02), pL, .29, .25); if (this.gt) { b.gun.position.set(-.62 * e - .1, .3 + .35 * e, .1 * (1 - e) - .1); b.gun.rotation.set(1.5, e * 2, 1.4 * e) } }
    else if (this.sit) { ik(b.uaR, b.faR, sR, _b.set(-.13, .17, .4).clone(), pR, .29, .25); ik(b.uaL, b.faL, sL, _b.set(.13, .17, .4).clone(), pL, .29, .25); b.gun.scale.setScalar(.0001) }
    else if (this.umb) { ik(b.uaR, b.faR, sR, new THREE.Vector3(-.15, .27, .27), pR, .29, .25); this.swing(b.uaL, b.faL, sL, pL, P, 1) } else if (this.cuff) { ik(b.uaR, b.faR, sR, new THREE.Vector3(-.04, .02, -.2), new THREE.Vector3(-1, 0, -1), .29, .25); ik(b.uaL, b.faL, sL, new THREE.Vector3(.04, .02, -.2), new THREE.Vector3(1, 0, -1), .29, .25) }
    else { this.swing(b.uaL, b.faL, sL, pL, P, 1); this.swing(b.uaR, b.faR, sR, pR, P + Math.PI, -1) }
    if (D) { const f = this.fall || 1; b.root.rotation.set(-f * e * Math.PI / 2, 0, 0); b.root.position.set(0, .13 * e, f * .1 * e) }
  }
  swing(u, f, s, p, P, k) { const S = Math.max(-1.2, Math.min(1.2, ((this.lf?.[0][2] || 0) - (this.lf?.[1][2] || 0)) * 1.7)) * k * this.w; ik(u, f, s, new THREE.Vector3(k * .25, -.09 + Math.abs(S) * .05, .06 + S * .22), p, .29, .25) }
  setLight(l, k) { const u = this.u; u.uAmb.value.lerp(l.amb, k); u.uCol.value.lerp(l.col, k); u.uDir.value.lerp(l.dir, k) }
}

/* ---------- birinci şahıs elleri ---------- */
export function viewGun(t) {
  const g = new THREE.Group(), info = gunParts(t), mats = { metal: litMat({ roughness: .42, metalness: .5, envMapIntensity: .7 }), wood: litMat({ roughness: .4 }), poly: litMat({ roughness: .7 }), skin: litMat({ roughness: .62 }), cloth: litMat({ roughness: .9 }) }; const by = {}; const add = (geo, c, k = 'metal', par = g) => { const q = by[k + par.id] || (by[k + par.id] = { G: new Geo(), par, k }); q.G.add(geo, c) };
  const B = GUNS[t], mag = new THREE.Group(), slide = new THREE.Group(); g.add(mag, slide); if (B) { const m = mats.gun = litMat({ vertexColors: false, map: B.m.map, roughnessMap: B.m.roughnessMap, metalnessMap: B.m.metalnessMap, roughness: 1, metalness: .85, envMapIntensity: 1.5 }); for (const [n, p] of [['body', g], ['mag', mag], ['slide', slide]]) if (B[n]) { const q = new THREE.Mesh(B[n], m); q.frustumCulled = false; p.add(q) } info.sight = { tabanca: .0585, kales: .101, pompali: .067 }[t] } else for (const [a, c, k] of info.P) add(a, c, k); if (info.mag && !B) add(info.mag[0], info.mag[1], info.mag[2], mag);
  const SK = 0xb8845f, SL = 0x1a1c22, hand = (par, left) => { // orijin: avuç
    const s = left ? -1 : 1, f = (x, y, z, rx, ry, rz, r, l) => { add(cap(r, l).applyMatrix4(M(x, y, z, rx, ry, rz)), SK, 'skin', par) };
    if (!left) { // kabzayı saran sağ el (bakışa göre sağ = -x)
      add(loft([[-.105, .022, .034], [-.06, .024, .04], [-.01, .02, .036], [.004, .012, .024]], 12).applyMatrix4(M(-.017, 0, -.052, .15, 0, 0)), SK, 'skin', par);
      for (let i = 0; i < 3; i++) { f(-.008, -.04 - i * .021, -.004 - i * .006, 0, 0, Math.PI / 2, .0098, .032); f(.019, -.04 - i * .021, -.018 - i * .006, Math.PI / 2, 0, -.2, .0092, .02) } f(-.022, -.018, .012, Math.PI / 2 - .1, 0, 0, .0092, .045); f(.017, -.008, -.03, Math.PI / 2 + .25, 0, .25, .0105, .036);
      const w = M(-.028, -.075, -.1, 1.02, .16, 0); add(loft([[0, .03, .034], [-.09, .031, .036]], 12).applyMatrix4(w), SK, 'skin', par); add(loft([[-.05, .037, .04], [-.066, .037, .04]], 14).applyMatrix4(w), 0xd9d5cb, 'cloth', par); add(loft([[-.062, .044, .047], [-.2, .055, .058], [-.45, .07, .074]], 16).applyMatrix4(w), SL, 'cloth', par)
    } else {
      add(loft([[-.045, .018, .03], [0, .022, .042], [.04, .016, .036]], 12).applyMatrix4(M(.012, -.036, 0, 0, 0, 1.1)), SK, 'skin', par); for (let i = 0; i < 4; i++) f(-.022, -.012, .03 - i * .02, 0, 0, .25, .0095, .032); f(.03, -.004, .012, 1, 0, -.15, .0105, .036);
      const w = M(.04, -.05, -.03, .95, -.5, .25); add(loft([[0, .028, .032], [-.08, .03, .035]], 12).applyMatrix4(w), SK, 'skin', par); add(loft([[-.045, .036, .039], [-.06, .036, .039]], 14).applyMatrix4(w), 0xd9d5cb, 'cloth', par); add(loft([[-.056, .043, .046], [-.2, .055, .058], [-.5, .072, .076]], 16).applyMatrix4(w), SL, 'cloth', par); add(new THREE.TorusGeometry(.0345, .006, 6, 18).applyMatrix4(w.clone().multiply(M(0, -.03, 0, Math.PI / 2))), 0xb9bcc2, 'metal', par); add(new THREE.CylinderGeometry(.015, .015, .008, 14).applyMatrix4(w.clone().multiply(M(.01, -.03, .036, Math.PI / 2))), 0x101418, 'metal', par)
    }
  };
  const lh = new THREE.Group(); hand(g, false); hand(lh, true); if (info.pump) { mag.add(lh) } else g.add(lh); lh.position.set(...info.left); if (t === 'tabanca') { lh.position.set(.012, -.028, -.004); lh.rotation.set(.15, .1, -.3) }
  for (const k in by) { const q = by[k]; const m = new THREE.Mesh(q.G.out(), mats[q.k]); m.frustumCulled = false; q.par.add(m) }
  const out = new THREE.Group(); g.rotation.y = Math.PI; out.add(g); return { g: out, mag, slide, lh, lh0: lh.position.clone(), info, mats: Object.values(mats), muz: new THREE.Vector3(-info.muz[0], info.muz[1], -info.muz[2]) };
}
