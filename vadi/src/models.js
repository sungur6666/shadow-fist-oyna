// Karakterler (tek çizim çağrılı iskeletli model) ve silahlar
import * as THREE from 'three'; import { levels } from './lod.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import e_araba from '../assets/araba.vlk'; import e_araba_isik from '../assets/araba_isik.vlk'; import e_masa from '../assets/masa.vlk'; import e_masa_ayak from '../assets/masa_ayak.vlk'; import e_sandalye from '../assets/sandalye.vlk'; import e_koltuk from '../assets/koltuk.vlk'; import e_cay from '../assets/cay.vlk'; import e_varil from '../assets/varil.vlk'; import e_sandik from '../assets/sandik.vlk'; import e_konteyner from '../assets/konteyner.vlk'; import e_selvi from '../assets/selvi.vlk'; import e_direk from '../assets/direk.vlk'; import e_direk_isik from '../assets/direk_isik.vlk'; import e_sarkit from '../assets/sarkit.vlk'; import e_ampul from '../assets/ampul.vlk'; import e_fener from '../assets/fener.vlk'; import e_sutun from '../assets/sutun.vlk'; import e_sutun_govde from '../assets/sutun_govde.vlk'; import e_sutun_baslik from '../assets/sutun_baslik.vlk'; import e_pencere from '../assets/pencere.vlk'; import e_kepenk from '../assets/kepenk.vlk'; import e_kapi from '../assets/kapi.vlk'; import e_baba from '../assets/baba.vlk'; import e_bank from '../assets/bank.vlk'; import e_avize from '../assets/avize.vlk'; import e_fiskiye from '../assets/fiskiye.vlk'; import e_tek_ayak from '../assets/tek_ayak.vlk'; import e_semaver from '../assets/semaver.vlk'; import e_bahce from '../assets/bahce.vlk'; import e_bahce_isik from '../assets/bahce_isik.vlk'; import e_korkuluk from '../assets/korkuluk.vlk'; import e_saat from '../assets/saat.vlk'; import e_sehpa from '../assets/sehpa.vlk'; import e_cephane from '../assets/cephane.vlk'; 
import vEller from '../assets/eller.vlk'; import vAdam from '../assets/adam.vlk'; import vAdam2 from '../assets/adam2.vlk'; import vTetikci from '../assets/tetikci.vlk'; import vTetikci2 from '../assets/tetikci2.vlk'; import vKoruma from '../assets/koruma.vlk'; import vRifat from '../assets/rifat.vlk'; import vSarraf from '../assets/sarraf.vlk'; import vDavut from '../assets/davut.vlk'; import vPoyraz from '../assets/poyraz.vlk'; import vYuru from '../assets/yuru.vlk'; import vNihat from '../assets/nihat.vlk';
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
/* Blender'da yontulmuş ağlar (blender/karakterler.py, eller.py, esyalar.py): nicelenmiş ikili biçim */
export function vlk(b) {
  const D = new DataView(b.buffer, b.byteOffset, b.byteLength), hl = D.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + hl))), buf = b.slice(8 + hl).buffer, out = {};
  for (const h of H) {
    const g = new THREE.BufferGeometry(), n = h.nv, P = new Uint16Array(buf, h.p, n * 4), N = new Int8Array(buf, h.n, n * 4), C = new Uint8Array(buf, h.c, n * 4), p = new Float32Array(n * 3), q = new Float32Array(n * 3), c = new Float32Array(n * 3), t = new Float32Array(n);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { p[i * 3 + k] = P[i * 4 + k] / 65535 * h.s + h.lo[k]; q[i * 3 + k] = N[i * 4 + k] / 127; c[i * 3 + k] = (C[i * 4 + k] / 255) ** 2 } t[i] = C[i * 4 + 3] / 255 }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.tint = t; g.mat = h.mat; if (h.u !== undefined) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, h.u, n * 2), 2));
    if (h.bi !== undefined) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, h.bi, n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, h.bw, n * 4), 4, true)) }
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, h.i, h.ni), 1)); out[h.name] = g
  } return out
}
export const PROPS = Object.fromEntries(Object.entries({ araba: e_araba, araba_isik: e_araba_isik, masa: e_masa, masa_ayak: e_masa_ayak, sandalye: e_sandalye, koltuk: e_koltuk, cay: e_cay, varil: e_varil, sandik: e_sandik, konteyner: e_konteyner, selvi: e_selvi, direk: e_direk, direk_isik: e_direk_isik, sarkit: e_sarkit, ampul: e_ampul, fener: e_fener, sutun: e_sutun, sutun_govde: e_sutun_govde, sutun_baslik: e_sutun_baslik, pencere: e_pencere, kepenk: e_kepenk, kapi: e_kapi, baba: e_baba, bank: e_bank, avize: e_avize, fiskiye: e_fiskiye, tek_ayak: e_tek_ayak, semaver: e_semaver, bahce: e_bahce, bahce_isik: e_bahce_isik, korkuluk: e_korkuluk, saat: e_saat, sehpa: e_sehpa, cephane: e_cephane }).map(([k, b]) => [k, vlk(b)]));
// tek başına duran (kırılan, açılan) eşya: rengi köşelere işler
export function propMesh(name, col, maps = {}) { const g = new THREE.Group(), k = new THREE.Color(col), mats = []; for (const [m, q] of Object.entries(PROPS[name])) { const G = q.clone(), c = Float32Array.from(q.attributes.color.array); for (let i = 0; i < q.tint.length; i++) { const t = q.tint[i]; c[i * 3] *= 1 + (k.r - 1) * t; c[i * 3 + 1] *= 1 + (k.g - 1) * t; c[i * 3 + 2] *= 1 + (k.b - 1) * t } G.setAttribute('color', new THREE.BufferAttribute(c, 3)); const M = litMat({ roughness: m === 'metal' ? .4 : .6, metalness: m === 'metal' ? .35 : 0, map: maps[m] || null }); mats.push(M); g.add(new THREE.Mesh(G, M)) } return { g, mats } }
const cache = {}, HANDS = vlk(vEller), VC = { adam: vAdam, adam2: vAdam2, tetikci: vTetikci, tetikci2: vTetikci2, koruma: vKoruma, rifat: vRifat, sarraf: vSarraf, davut: vDavut, poyraz: vPoyraz, yuru: vYuru, nihat: vNihat };
// yontulduğu dinlenme duruşu: iskeletin ters bağlama matrisleri
const REST = (() => { const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), R = []; R[0] = T(0, 0, 0); R[1] = T(0, .94, 0); R[2] = T(0, 1, 0); R[3] = T(0, 1.535, 0); const a = .42;
  for (const [s, u] of [[-1, 4], [1, 6]]) { const d = new THREE.Vector3(s * Math.sin(a), -Math.cos(a), 0), y = d.clone().negate(), z = new THREE.Vector3(s * .55, -1, -.28); z.addScaledVector(y, -z.dot(y)).normalize(); const m = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z); R[u] = m.clone().setPosition(s * .2, 1.425, 0); R[u + 1] = m.clone().setPosition(s * .2 + d.x * .29, 1.425 + d.y * .29, 0) }
  for (const [s, u] of [[1, 8], [-1, 11]]) { R[u] = T(s * .092, .92, 0); R[u + 1] = T(s * .092, .48, 0); R[u + 2] = T(s * .092, .06, 0) } R[14] = T(0, 0, 0); return R.map(m => m.invert()) })();
function charGeo(id) {
  if (cache[id]) return cache[id]; const g = vlk(VC[id])[id], L = LOOKS[id]; if (!L.gun) return cache[id] = g;
  const q = GUNS[L.gun].lod, n = g.attributes.position.count, m = q.attributes.position.count, out = new THREE.BufferGeometry(), J = (A, B, k) => { const r = new A.constructor(n * k + m * k); r.set(A); r.set(B, n * k); return r }; for (const k of ['position', 'normal']) out.setAttribute(k, new THREE.BufferAttribute(J(g.attributes[k].array, q.attributes[k].array, 3), 3));
  const c = new Float32Array(m * 3), I = new Uint8Array(m * 4).fill(0), w = new Uint8Array(m * 4), K = q.attributes.color; for (let i = 0; i < m; i++) { c[i * 3] = K.getX(i); c[i * 3 + 1] = K.getY(i); c[i * 3 + 2] = K.getZ(i); I[i * 4] = BN.gun; w[i * 4] = 255 } out.setAttribute('color', new THREE.BufferAttribute(J(g.attributes.color.array, c, 3), 3)); out.setAttribute('skinIndex', new THREE.BufferAttribute(J(g.attributes.skinIndex.array, I, 4), 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(J(g.attributes.skinWeight.array, w, 4), 4, true));
  const ix = [...g.index.array]; for (let i = 0; i < q.index.count; i++) ix.push(n + q.index.getX(i)); out.setIndex(ix); return cache[id] = out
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
    this.mat = litMat({ roughness: L.leather ? .45 : .75 }); this.u = this.mat.userData.u; const g = this.g = new THREE.Group(); g.add(b.root); const G = charGeo(id); this.mesh = new THREE.SkinnedMesh(G, this.mat); this.mesh.userData.lod = G.lod ||= levels(G); this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 2); g.add(this.mesh); this.mesh.bind(new THREE.Skeleton(list, REST), new THREE.Matrix4()); if (L.big) g.scale.setScalar(L.big);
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
  const g = new THREE.Group(), info = gunParts(t), B = GUNS[t], mag = new THREE.Group(), slide = new THREE.Group(), lh = new THREE.Group(), gun = litMat({ vertexColors: false, map: B.m.map, roughnessMap: B.m.roughnessMap, metalnessMap: B.m.metalnessMap, roughness: 1, metalness: .85, envMapIntensity: 1.5 }), skin = litMat({ roughness: .62 }), add = (G, m, p) => { const q = new THREE.Mesh(G, m); q.frustumCulled = false; p.add(q) };
  g.add(mag, slide); for (const [n, p] of [['body', g], ['mag', mag], ['slide', slide]]) if (B[n]) add(B[n], gun, p); info.sight = { tabanca: .0585, kales: .101, pompali: .067 }[t];
  add(HANDS['sag_' + t], skin, g); add(HANDS[t === 'tabanca' ? 'sol_tabanca' : 'sol_uzun'], skin, lh); (info.pump ? mag : g).add(lh); lh.position.set(...{ tabanca: [0, -.058, -.036], kales: [0, .0155, .3], pompali: [0, .0085, .335] }[t]);
  const out = new THREE.Group(); g.rotation.y = Math.PI; out.add(g); return { g: out, mag, slide, lh, lh0: lh.position.clone(), info, mats: [gun, skin], muz: new THREE.Vector3(-info.muz[0], info.muz[1], -info.muz[2]) };
}
