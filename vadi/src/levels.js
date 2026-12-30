// Bölümler: yerleşim, düşmanlar, görev adımları, diyaloglar
import * as THREE from 'three';
import { World, MATS, rnd, rr, setSeed, skyDome } from './world.js';
import { loft, propMesh } from './models.js';
const WARM = 0xffb066, COLD = 0x9fc0ff, AMB = 0xff9a4a, PI = Math.PI;

function wall(W, mat, ax, at, a, b, h, th, ops = [], o = {}) {
  const y = o.y || 0, seg = (p, q, y0, hh) => { if (q - p < .01 || hh < .01) return; ax === 'x' ? W.box(mat, (p + q) / 2, y0, at, q - p, hh, th, o) : W.box(mat, at, y0, (p + q) / 2, th, hh, q - p, o) };
  let c = a; for (const [p, q, oh, sill] of [...ops].sort((m, n) => m[0] - n[0])) { seg(c, p, y, h); seg(p, q, y + oh, h - oh); if (sill) seg(p, q, y, sill); c = q } seg(c, b, y, h);
}
function container(W, x, z, v, c, lv = 1) { for (let i = 0; i < lv; i++) { const w = v ? 2.5 : 7.4, d = v ? 7.4 : 2.5, y = i * 2.65; W.prop('konteyner', x, y, z, (v ? PI / 2 : 0) + (Math.abs(x * 7 + z * 3 + i) % 2 < 1 ? PI : 0), i ? [0x2f5b7c, 0x9a8f7c, 0x7a2b24][(x + z & 3) % 3] : c); W.solid(x, y, z, w, 2.6, d) } }
function crate(W, x, z, s = 1.1, y = 0, c = 0xffffff) { W.prop('sandik', x, y, z, (Math.round(x * 3 + z) & 3) * PI / 2, c, s); W.solid(x, y, z, s, s, s) }
function pole(W, x, z, col = WARM, i = 1.5, dx = 0, dz = 0, r = 15) { const a = Math.atan2(-dz, dx); W.prop('direk', x, 0, z, a, 0x3b3e42); W.prop('direk_isik', x, 0, z, a, col); W.solid(x, 0, z, .24, 5, .24); W.lamp(x + dx * 1.1, 4.7, z + dz * 1.1, col, i, r, .9) }
function hang(W, x, y, z, col = WARM, i = 1.2, r = 11, cord = 1) { W.box('metal', x, y + .24, z, .015, cord, .015, { c: 0x111111, solid: false }); W.prop('sarkit', x, y + .03, z, 0, 0x2c4a40); W.prop('ampul', x, y + .03, z, 0, col); W.lamp(x, y - .05, z, col, i, r, .55) }
function car(W, x, z, ry, c = 0x0c0d10, lights) {
  W.prop('araba', x, 0, z, ry, new THREE.Color(c).addScalar(.012)); if (lights) W.prop('araba_isik', x, 0, z, ry);
  const sw = Math.abs(Math.sin(ry)) > .7; W.solid(x, 0, z, sw ? 4.7 : 1.85, 1.0, sw ? 1.85 : 4.7); W.solid(x, 1, z, sw ? 2 : 1.6, .45, sw ? 1.6 : 2); if (lights) { const f = [Math.sin(ry), Math.cos(ry)]; W.lamp(x + f[0] * 3, .8, z + f[1] * 3, 0xfff0cc, 1.1, 11, .8) }
}
function table(W, x, z, w = .8, d = .8, h = .74, c = 0x9a6a44, m = 'lacquer') { W.prop('masa', x, h - 1, z, 0, c, [w, 1, d], m); W.solid(x, 0, z, w - .1, h, d - .1); for (const a of [-1, 1]) { for (const b of [-1, 1]) W.prop('masa_ayak', x + a * (w / 2 - .07), 0, z + b * (d / 2 - .07), 0, c, [1, h - .03, 1]); W.box('lacquer', x, h - .11, z + a * (d / 2 - .07), w - .2, .08, .025, { c, solid: false }); W.box('lacquer', x + a * (w / 2 - .07), h - .11, z, .025, .08, d - .2, { c, solid: false }) } }
function chair(W, x, z, ry, c = 0x7a4c2c) { W.prop('sandalye', x, 0, z, ry, c); W.solid(x, 0, z, .4, .5, .4, { soft: 1 }) }
function armchair(W, x, z, ry, c = 0x5a1218) { W.prop('koltuk', x, 0, z, ry, c); W.solid(x, 0, z, .8, .8, .75) }
function teaT(W, x, y, z) { W.prop('cay', x, y, z, x * 5) }
function cypress(W, x, z, h = 6) { W.prop('selvi', x, 0, z, x + z, 0x5d7d50, h); W.solid(x, 0, z, .25, .6, .25) }
function column(W, x, z, h, r = .3, c = 0xded6c6) { const k = r / .3; W.prop('sutun', x, 0, z, 0, c, k); W.prop('sutun_govde', x, .35 * k, z, 0, c, [k, h - .75 * k, k]); W.prop('sutun_baslik', x, h, z, 0, c, k); W.solid(x, 0, z, r * 2.7, .25, r * 2.7); W.solid(x, .25, z, r * 1.8, h - .3, r * 1.8) }
function water(W, x, z, w, d, y) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: 0x0b1a26, roughness: .16, metalness: .5, envMapIntensity: 1.1 })); m.rotation.x = -PI / 2; m.position.set(x, y, z); W.group.add(m); W.water = m }
function sign(W, txt, x, y, z, ry, w, h, bg, fg, lit) { const c = document.createElement('canvas'); c.width = 512; c.height = 512 * h / w | 0; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, c.height); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(10, 10, 492, c.height - 20); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const ls = txt.split('\n'); const fs = Math.min(c.height * .7 / ls.length, 900 / Math.max(...ls.map(l => l.length))); g.font = `900 ${fs}px "Sofia Sans Extra Condensed",Impact,sans-serif`; ls.forEach((l, i) => g.fillText(l, 256, c.height / 2 + (i - (ls.length - 1) / 2) * fs * 1.05)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: lit ? 0xffffff : 0x666666 })); m.position.set(x, y, z); m.rotation.y = ry; W.group.add(m) }
// Açılabilir kapı: ayrı mesh
function gate(W, x, z, w, h, th, ax, c = 0x5a3a22) { const g = new THREE.Group(), s = W.solid(x, 0, z, ax === 'x' ? w : th, h, ax === 'x' ? th : w, { gate: 1 }), lv = []; for (const k of [-1, 1]) { const p = new THREE.Group(), { g: m, mats } = propMesh('kapi', new THREE.Color(c).multiplyScalar(1.9), { wood: MATS.wood.map }); m.scale.set(w / 2 - .01, h, th / .12); m.position.set(-k * w / 4, -h / 2, 0); p.add(m); relight(W, mats, x, 1.6, z, 1.2); p.position.set(k * w / 2, h / 2, 0); g.add(p); lv.push([p, k]) } g.position.set(x, 0, z); if (ax === 'z') g.rotation.y = PI / 2; W.group.add(g); const G = { s, t: 0, open: false, up(dt) { if (this.open && this.t < 1) { this.t = Math.min(1, this.t + dt * .8); const e = this.t * this.t * (3 - 2 * this.t); for (const [p, k] of lv) p.rotation.y = -k * e * 1.75 } }, do() { this.open = true; s.off = true; W.navRe() } }; W.dyn.push(G); return G }
function barrel(W, x, z) { const { g, mats } = propMesh('varil', [0x9c2018, 0x1f4f7a, 0x9c2018, 0x3c5a34][Math.abs(Math.round(x + z)) % 4]); g.position.set(x, 0, z); g.rotation.y = x * 3 + z; W.group.add(g); relight(W, mats, x, 1, z, .6); W.solid(x, 0, z, .54, .9, .54, { barrel: { x, z, g, hp: 40 }, noShade: 1 }) }
// serbest duran eşyanın ışığı: sahne ışığı hazır olunca en aydınlık yönden alınır
function relight(W, mats, x, y, z, o) { (W.late ||= []).push(() => { let best = null; for (const [a, b] of [[o, 0], [-o, 0], [0, o], [0, -o]]) { const l = W.light(x + a, y, z + b, { amb: new THREE.Color(), col: new THREE.Color(), dir: new THREE.Vector3() }), s = l.col.r + l.col.g + l.col.b; if (!best || s > best.s) best = { ...l, s } } for (const m of mats) { const u = m.userData.u; u.uAmb.value.copy(best.amb); u.uCol.value.copy(best.col); u.uDir.value.copy(best.dir) } }) }
const E = (id, x, z, g = 0, o = {}) => ({ id, x, z, g, ...o });

export const LEVELS = [];
/* ================= 1: LİMAN ================= */
LEVELS.push({
  name: 'Haydar’ın Limanı', place: 'Haliç Tersanesi, 02.40', rain: 1, fog: [0x0f1521, .017], music: 'liman',
  build() {
    setSeed(11); const W = new World(); W.bounds = [-30, 27, -46, 46]; W.amb = [.062, .076, .11]; W.sky = [.06, .085, .14]; W.group.add(skyDome());
    W.floor('asphalt', -2, 0, 56, 92, 0, { seg: 1.15 }); W.box('concrete', 26.4, 0, 0, .8, .35, 92, { c: 0xb0a890 }); W.solid(27, 0, 0, 1, 6, 92, { clip: 1 }); water(W, 110, 0, 170, 260, -1.3);
    for (let z = -40; z < 44; z += 8) { W.prop('baba', 26.4, .35, z, 0, 0x34363a) }
    wall(W, 'concrete', 'z', -30, -46, 46, 4.2, .4, [], { c: 0x9a968c }); wall(W, 'concrete', 'x', -46, -30, 26, 4.2, .4, [], { c: 0x9a968c }); wall(W, 'concrete', 'x', 46, -30, 26, 4.2, .4, [[-3, 3, 4.2]], { c: 0x9a968c }); W.box('corr', 0, 0, 46, 6, 3.8, .2, { c: 0x4a5a5e });
    const R = 0x7e2d22, B = 0x2c5674, G = 0x3e6a50, Y = 0xa67a2a, S = 0x8b8a82;
    for (const [x, z, v, c, l] of [[-24, 32, 1, B, 2], [-15, 35, 0, R], [-8, 31, 1, G, 2], [4, 34, 0, Y], [12, 32, 1, R, 2], [20, 35, 1, S], [-20, 22, 0, S, 2], [-8.5, 20.5, 0, R], [2, 22, 1, B, 2], [10, 21, 0, G], [20, 21, 1, R, 2], [-25, 11, 1, G], [-14, 12, 0, Y, 2], [-2.5, 11, 1, S], [7, 11, 0, B, 2], [19, 10, 1, G]]) container(W, x, z, v, c, l);
    for (const [x, z, c, i, dx, dz] of [[-3, 40, WARM, 1.6, 1, 0], [-20, 27, COLD, 1.2, 1, 0], [15.5, 27, WARM, 1.6, -1, 0], [-7, 15.5, WARM, 1.5, 0, 1], [13.5, 15.5, COLD, 1.3, 0, 1], [23.5, 2, WARM, 1.5, -1, 0], [15, -12, COLD, 1.3, 1, 0], [24, -26, WARM, 1.5, -1, 0], [14, -41, WARM, 1.6, 1, 0], [-10, -41, COLD, 1.2, 0, 1], [-27, 3.5, WARM, 1.3, 1, 0]]) pole(W, x, z, c, i, dx, dz);
    for (const [x, z, s] of [[-12, 27, 1.2], [-11.2, 28.6, .9], [7, 28, 1.2], [8.4, 27.6, .9], [16, 24, 1.1], [-3.6, 27, 1.1], [12.4, 4.6, 1.2], [14, 5, 1], [16, -4, 1.3], [17.5, -5, 1], [22, -14, 1.2], [16, -24, 1.2], [21, -33, 1.2], [15.4, -34, 1], [-16, 5, 1.2], [-23, 5.5, 1]]) crate(W, x, z, s, 0, rnd() < .5 ? 0xffffff : 0xcbb89a);
    for (const [x, z] of [[-4.8, 29.6], [9.5, 25], [15, 8], [-19, 8], [19, -7], [17, -28], [-10.6, -8], [4, -24], [-1, -11]]) barrel(W, x, z);
    // depo
    const bw = { c: 0xd2c6ba }; wall(W, 'brick', 'x', 2, -24, 12, 6.5, .4, [[-9, -3, 4.2], [3, 7, 4.4, 1.2]], bw); wall(W, 'brick', 'x', -34, -24, 12, 6.5, .4, [[4, 7, 3]], bw); wall(W, 'brick', 'z', -24, -34, 2, 6.5, .4, [], bw); wall(W, 'brick', 'z', 12, -34, 2, 6.5, .4, [[-20, -15, 4.2]], bw);
    W.box('corr', -6, 6.5, -16, 36.6, .25, 36.6, { c: 0x5b5f63, rot: 1 }); W.floor('concrete', -6, -16, 35.6, 35.6, .012, { seg: 1, c: 0xb5afa4 });
    for (let z = -28; z < 2; z += 8) { W.box('metal', -6, 6, z, 36, .3, .2, { c: 0x4c443c, solid: false }); for (const x of [-15, 3]) W.box('metal', x, 0, z, .32, 6.2, .32, { c: 0x5b4a38 }) }
    for (const [x, z, c, i] of [[-15, -6, WARM, 1.3], [-2, -6, WARM, 1.3], [7, -10, WARM, 1.1], [-8, -18, WARM, 1.3], [5, -24, WARM, 1.2], [-8, -29, COLD, 1]]) hang(W, x, 4.3, z, c, i, 12, 2);
    for (const [x, z] of [[-20, -4], [-20, -9], [-20, -14]]) { for (const y of [.1, 1.3, 2.5]) W.box('metal', x, y, z, 4.4, .08, 1.2, { c: 0x6b3a22 }); for (const a of [-2.15, 2.15]) for (const b of [-.55, .55]) W.box('metal', x + a, 0, z + b, .08, 3.4, .08, { c: 0x6b3a22, solid: false }); for (const y of [.18, 1.38, 2.58]) for (const a of [-1.4, -.2, 1]) { if (rnd() < .85) W.box('wood', x + a, y, z, .8, rr(.45, .85), .8, { c: rnd() < .5 ? 0xd8c4a4 : 0x9d8f7a }) } }
    for (const [x, z, s, y] of [[-12, -3, 1.2], [-11, -4.2, 1], [-1, -4, 1.3], [.3, -3.8, 1], [-.9, -4, .9, 1.3], [7, -5, 1.2], [8.2, -5.4, 1], [-12, -13, 1.3], [-10.7, -13.2, 1.1], [-4, -13, 1.2], [2, -15, 1.3], [3.3, -15.2, 1], [2.2, -15, .8, 1.3], [8, -21, 1.2], [-4, -22, 1.3], [-5.3, -21.6, 1], [-11, -23, 1.2], [1, -29, 1.2], [9.5, -30, 1.2]]) crate(W, x, z, s, y || 0, rnd() < .5 ? 0xffffff : 0xcbb89a);
    wall(W, 'plaster', 'x', -25.5, -24, -14, 3, .2, [[-17.5, -15.8, 2.2], [-22.5, -19, 2.2, 1]], { c: 0x7f9488 }); wall(W, 'plaster', 'z', -14, -34, -25.5, 3, .2, [], { c: 0x7f9488 }); W.box('plaster', -19, 3, -29.7, 10.2, .15, 8.6, { c: 0x9aa79c }); hang(W, -19.5, 2.2, -30, 0xffc98a, 1.1, 8, .6);
    table(W, -20.5, -31, 1.9, .95, .78, 0x7a4a2a); W.box('paint', -20.6, .78, -31, .34, .05, .46, { c: 0x5a1016, solid: false }); teaT(W, -19.9, .78, -30.8); armchair(W, -20.5, -32.3, 0, 0x2b1a12); W.box('metal', -23.2, 0, -28, .7, 1.6, 1, { c: 0x46524e }); W.box('metal', -15, 0, -33, 1, 1.9, .6, { c: 0x46524e });
    // vinç + gemi
    for (const a of [20.5, 25]) for (const b of [-22, -17]) W.box('metal', a, 0, b, .4, 12, .4, { c: 0xa8761c }); W.box('metal', 22.7, 12, -19.5, 5, .5, 5.6, { c: 0xa8761c }); W.box('metal', 34, 12.5, -19.5, 34, .6, .8, { c: 0xa8761c, solid: false }); W.box('metal', 30, 5, -19.5, .06, 7.5, .06, { c: 0x111111, solid: false }); W.box('corr', 30, 3, -19.5, 2.4, 2.4, 6, { c: R, solid: false }); W.lamp(23, 11.5, -19.5, 0xff4030, .5, 9, .7);
    W.box('metal', 40, -2, 16, 13, 7.5, 60, { c: 0x25211f, solid: false, seg: 3 }); W.box('paint', 40, -2, 16, 13.2, 2.6, 60.2, { c: 0x6a1b16, solid: false, seg: 3 }); W.box('paint', 41, 5.5, 34, 9, 7, 9, { c: 0xb8b4a8, solid: false }); for (let i = 0; i < 6; i++) W.box('glow', 36.45, 9, 31 + i * 1.2, .05, .5, .6, { c: 0xffc878, solid: false }); W.lamp(33, 7, 24, WARM, 1.2, 15, .9); W.lamp(33, 7, 2, WARM, 1, 15, .9);
    car(W, 20.5, -40, -PI / 2, 0x0b0c0f, 1); car(W, 8, 41.5, .3, 0x35383c);
    sign(W, 'HAYDAR DENİZCİLİK', -6, 5.3, 2.23, 0, 7, 1.1, '#5a1016', '#efe6d2', 1); W.lamp(-6, 5.6, 4.6, WARM, 1, 9, 0);
    W.build(); return W;
  },
  tea: [[-19.6, -29.2], [13.8, 3.2], [9.2, -12]], ammo: [[-13, 24.5], [15.5, -10], [-7, -31]],
  start: [1, 42.5, 0],
  cine: [
    { p: [30, 9, 38], q: [24, 7, 24], l: [0, 1, 8], who: 'Nihat Amir', t: 'Haydar bu gece mal indiriyor. Ama bizim derdimiz mal değil, Poyraz. Defter.' },
    { p: [-26, 7, 28], q: [-18, 6, 24], l: [-6, 2, 0], who: 'Nihat Amir', t: 'Kimin kime ne borcu varsa orada yazıyor. O defter açılırsa Masa dağılır.' },
    { p: [2, 1.7, 45], q: [1, 1.7, 42.5], l: [0, 1.8, 30], who: 'Poyraz', t: 'Masa dağılmaz amirim. Biri devirmedikçe.' }],
  enemies: [
    E('adam', -5.5, 25.8, 0, { pat: [[-4, 25], [-12, 25.5]] }), E('adam2', 15, 29, 0, { pat: [[16, 30], [16, 18]] }), E('adam', 5.5, 16.5, 0, { pat: [[-4, 16.5], [14, 16.5]] }), E('tetikci', -9.5, 8.5, 0, { yaw: 0 }), E('adam', -19, 16.5, 0, { pat: [[-24, 16.5], [-12, 16.5]] }), E('tetikci2', 2, 5.5, 0, { yaw: 0 }),
    E('adam', -6, -7, 1, { yaw: .4 }), E('tetikci', 5, -8, 1, { yaw: -.6 }), E('adam2', -16, -11, 1, { pat: [[-16, -11], [-16, -2]] }), E('koruma', -8, -20, 1, { yaw: 0 }), E('tetikci2', 6, -27, 1, { pat: [[7, -27], [-2, -26]] }), E('adam', -16.5, -22, 1, { yaw: .5 })],
  stages: [
    { t: 'Depoya gir', type: 'reach', at: [-6, -.5], r: 3.4, cp: [1, 42.5, 0] },
    { t: 'Ofisteki defteri al', type: 'use', at: [-20.5, -30.2], r: 2, label: 'Defteri al', cp: [-6, 4.5, 0], say: [['Poyraz', 'Defter bende.'], ['Haydar’ın adamı', 'Depoda biri var! Kapıları tutun!']] },
    { t: 'Baskını püskürt', type: 'wave', cp: [-19, -29, PI], spawn: [E('tetikci', -6, 5), E('adam', -4, 6), E('tetikci2', 14, -17), E('koruma', 15, -18), E('adam2', 14.5, -15.5), E('adam', 5.5, -36)] },
    { t: 'Rıhtımdaki arabaya ulaş', type: 'use', at: [20.5, -38.4], r: 2.6, label: 'Arabaya bin', cp: [9, -17.5, -PI / 2], spawn: [E('tetikci', 19, -29), E('tetikci2', 23, -36), E('adam', 14.5, -38)] }],
  out: [['Nihat Amir', 'Defterde bir isim var: Saatçi Davut. Masanın hesabını tutan adam. Üç gündür ortada yok.'], ['Poyraz', 'Ortada değilse, birinin bodrumundadır.']]
});
/* ================= 2: HAN ================= */
LEVELS.push({
  name: 'Saatçinin Hanı', place: 'Balat, 23.15', fog: [0x1a1a22, .02], music: 'han',
  build() {
    setSeed(23); const W = new World(); W.bounds = [-18, 20, -60, 46]; W.amb = [.055, .055, .072]; W.sky = [.045, .06, .095]; W.group.add(skyDome());
    W.floor('cobble', 0, 11, 40, 72, 0, { seg: 1.1 }); W.floor('cobble', 0, -42, 36, 36, 0, { seg: 1.1, c: 0xd8ccb8 });
    const bld = (m, x0, x1, z0, z1, h, c, y = 0) => { W.box(m, (x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, h, z1 - z0, { c, seg: 1.5 }); W.box('concrete', (x0 + x1) / 2, y + h, (z0 + z1) / 2, x1 - x0 + .5, .3, z1 - z0 + .5, { c: 0x8a7b6a, solid: false, seg: 3 }) };
    bld('facB', -18, -6, 34, 46, 12, 0xd9b08a); bld('facA', -18, -6, 22, 34, 14, 0x9fb2b0); bld('facA', -11, -6, -2, 18, 11, 0xc98f7a); bld('facB', -18, -6, -24, -6, 13, 0xb9b08a); bld('facA', -18, -14, -6, 22, 12, 0xb0a090);
    bld('facA', 6, 18, 30, 46, 13, 0xc4a86a); bld('facB', 6, 18, 18, 30, 11, 0x8f9fb8); bld('facB', 6, 20, 4, 18, 9, 0xb8746a, 3.6); bld('facA', 6, 18, -12, 4, 14, 0xa9b89a); bld('facB', 6, 18, -24, -12, 11, 0xd0b8a0); bld('facB', -6, 6, 46, 48, 10, 0xaaaaaa);
    for (const s of [-1, 1]) for (const [a, b] of s < 0 ? [[22, 46], [-2, 18], [-24, -6]] : [[-24, 46]]) W.box('concrete', s * 5.2, 0, (a + b) / 2, 1.7, .16, b - a, { c: 0xa09888 });
    for (const [z, s] of [[40, -1], [28, 1], [16, -1], [1, 1], [-10, -1], [-20, 1]]) { W.box('metal', s * 5.6, 4.3, z, .9, .07, .07, { c: 0x222222, solid: false }); W.prop('fener', s * 5, 4.03, z, 0, 0xffb868); W.lamp(s * 4.9, 3.95, z, 0xffa552, 1.5, 13, .9) }
    W.lamp(-12.5, 3.4, 8, COLD, 1, 11, .6); W.lamp(-10, 3.4, 20, 0xff6a50, .9, 9, .6);
    for (let i = 0; i < 7; i++) { const z = 38 - i * 8.6; W.box('paint', 0, 6.6 + (i % 2) * .5, z, 12, .015, .015, { c: 0x111111, solid: false }); for (let k = -4; k < 5; k++) if (rnd() < .6) W.box('paint', k * 1.1, 5.9 + (i % 2) * .5, z, .7, .7, .02, { c: [0xb84a3a, 0xd9d2c0, 0x3b5a78, 0xc9a040][rnd() * 4 | 0], solid: false }) }
    car(W, -3.2, 33, 0, 0x5a1a1a); car(W, 3.2, 21.5, PI, 0xc9c4b4); car(W, -3.2, 9.5, 0, 0x26364a); car(W, 3.1, -7.5, 0, 0x111316); car(W, -3.2, -16, PI, 0x56605a);
    for (const [x, z, s] of [[4.4, 32, .8], [4.3, 33, .7], [-4.6, 25, .9], [-13.5, 14, 1], [-13.5, 3, .9], [4.6, -15.5, .9], [-8.5, -4.6, .9], [-4.5, 3, .9]]) crate(W, x, z, s); for (const [x, z] of [[4.9, 13.2], [-4.9, -4.2], [-13.6, 9.5]]) barrel(W, x, z);
    for (let i = 0; i < 7; i++) { const z = 41 - i * 9.4; bulbs(W, new THREE.Vector3(-6, 5, z - .8), new THREE.Vector3(6, 5.2, z + .8), 1.1, 24, .42) }
    // kahvehane
    W.floor('wood', 13, 11, 14, 14, .165, { c: 0xb8a08a }); W.solid(13, 0, 11, 14, .16, 14); W.ceil('paint', 13, 11, 14, 14, 3.59, { c: 0xc2b598 });
    wall(W, 'plaster', 'z', 6.1, 4, 18, 3.6, .2, [[5.2, 8.2, 2.7, 1], [10, 12, 2.6], [13.8, 16.8, 2.7, 1]], { c: 0x4f8074 }); wall(W, 'plaster', 'z', 19.9, 4, 18, 3.6, .2, [], { c: 0x6f9a8c }); wall(W, 'plaster', 'x', 4.1, 6, 20, 3.6, .2, [], { c: 0x6f9a8c }); wall(W, 'plaster', 'x', 17.9, 6, 20, 3.6, .2, [], { c: 0x6f9a8c });
    for (const [a, z, w] of [['x', 4.24, 14], ['x', 17.76, 14]]) W.box('lacquer', 13, .16, z, w, 1.1, .08, { c: 0x8a5a38, solid: false }); W.box('lacquer', 19.76, .16, 11, .08, 1.1, 14, { c: 0x8a5a38, solid: false });
    for (const [x, z] of [[9, 7], [9, 15], [12.5, 7.4], [12.5, 14.6], [12.2, 11]]) { const y = .16; W.box('lacquer', x, y + .7, z, .95, .05, .95, { c: 0x7c4c2c }); W.solid(x, y, z, .8, .7, .8); W.box('kilim', x, y + .752, z, .97, .006, .97, { c: 0x6aa070, solid: false }); W.prop('tek_ayak', x, y, z, 0, 0x8a5a38); teaT(W, x - .25, y + .76, z + .2); teaT(W, x + .25, y + .76, z - .1); for (const [a, b, r] of [[0, .85, PI], [0, -.85, 0], [.85, 0, -PI / 2]]) if (rnd() < .85) { W.solids.length; chair(W, x + a, z + b, r) } }
    W.box('lacquer', 17, .16, 11, .7, 1.05, 6, { c: 0x6a3f22 }); W.prop('semaver', 17, 1.21, 9, 0, 0xd0a860); W.box('wood', 19.6, 1.4, 11, .3, .06, 5, { c: 0x8a5a38, solid: false }); for (let i = 0; i < 14; i++) W.box('metal', 19.6, 1.46, 8.8 + i * .34, .12, .2, .12, { c: [0xb8342c, 0xd0a860, 0xe0dccf][i % 3], solid: false });
    hang(W, 9.6, 2.65, 8.4, 0xffc27a, 1.05, 9, .8); hang(W, 9.6, 2.65, 14, 0xffc27a, 1.05, 9, .8); hang(W, 15, 2.65, 11, 0xffc27a, 1.15, 10, .8); sign(W, 'RIFAT’IN KAHVESİ', 5.94, 3.15, 11, -PI / 2, 4.4, .75, '#123b33', '#efe0b8', 1); W.lamp(4.6, 3.4, 11, 0x9fe0c0, .6, 6, 0);
    // han kapısı
    wall(W, 'brick', 'x', -24.5, -16, 16, 8, 1, [[-1.8, 1.8, 3.4]], { c: 0xcbb8a0 }); for (const s of [-1, 1]) W.box('concrete', s * 2, 0, -23.8, .45, 3.7, .5, { c: 0xd2c4a8 }); W.box('concrete', 0, 3.4, -23.8, 4.6, .5, .5, { c: 0xd2c4a8, solid: false }); sign(W, 'SAATÇİLER HANI\n1871', 0, 4.8, -23.96, 0, 3.4, 1.1, '#cfc09c', '#2a2118', 0); W.gate = gate(W, 0, -24.5, 3.6, 3.4, .16, 'x');
    wall(W, 'brick', 'z', -16, -58, -24, 8, 1, [], { c: 0xcbb8a0 }); wall(W, 'brick', 'z', 16, -58, -24, 8, 1, [], { c: 0xcbb8a0 }); wall(W, 'brick', 'x', -54, -16, 16, 8, .8, [[-1.2, 1.2, 2.5], [-10, -8.6, 2.2], [8.6, 10, 2.2]], { c: 0xcbb8a0 });
    wall(W, 'brick', 'x', -59.5, -16, 16, 5, .6, [], { c: 0xb8a48c }); wall(W, 'brick', 'z', -4, -59.5, -54, 5, .4, [], { c: 0xb8a48c }); wall(W, 'brick', 'z', 4, -59.5, -54, 5, .4, [], { c: 0xb8a48c }); W.box('concrete', 0, 3.4, -57, 31, .3, 5.4, { c: 0x9a8c78 });
    for (const x of [-11, -6.6, -2.2, 2.2, 6.6, 11]) for (const z of [-29.5, -49.5]) column(W, x, z, 3.7, .26, 0xd0c2a6); for (const z of [-34.5, -39.5, -44.5]) for (const x of [-11, 11]) column(W, x, z, 3.7, .26, 0xd0c2a6);
    W.box('concrete', 0, 3.7, -27.2, 31, .3, 5, { c: 0xb8a88c }); W.box('concrete', 0, 3.7, -51.6, 31, .3, 4.6, { c: 0xb8a88c }); for (const s of [-1, 1]) W.box('concrete', s * 13.2, 3.7, -39.5, 4.8, .3, 19.6, { c: 0xb8a88c });
    for (const [x, z] of [[-13.4, -28], [13.4, -28], [-13.4, -39.5], [13.4, -39.5], [-6, -51.8], [6, -51.8]]) hang(W, x, 2.9, z, 0xffb060, 1.15, 10, .7);
    W.prop('fiskiye', 0, 0, -39.5, PI / 8, 0xe8dcc8); W.solid(0, 0, -39.5, 3, .85, 3); W.solid(0, .85, -39.5, .45, 1.3, .45); W.lamp(0, 5.2, -39.5, COLD, .8, 13, 0);
    for (const [x, z, s] of [[-7, -35, 1], [-6, -35.3, .8], [7, -44, 1], [6.4, -34.6, .9], [-7.2, -44.6, 1], [-13, -47, 1.1], [13, -33, 1.1], [13.2, -46, 1], [3.6, -47, .9], [-3.6, -32.4, .9]]) crate(W, x, z, s, 0, 0xcbb89a); W.box('wood', 8, 0, -39.5, .8, 1.05, 3, { c: 0x9a7a58 }); W.box('wood', -8, 0, -39.5, .8, 1.05, 3, { c: 0x9a7a58 });
    chair(W, 0, -57.6, 0); hang(W, 0, 2.5, -56.6, 0xffd9a0, 1, 7, .7); table(W, 2.6, -57.8, 1.5, .8); for (let i = 0; i < 6; i++) W.prop('saat', -2.8 + i * .5, 2 + (i % 2) * .42, -59.15, 0, [0xd0a860, 0xc8c8c8][i % 2]);
    W.build(); return W;
  },
  npc: { id: 'davut', x: 0, z: -57.4, yaw: 0, sit: 1 },
  tea: [[15.9, 13.2], [-4.6, 20.6], [-13, -29.6], [12.8, -49]], ammo: [[-12.8, 6], [14, -36], [-13.4, -44], [18.4, 6]], start: [0, 43, 0],
  cine: [
    { p: [0, 9, 44], q: [0, 7, 34], l: [0, 1, 10], who: 'Nihat Amir', t: 'Davut’u Saatçiler Hanı’nda tutuyorlar. Kapının anahtarı Kör Rıfat’ta.' },
    { p: [3, 2.4, 14], q: [4.4, 2.2, 9], l: [12, 1.4, 11], who: 'Nihat Amir', t: 'Rıfat kahvesinden çıkmaz. Pompalısını da masanın altından eksik etmez.' },
    { p: [0, 1.7, 45], q: [0, 1.7, 43], l: [0, 1.7, 30], who: 'Poyraz', t: 'O zaman çayını içmeye gidelim.' }],
  enemies: [
    E('adam', 1, 27, 0, { pat: [[1, 28], [1, 18]] }), E('adam2', -4.8, 21, 0, { pat: [[-5, 20], [-12, 20]] }), E('tetikci', .5, 4, 0, { pat: [[.5, 6], [0, -4]] }), E('adam', -12.4, 6, 0, { yaw: 0 }),
    E('rifat', 15.6, 11, 0, { boss: 'Kör Rıfat', hp: 420, yaw: -PI / 2, tag: 'rifat' }), E('adam', 10.6, 6, 0, { yaw: -1.2 }), E('adam2', 10.8, 15.6, 0, { yaw: -1.8 }), E('tetikci2', 14.6, 7, 0, { yaw: -1.4 }),
    E('tetikci', 0, -13, 1, { pat: [[1, -12], [0, -21]] }), E('koruma', 3.6, -20, 1, { yaw: .2 }), E('adam', -2, -10, 1, { yaw: 0 }),
    E('adam', -5, -33, 2, { pat: [[-5, -33], [5, -32]] }), E('tetikci', 10, -36.6, 2, { yaw: .6 }), E('tetikci2', -10, -45, 2, { yaw: -.4 }), E('koruma', 0, -47, 2, { yaw: 0 }), E('adam2', 13.6, -43, 2, { yaw: .4 }), E('adam', -13.6, -36, 2, { yaw: -.5 })],
  stages: [
    { t: 'Kahvede Kör Rıfat’ı hallet', type: 'killTag', tag: 'rifat', at: [15.6, 11], cp: [0, 43, 0], say: [['Poyraz', 'Çayın soğumuş Rıfat.']] },
    { t: 'Han kapısını aç', type: 'use', at: [0, -23], r: 2.4, label: 'Kapıyı aç', cp: [3.6, 11, PI / 2 * .1], gate: 1 },
    { t: 'Davut’u bul', type: 'use', at: [0, -56.8], r: 2.2, label: 'Davut’u çöz', cp: [0, -21.5, 0], openGate: 1, say: [['Saatçi Davut', 'Sen de kimsin evladım? Beni almaya ölüm gelir sanıyordum.'], ['Poyraz', 'O da yolda. Yere yat.']] },
    { t: 'Hanı savun', type: 'wave', cp: [0, -52.5, PI], openGate: 1, spawn: [E('tetikci', 0, -21), E('adam', -1, -19), E('koruma', 1, -18), E('tetikci2', 1, -21), E('adam2', 0, -16), E('adam', -1.5, -14)], spawn2: [E('tetikci', 0, -20), E('koruma', 1, -18), E('tetikci2', -1, -17), E('koruma', 0, -14)] },
    { t: 'Davut’la konuş', type: 'use', at: [0, -56.8], r: 2.4, label: 'Konuş', cp: [0, -52.5, PI], openGate: 1 }],
  out: [['Saatçi Davut', 'Masada beş sandalye var. Dördünü herkes bilir. Beşincide kimin oturduğunu kimse söylemez.'], ['Poyraz', 'Sen söyle.'], ['Saatçi Davut', 'Sarraf’ın yalısında bir kaset var. Ses her şeyi anlatır. Bu gece hepsi orada.']]
});
/* ================= 3: YALI ================= */
LEVELS.push({
  name: 'Beşinci Sandalye', place: 'Kanlıca, sabaha karşı', fog: [0x231d28, .011], music: 'yali',
  build() {
    setSeed(37); const W = new World(); W.bounds = [-22, 22, -38, 46]; W.amb = [.045, .04, .055]; W.sky = [.05, .045, .07]; W.group.add(skyDome('dawn')); water(W, 0, -130, 360, 188, -1.2);
    W.floor('leaf', 0, 33, 44, 26, 0, { c: 0x6f8f5c }); W.floor('marble', 0, 33, 4, 26, .015, { c: 0xe8dcc8 }); W.floor('marble', 0, -28, 44, 17, .01, { c: 0xe0d6c6 }); for (const s of [-1, 1]) W.floor('cobble', s * 20, 0, 4, 42, .01);
    wall(W, 'plaster', 'z', -22, -36, 46, 4, .4, [], { c: 0xb0a48c }); wall(W, 'plaster', 'z', 22, -36, 46, 4, .4, [], { c: 0xb0a48c }); wall(W, 'plaster', 'x', 46, -22, 22, 4, .4, [], { c: 0xb0a48c }); W.box('marble', 0, 0, -36.3, 44, .9, .3, { c: 0xeee2cc }); W.solid(0, 0, -36.6, 44, 6, 1, { clip: 1 });
    for (const x of [-16, -11, -5, 5, 11, 16]) for (const z of [42, 35, 28]) if (!(Math.abs(x) === 11 && z === 35)) cypress(W, x, z, rr(5, 7)); for (const s of [-1, 1]) { W.box('leaf', s * 3.4, 0, 38.5, 1, 1.1, 3.4, { c: 0x4d6b45 }); W.box('leaf', s * 8, 0, 31.5, 4, 1.1, 1, { c: 0x4d6b45 }); W.box('leaf', s * 3.4, 0, 25.5, 1, 1.1, 3, { c: 0x4d6b45 }); W.box('leaf', s * 13.5, 0, 38.5, 4, 1.1, 1, { c: 0x4d6b45 }); W.box('leaf', s * 13, 0, 24.5, 4, 1.1, 1, { c: 0x4d6b45 }) }
    for (const s of [-1, 1]) for (const z of [41, 32, 23.5]) { W.prop('bahce', s * 2.5, 0, z, 0, 0x34363a); W.prop('bahce_isik', s * 2.5, 0, z, 0, 0xffc88a); W.solid(s * 2.5, 0, z, .1, 2.6, .1); W.lamp(s * 2.5, 2.7, z, 0xffb468, 1.05, 10, .8) } car(W, -19.7, 40, 0, 0x08090c); car(W, 19.7, 38, PI, 0x08090c); W.lamp(19.6, 3.2, 8, COLD, .9, 12, .6); W.lamp(-19.6, 3.2, 8, COLD, .9, 12, .6);
    // yalı
    const H = 5.4, ow = { c: 0x9c3a34 }, iw = { c: 0xb8876a }; wall(W, 'plaster', 'x', 20.2, -18, 18, 8, .5, [[-15, -11.5, 3.6, 1], [-1.8, 1.8, 3.4], [11.5, 15, 3.6, 1]], ow); wall(W, 'plaster', 'z', -18, -20, 20, 8, .4, [], ow); wall(W, 'plaster', 'z', 18, -20, 20, 8, .4, [], ow); wall(W, 'plaster', 'x', -20.2, -18, 18, 8, .5, [[-14, -10, 3.6, .9], [-4.5, 4.5, 3.9], [10, 14, 3.6, .9]], ow); W.box('concrete', 0, 8, 0, 37.5, .4, 41.5, { c: 0x5a3a30 });
    for (const s of [-1, 1]) { for (const x of [2.1, 11.2, 15.3]) W.box('paint', s * x, 0, 20.5, .3, 4, .2, { c: 0xe6dcc8, solid: false }); W.box('paint', s * 13.2, 3.7, 20.5, 4.6, .3, .3, { c: 0xe6dcc8, solid: false }); column(W, s * 3, 22.6, 4.2, .28) } W.box('paint', 0, 4.2, 21.6, 8, .5, 3, { c: 0xe6dcc8 }); W.lamp(0, 3.7, 21.8, 0xffc080, 1.1, 9, .5);
    W.floor('marble', 0, 11, 14, 18, .02); W.floor('lacquer', -12.5, 11, 11, 18, .02, { c: 0xb89878 }); W.floor('lacquer', 12.5, 11, 11, 18, .02, { c: 0xb89878 }); W.floor('lacquer', 0, -9, 36, 22, .02, { c: 0xa88058 }); W.ceil('paint', 0, 0, 36, 40, H, { c: 0xd8c8a8 }); W.solid(0, H, 0, 36, .1, 40);
    W.floor('kilim', 0, 11, 3, 17, .035, { seg: .8 }); W.floor('kilim', 0, -8.5, 9, 14, .035); W.floor('kilim', -12.5, 11, 6, 9, .035); W.floor('kilim', 12.5, 11, 6, 9, .035);
    const ops = [[13, 15.2, 2.9]]; wall(W, 'damask', 'z', -7, 2, 20, H, .3, ops, iw); wall(W, 'damask', 'z', 7, 2, 20, H, .3, ops, iw); wall(W, 'damask', 'x', 2, -18, 18, H, .3, [[-13.5, -11.5, 2.9], [-1.6, 1.6, 3.2], [11.5, 13.5, 2.9]], iw);
    for (const [ax, at, a, b] of [['z', -17.75, -20, 20], ['z', 17.75, -20, 20]]) W.box('damask', at, 0, 0, .06, H, 40, { c: 0xb8876a, solid: false });
    for (const s of [-1, 1]) for (const z of [5, 9.5, 17.5]) column(W, s * 5, z, H, .3); for (const s of [-1, 1]) for (const z of [-3, -14.5]) for (const x of [7.5, 14]) column(W, s * x, z, H, .3);
    const chand = (x, z, r, i) => { W.box('metal', x, 3.7, z, .03, H - 3.7, .03, { c: 0xc89a48, solid: false }); W.prop('avize', x, 3.6, z, 0, 0xc89a48, r); W.lamp(x, 3.4, z, 0xffbc72, i, 14, 1.5) }; chand(0, 7, .8, 1.25); chand(0, 14.5, .8, 1.25); chand(0, -8.5, 1.3, 1.6); chand(-12.5, -8.5, .7, .9); chand(12.5, -8.5, .7, .9);
    // kütüphane
    for (const z of [4.6, 8.2, 17.2]) { W.box('lacquer', -17.3, 0, z, .6, 3.4, 3, { c: 0x5a341e }); for (let k = 0; k < 5; k++) for (let i = 0; i < 16; i++) W.box('paint', -16.99, .2 + k * .64, z - 1.35 + i * .175, .06, rr(.35, .5), .13, { c: [0x5a1a16, 0x203a4a, 0x8a6a30, 0x2a4030, 0x3a2a40][rnd() * 5 | 0], solid: false, seg: 3 }) } W.box('metal', -17.2, 0, 13, .9, 1.4, 1, { c: 0x2e3a38 }); W.cyl('metal', -16.72, .9, 13, .1, .1, .05, 0xc0c0c0, 12);
    table(W, -12.6, 10.6, 2.4, 1.2, .78, 0x6a3a20); W.box('metal', -12.4, .78, 10.6, .4, .12, .28, { c: 0x202020, solid: false }); W.box('glow', -11.8, 1.02, 10.3, .3, .16, .2, { c: 0x2f7a50, solid: false }); W.lamp(-11.8, 1.5, 10.3, 0xffd49a, 1.05, 9, .4); W.lamp(-12.5, 4.4, 5, 0xffb468, .7, 10, .4); armchair(W, -12.6, 8.9, 0, 0x2b1a12); armchair(W, -9, 5, -.7); armchair(W, -9.4, 17.8, PI);
    // salon
    armchair(W, 12.5, 6.4, 0); armchair(W, 10.2, 11, PI / 2); armchair(W, 15, 11, -PI / 2); table(W, 12.6, 11, 1.3, 1.3, .5, 0x6a3a20); teaT(W, 12.4, .5, 11); teaT(W, 12.9, .5, 11.3); W.box('lacquer', 16.6, 0, 17, 2, 1.2, 1.6, { c: 0x17100c }); W.box('paint', 16.6, 1, 16.1, 1.8, .06, .3, { c: 0xeeeeee, solid: false }); W.lamp(12.5, 4.4, 11, 0xffb468, 1.1, 11, .5);
    // masa
    W.box('lacquer', 0, .72, -8.5, 2.2, .09, 8.4, { c: 0x5a2c18 }); W.solid(0, 0, -8.5, 1.7, .72, 7.6); for (const z of [-11.6, -5.4]) W.box('lacquer', 0, 0, z, 1.1, .72, .5, { c: 0x5a2c18, solid: false }); for (const [x, z, r] of [[1.75, -10.6, -PI / 2], [1.75, -6.6, -PI / 2], [-1.75, -10.6, PI / 2], [-1.75, -6.6, PI / 2], [0, -13.4, 0]]) armchair(W, x, z, r); for (const [x, z] of [[.7, -10.4], [.7, -6.8], [-.7, -10.4], [-.7, -6.8], [0, -12.2]]) teaT(W, x, .81, z);
    for (const [x, z] of [[-13.5, -6], [13.5, -6], [-13.5, -12.5], [13.5, -12.5]]) W.box('lacquer', x, 0, z, 2.2, 1.05, .8, { c: 0x5a2c18 }); for (const s of [-1, 1]) { W.lamp(s * 16, 3, -8.5, 0xffa860, .7, 9, .4); W.box('paint', s * 17.65, 1.6, -8.5, .06, 1.6, 2.2, { c: 0x20303a, solid: false }); W.box('metal', s * 17.68, 1.5, -8.5, .06, 1.8, 2.4, { c: 0xc89a48, solid: false }) }
    for (const x of [-9, 9]) { W.box('marble', x, 0, -27, 2.4, .95, 1, { c: 0xeee2cc }); W.lamp(x, 2.8, -34, 0xffb468, 1, 11, .8); W.prop('bahce', x, 0, -35, 0, 0x34363a); W.prop('bahce_isik', x, 0, -35, 0, 0xffc88a); W.solid(x, 0, -35, .1, 2.7, .1) } for (const x of [-4, 4, -15, 15]) W.box('marble', x, 0, -31, 1, .9, 1, { c: 0xeee2cc }); W.gate = gate(W, 0, 2, 3.2, 3.2, .16, 'x', 0x6a3a22);
    W.build(); return W;
  },
  npc: { id: 'nihat', x: 0, z: -33.5, yaw: 0, g: 4 },
  tea: [[-15.2, 9.8], [14.4, 8.4], [-15.6, -17], [15.6, -17], [-6, 29.6]], ammo: [[-9, 16.4], [9.4, 4], [-16, -1], [16, -1], [0, -17.4]], start: [0, 43.5, 0],
  cine: [
    { p: [-18, 8, 44], q: [-9, 7, 40], l: [0, 3, 18], who: 'Nihat Amir', t: 'Yalıya giriyorsan tek başınasın. Orada seni tanımam.' },
    { p: [3.2, 3, -1], q: [2.6, 2.4, -3.4], l: [0, .8, -10], who: 'Poyraz', t: 'Beş sandalye, bir masa. Biri hep boş duruyor.' },
    { p: [0, 1.7, 45.5], q: [0, 1.7, 43.5], l: [0, 2.2, 30], who: 'Poyraz', t: 'Kaseti alırım, Sarraf’ı bulurum. Gerisini sabah konuşuruz.' }],
  enemies: [
    E('adam', 0, 34, 0, { pat: [[0, 35], [0, 25]] }), E('tetikci', -9, 34, 0, { pat: [[-9, 34], [-9, 27]] }), E('adam2', 9, 33.4, 0, { pat: [[9, 34], [9, 27]] }), E('koruma', 1.2, 23.6, 0, { yaw: 0 }), E('tetikci2', 14.6, 27, 0, { yaw: .5 }),
    E('koruma', 0, 6, 1, { yaw: 0 }), E('tetikci', 3, 11, 1, { yaw: .3 }), E('adam', -3, 16, 1, { pat: [[-3, 17], [-3, 5]] }), E('adam2', -10, 12, 1, { yaw: .8 }), E('tetikci2', -14.6, 5.4, 1, { yaw: 1 }), E('koruma', 13, 15.6, 1, { yaw: -1.2 }), E('adam', 9.4, 8, 1, { yaw: -1 })],
  stages: [
    { t: 'Yalıya gir', type: 'reach', at: [0, 18.6], r: 2.6, cp: [0, 43.5, 0] },
    { t: 'Kütüphanedeki kasadan kaseti al', type: 'use', at: [-15.9, 13], r: 1.9, label: 'Kasayı aç', cp: [0, 22.5, 0], say: [['Kasetteki ses', '“Çocuk bana güveniyor. Defteri de, Davut’u da kendi eliyle getirecek.”'], ['Poyraz', 'Bu ses… Nihat Amir.']] },
    { t: 'Masanın odasına gir', type: 'use', at: [0, 2.8], r: 2.4, label: 'Kapıyı aç', cp: [-9, 14, -PI / 2], gate: 1, say: [['Sarraf', 'Gel evlat. Sana da bir sandalye ayırdık.'], ['Poyraz', 'Ben ayakta iyiyim.']] },
    { t: 'Sarraf’ı devir', type: 'killTag', tag: 'sarraf', cp: [0, 4.5, 0], openGate: 1, spawn: [E('sarraf', 0, -16.4, 3, { boss: 'Sarraf', hp: 560, tag: 'sarraf', adds: [[E('koruma', -16, -18), E('tetikci', 16, -18)], [E('tetikci2', -6, -26), E('koruma', 6, -26), E('tetikci', 0, -28)]] }), E('koruma', -10, -17), E('tetikci', 9, -11), E('adam', -10, -9)], say: [['Sarraf', 'Beşinci sandalye… terasta seni bekliyor…']] },
    { t: 'Terasa çık', type: 'use', at: [0, -32.2], r: 2.6, label: 'Yüzleş', cp: [0, -15, 0], openGate: 1, clear: 1 }],
  out: [['Nihat Amir', 'Kızma Poyraz. Kurdu tutan zinciri de bir kurt tutar. Yerin hazır, otur.'], ['Poyraz', 'Bana vatan dedin, masa çıktı.']],
  choice: 1
});
/* ================= Menü sahnesi ================= */
export function menuSet() {
  setSeed(5); const W = new World(); W.bounds = [-8, 8, -9, 8]; W.amb = [.012, .012, .02]; W.sky = [.006, .008, .014];
  W.floor('lacquer', 0, 0, 18, 18, 0, { c: 0x8a5a3c, seg: .5 }); W.floor('kilim', 0, -.4, 6.4, 7.6, .012, { seg: .4 }); wall(W, 'damask', 'x', -6, -9, 9, 5, .3, [], { c: 0x7a2420 }); W.box('lacquer', 0, 0, -5.82, 18, 1.1, .1, { c: 0x5a2c18, solid: false });
  W.box('lacquer', 0, .72, -.6, 1.7, .09, 5, { c: 0x5a2c18, seg: .3 }); for (const z of [-2.4, 1.2]) W.box('lacquer', 0, 0, z, .9, .72, .4, { c: 0x5a2c18, solid: false });
  for (const [x, z, r] of [[1.5, -2, -PI / 2], [1.5, .2, -PI / 2], [-1.5, -2, PI / 2], [-1.5, .2, PI / 2], [0, -3.9, 0]]) armchair(W, x, z, r); for (const [x, z] of [[.55, -1.9], [.55, .3], [-.55, -1.9], [-.55, .3]]) teaT(W, x, .81, z); W.box('paint', .05, .81, .9, .3, .04, .4, { c: 0x5a1016, solid: false });
  W.prop('sarkit', 0, 2.58, -.8, 0, 0x1d3a30, 2.1); W.prop('ampul', 0, 2.6, -.8, 0, 0xffd9a0, 1.6); W.box('metal', 0, 3.05, -.8, .02, 3, .02, { c: 0x111111, solid: false }); W.put('glow', new THREE.SphereGeometry(.09, 10, 8), 0, 2.55, -.8, 0xffd9a0); W.lamp(0, 2.45, -.8, 0xffb060, 2.1, 6.5, .7); W.lamp(-5, 2.6, -5, 0x8f1f1a, .8, 6, 0); W.lamp(5, 2.6, -5, 0x8f1f1a, .8, 6, 0); W.build(); return W;
}
/* Ampul dizisi: iki nokta arasında gerçek zincir eğrisi (a·cosh(x/a)) */
let bulbG; export function bulbs(W, A, B, sag, n, i = .55) {
  const d = new THREE.Vector3().subVectors(B, A), Lh = d.length(); let a = Lh; for (let k = 0; k < 40; k++) { const h = Lh / (2 * a), f = a * (Math.cosh(h) - 1) - sag, df = Math.cosh(h) - 1 - h * Math.sinh(h); a = Math.max(.05, a - f / df) } const y = x => a * Math.cosh(x / a) - a * Math.cosh(Lh / (2 * a));
  const g = new THREE.Group(), s = new THREE.Group(); g.position.copy(A).add(B).multiplyScalar(.5); g.rotation.y = -Math.atan2(d.z, d.x); g.add(s); const pts = []; for (let k = 0; k <= 28; k++) { const x = (k / 28 - .5) * Lh; pts.push(new THREE.Vector3(x, y(x), 0)) } s.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .007, 5), new THREE.MeshBasicMaterial({ color: 0x050505 })));
  const m = new THREE.InstancedMesh(bulbG ||= loft([[-.085, .002, .002], [-.078, .018, .018], [-.055, .03, .03], [-.03, .024, .024], [-.012, .012, .012], [0, .012, .012]], 10), new THREE.MeshBasicMaterial(), n), M = new THREE.Matrix4(), c = new THREE.Color(); for (let k = 0; k < n; k++) { const x = ((k + .5) / n - .5) * Lh; M.setPosition(x, y(x), 0); m.setMatrixAt(k, M); c.setHex([0xffb050, 0xffc070, 0xff9a40, 0xffb458][k % 4]).multiplyScalar(5.5); m.setColorAt(k, c) } s.add(m); W.group.add(g); const ph = rnd() * 9; let t = 0; W.dyn.push({ up(dt) { t += dt; s.rotation.x = Math.sin(t * 1.25 + ph) * .1 + Math.sin(t * 2.9 + ph) * .03 } });
  for (const k of [-.28, .28]) { const x = k * Lh; W.lamp(g.position.x + d.x / Lh * x, g.position.y + y(x) - .1, g.position.z + d.z / Lh * x, 0xffa24c, i, 9, 0) } W.nb = (W.nb || 0) + n;
}
/* ================= Yağmurda yürüyüş ================= */
export function walkSet() {
  setSeed(71); const W = new World(); W.bounds = [-10, 10, -44, 48]; W.amb = [.02, .024, .036]; W.sky = [.018, .026, .045]; W.group.add(skyDome()); W.rooms = [];
  W.floor('wet', 0, 5, 20, 88, 0, { seg: .8, c: 0x8d8a88 }); const H = 3.5, X = 3.3; let q = 0; W.box('brick', 0, 0, 49, 8, 11, 1, { c: 0x8a7a70 });
  for (const s of [-1, 1]) for (const [z0, z1, m, c, h, cafe, name] of s < 0 ? [[38, 48, 'facA', 0x9fb0b4, 8, 0], [27, 38, 'facB', 0xc08a70, 7, 1, 'Rıhtım Kahvesi'], [15, 27, 'facA', 0xc4a878, 9, 1, 'Meyhane Poyraz'], [4, 15, 'facB', 0x8fa0b0, 7.5, 0], [-8, 4, 'facA', 0xb87a68, 8, 1, 'Çınaraltı'], [-20, -8, 'facB', 0xb0a888, 7, 1, 'Balıkçı Sabri'], [-31, -20, 'facA', 0x9ab0a0, 8, 0]] : [[36, 48, 'facB', 0xc9a07a, 9, 1, 'Muhallebici'], [25, 36, 'facA', 0x9ab09a, 7, 0], [13, 25, 'facB', 0xb07868, 8.5, 1, 'Köşe Kıraathanesi'], [2, 13, 'facA', 0xb8a890, 7, 1, 'Eski Plak'], [-10, 2, 'facB', 0x8898ac, 9, 0], [-21, -10, 'facA', 0xc48a68, 7.5, 1, 'Liman Lokantası'], [-31, -21, 'facB', 0xa8a898, 8, 1, 'Son Durak']]) {
    const zc = (z0 + z1) / 2, L = z1 - z0; W.box(m, s * (X + 3.4), H, zc, 6.8, h, L, { c, seg: 1.4 }); W.box('plaster', s * (X + 3.4), 0, zc, 6.8, H, L, { c: cafe ? [0x54685f, 0x7d6256, 0x505d6c, 0x7c6e58][q++ % 4] : c, seg: .9 }); W.box('concrete', s * (X - .06), H - .12, zc, .3, .16, L, { c: 0xb0a490, solid: false }); W.box('concrete', s * (X - .08), 0, zc, .2, .3, L, { c: 0x77706a, solid: false });
    const n = cafe ? Math.floor(L / 3.1) : 1; for (let i = 0; i < n; i++) {
      const z = zc + (i - (n - 1) / 2) * 3.1, w = cafe ? 2.5 : 1.3, y0 = cafe ? .62 : 1.1, hh = cafe ? 2 : 1.5; W.rooms.push({ x: s * (X - .012), y: y0 + hh / 2, z, w, h: hh, s, id: q * 5.3 + i * 1.7, lit: cafe || rnd() < .5 ? 1 : 0 }); const f = (a, b, c, d) => W.box('lacquer', s * (X - .05), a, z + b, .1, c, d, { c: 0x4a3020, solid: false, seg: .8 }); f(y0 - .1, 0, .1, w + .2); f(y0 + hh, 0, .1, w + .2); f(y0, -w / 2 - .05, hh, .1); f(y0, w / 2 + .05, hh, .1); if (cafe) { f(y0, -w / 6, hh, .035); f(y0, w / 6, hh, .035); f(y0 + 1.45, 0, .035, w); W.lamp(s * (X - .7), 1.5, z, 0xff9a48, .5, 6, 0) }
    }
    if (cafe) { for (let k = 0, N = Math.round(L / .5); k < N; k++) W.put('paint', new THREE.BoxGeometry(1.15, .03, L / N), s * (X - .55), 3.02, z0 + (k + .5) * L / N, k % 2 ? 0xd8ccb4 : [0x8a1f1c, 0x1f4a44, 0x24405e][q % 3], 0, 0, s * .32); sign(W, name, s * (X - .1), 3.34, zc, -s * PI / 2, 3.2, .42, '#1a1210', '#f0d9a4', 1);
      if (L > 11) { const x = s * (X - .62), z = zc + 1.4; table(W, x, z, .6, .6, .72, 0x7a4c2c); teaT(W, x, .72, z); chair(W, x, z + .62, PI); chair(W, x, z - .62, 0) } } else { W.box('lacquer', s * (X - .04), 0, zc + 2.6, .1, 2.3, 1.1, { c: 0x3a2a20, solid: false }); W.box('metal', s * (X - .35), 2.95, zc, .7, .05, .05, { c: 0x222222, solid: false }); W.prop('fener', s * (X - .65), 2.68, zc, 0, 0xffc070, .8); W.lamp(s * (X - .75), 2.6, zc, 0xffa850, 1, 9, .7) }
  }
  for (let i = 0; i < 11; i++) { const z = 41 - i * 6.6, k = i % 2 ? .9 : -.9; bulbs(W, new THREE.Vector3(-X, 4.5, z + k), new THREE.Vector3(X, 4.5 + (i % 3) * .12, z - k), .72, 20, .5) }
  // rıhtım ve deniz
  W.box('concrete', 0, 0, -37.6, 20, .3, .8, { c: 0xa89c88 }); for (let x = -8; x <= 8; x += 2) { if (x < 8) W.prop('korkuluk', x, .3, -37.6, 0, 0x34383e) }
  for (const x of [-6.5, 6.5]) { W.prop('bahce', x, 0, -35, 0, 0x34383e, 1.26); W.prop('bahce_isik', x, 0, -35, 0, 0xffc884, 1.26); W.lamp(x, 3.35, -35, 0xffb060, 1.5, 12, .9) } for (const x of [-3.4, 3.4]) { W.prop('bank', x, 0, -35.7, 0, 0xc08a60); W.solid(x, 0, -35.7, 1.7, .5, .5) }
  W.build(); return W;
}
