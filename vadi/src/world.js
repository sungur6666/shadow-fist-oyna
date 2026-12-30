// Dünya: prosedürel dokular, kutu tabanlı geometri, köşe bazlı ışık pişirme, çarpışma, ışın testi, yol bulma
import * as THREE from 'three';
import { PROPS } from './models.js'; import { levels } from './lod.js';
import { REF, RIPPLE, ROOM, TIME } from './fx.js';

export let seed = 7;
export const setSeed = s => { seed = s };
export const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 };
export const rr = (a, b) => a + (b - a) * rnd();
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ---------- dokular ---------- */
function cv(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c }
function speck(g, w, h, n, cols, a, s0 = 1, s1 = 3) {
  for (let i = 0; i < n; i++) { g.globalAlpha = a * rnd(); g.fillStyle = cols[rnd() * cols.length | 0]; const s = rr(s0, s1); g.fillRect(rnd() * w, rnd() * h, s, s) } g.globalAlpha = 1;
}
function blotch(g, w, h, n, col, a, r0, r1) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = rr(r0, r1);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox + r < 0 || x + ox - r > w || y + oy + r < 0 || y + oy - r > h) continue;
      const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = a; g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r);
    }
  } g.globalAlpha = 1;
}
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t }

const TX = {
  asphalt: () => cv(512, 512, (g, w, h) => {
    g.fillStyle = '#4a4c50'; g.fillRect(0, 0, w, h); blotch(g, w, h, 30, '#26282c', .5, 40, 130); speck(g, w, h, 16000, ['#77797d', '#24262a', '#5a5c60'], .8);
    g.strokeStyle = '#1b1c1f'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo(x += rr(-30, 30), y += rr(-6, 34)); g.stroke() }
  }),
  puddle: () => cv(512, 512, (g, w, h) => { g.fillStyle = '#00c000'; g.fillRect(0, 0, w, h); blotch(g, w, h, 16, '#001800', .9, 40, 110) }),
  cobble: () => cv(512, 512, (g, w, h) => {
    g.fillStyle = '#25231f'; g.fillRect(0, 0, w, h); const s = 32;
    for (let y = 0; y < h; y += s) for (let x = -s; x < w; x += s) {
      const v = 82 + rnd() * 46 | 0, ox = (y / s % 2) * s / 2; g.fillStyle = `rgb(${v + 4},${v},${v - 6})`; g.beginPath(); g.roundRect(x + ox + 2, y + 2, s - 4, s - 4, 8); g.fill();
      if (x < 0) { g.beginPath(); g.roundRect(x + w + ox + 2, y + 2, s - 4, s - 4, 8); g.fill() }
      g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(x + ox + 6, y + 5, s - 14, 5)
    } speck(g, w, h, 6000, ['#111', '#bbb'], .25); blotch(g, w, h, 12, '#0d0c0a', .5, 30, 100)
  }),
  concrete: () => cv(512, 512, (g, w, h) => {
    g.fillStyle = '#8b8983'; g.fillRect(0, 0, w, h); blotch(g, w, h, 26, '#5b5852', .4, 40, 140); blotch(g, w, h, 14, '#aeaaa0', .3, 40, 120); speck(g, w, h, 9000, ['#555', '#bbb'], .3);
    g.fillStyle = 'rgba(30,28,25,.55)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); for (let i = 0; i < 24; i++) { g.globalAlpha = rnd() * .22; g.fillRect(rnd() * w, 0, rr(2, 9), rr(60, 400)) } g.globalAlpha = 1
  }),
  brick: () => cv(512, 512, (g, w, h) => {
    g.fillStyle = '#3e3833'; g.fillRect(0, 0, w, h); const bh = 32, bw = 64;
    for (let y = 0; y < h; y += bh) for (let x = -bw; x < w; x += bw) { const v = rr(.7, 1.15), o = (y / bh % 2) * bw / 2; g.fillStyle = `rgb(${122 * v | 0},${70 * v | 0},${54 * v | 0})`; g.fillRect(x + o + 2, y + 2, bw - 4, bh - 4); if (x < 0) g.fillRect(x + w + o + 2, y + 2, bw - 4, bh - 4); g.fillStyle = 'rgba(255,220,190,.08)'; g.fillRect(x + o + 2, y + 2, bw - 4, 4) }
    speck(g, w, h, 9000, ['#1a1310', '#b9a08c'], .3); blotch(g, w, h, 14, '#2a1c16', .28, 40, 130)
  }),
  corr: () => cv(256, 256, (g, w, h) => {
    for (let x = 0; x < w; x++) { const p = (x % 32) / 32, v = p < .35 ? 215 : p < .5 ? 120 : p < .85 ? 175 : 245; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, h) }
    for (let i = 0; i < 60; i++) { g.globalAlpha = rnd() * .5; g.fillStyle = '#5d3a22'; g.fillRect(rnd() * w, rnd() * h, rr(1, 5), rr(4, 50)) } g.globalAlpha = 1; speck(g, w, h, 2500, ['#432', '#fff'], .25)
  }),
  wood: () => cv(512, 512, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      const v = rr(.8, 1.12); g.fillStyle = `rgb(${142 * v | 0},${98 * v | 0},${62 * v | 0})`; g.fillRect(i * 64, 0, 64, h);
      for (let k = 0; k < 26; k++) { g.globalAlpha = rnd() * .28; g.fillStyle = rnd() < .6 ? '#3a2212' : '#d3a273'; g.fillRect(i * 64 + rnd() * 62, 0, rr(1, 3), h) } g.globalAlpha = 1; g.fillStyle = '#1b0f08'; g.fillRect(i * 64, 0, 2, h); g.fillRect(i * 64, (i * 137) % h, 64, 2)
    }
  }),
  marble: () => cv(512, 512, (g, w, h) => {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      g.save(); g.beginPath(); g.rect(x * 256, y * 256, 256, 256); g.clip(); const d = (x + y) % 2; g.fillStyle = d ? '#3a3532' : '#cfc6b6'; g.fillRect(x * 256, y * 256, 256, 256);
      for (let k = 0; k < 12; k++) { g.strokeStyle = d ? '#7c7067' : '#93887a'; g.globalAlpha = rnd() * .5; g.lineWidth = rr(.6, 3); let a = x * 256 + rnd() * 256, b = y * 256 - 10; g.beginPath(); g.moveTo(a, b); while (b < y * 256 + 260) g.lineTo(a += rr(-26, 30), b += rr(8, 30)); g.stroke() }
      g.globalAlpha = 1; g.strokeStyle = '#1b1816'; g.lineWidth = 2; g.strokeRect(x * 256, y * 256, 256, 256); g.restore()
    }
  }),
  kilim: () => cv(512, 512, (g, w, h) => {
    g.fillStyle = '#6d1519'; g.fillRect(0, 0, w, h); const dia = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 8; i++) { const st = r / 8 * i; g.lineTo(x + st, y - r + st); g.lineTo(x + st + r / 8, y - r + st) } for (let i = 8; i >= 0; i--) { const st = r / 8 * i; g.lineTo(x + st, y + r - st) } for (let i = 0; i <= 8; i++) { const st = r / 8 * i; g.lineTo(x - st, y + r - st) } for (let i = 8; i >= 0; i--) { const st = r / 8 * i; g.lineTo(x - st, y - r + st) } g.fill() };
    for (const [x, y] of [[256, 256], [0, 0], [512, 0], [0, 512], [512, 512]]) { dia(x, y, 180, '#1c2740'); dia(x, y, 150, '#c9a45c'); dia(x, y, 132, '#7c1a1d'); dia(x, y, 88, '#e0cfa6'); dia(x, y, 66, '#1c2740'); dia(x, y, 30, '#b5532d') }
    for (const [x, y] of [[256, 0], [256, 512], [0, 256], [512, 256]]) { dia(x, y, 56, '#c9a45c'); dia(x, y, 38, '#1c2740') }
    g.globalAlpha = .16; g.fillStyle = '#000'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.6); g.globalAlpha = 1; speck(g, w, h, 5000, ['#000', '#fff'], .14)
  }),
  plaster: () => cv(512, 512, (g, w, h) => { g.fillStyle = '#cfcac0'; g.fillRect(0, 0, w, h); blotch(g, w, h, 24, '#8d877b', .35, 40, 150); blotch(g, w, h, 12, '#efeadf', .4, 40, 120); speck(g, w, h, 7000, ['#777', '#fff'], .2); g.strokeStyle = 'rgba(60,50,40,.4)'; for (let i = 0; i < 4; i++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) g.lineTo(x += rr(-20, 20), y += rr(4, 30)); g.stroke() } }),
  damask: () => cv(256, 256, (g, w, h) => { g.fillStyle = '#d8d2c6'; g.fillRect(0, 0, w, h); g.fillStyle = '#b5ad9c'; for (const [x, y] of [[64, 64], [192, 192]]) { for (let i = 0; i < 8; i++) { g.save(); g.translate(x, y); g.rotate(i * Math.PI / 4); g.beginPath(); g.ellipse(0, -28, 8, 22, 0, 0, 7); g.fill(); g.restore() } g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill() } g.strokeStyle = '#b5ad9c'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 128); g.lineTo(128, 0); g.lineTo(256, 128); g.lineTo(128, 256); g.closePath(); g.stroke(); speck(g, w, h, 1500, ['#777', '#fff'], .15) }),
  paint: () => cv(128, 128, (g, w, h) => { g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w, h); speck(g, w, h, 900, ['#999', '#fff'], .3) }),
  leaf: () => cv(256, 256, (g, w, h) => { g.fillStyle = '#8f9a80'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = rr(60, 230) | 0; g.fillStyle = `rgb(${v * .8 | 0},${v},${v * .65 | 0})`; g.globalAlpha = .7; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 2, 6, rnd() * 6, 0, 7); g.fill() } g.globalAlpha = 1 }),
};
function facade(kind) {
  const W = 1024, H = 768, s = seed; let em;
  const lit = []; for (let i = 0; i < 16; i++) lit.push(rnd() < .36);
  const draw = e => cv(W, H, (g) => {
    seed = s + 99; const base = kind ? '#9a7f68' : '#8a8f96';
    g.fillStyle = e ? '#000' : base; g.fillRect(0, 0, W, H);
    if (!e) { if (kind) { g.fillStyle = 'rgba(40,24,16,.5)'; for (let y = 0; y < H; y += 16) g.fillRect(0, y, W, 2) } blotch(g, W, H, 26, '#3b3029', .4, 40, 160); speck(g, W, H, 9000, ['#333', '#ddd'], .2) }
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = c * 256 + 78, y = r * 192 + 34, w = 100, h = 122, on = lit[r * 4 + c];
      if (!e) { g.fillStyle = kind ? '#d9c9ad' : '#c9c5ba'; g.fillRect(x - 10, y - 10, w + 20, h + 20); g.fillStyle = '#6b6258'; g.fillRect(x - 16, y + h + 8, w + 32, 9); g.fillStyle = '#14181d'; g.fillRect(x, y, w, h) }
      if (on) { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#ffd58a'); q.addColorStop(1, '#a8541f'); g.fillStyle = q; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(90,30,12,.6)'; g.fillRect(x, y, 20, h); g.fillRect(x + w - 20, y, 20, h) }
      else if (!e) { g.fillStyle = 'rgba(140,170,200,.16)'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + 60, y); g.lineTo(x + 90, y); g.lineTo(x + 30, y + h); g.fill() }
      g.fillStyle = e ? '#000' : '#d6cdbb'; g.fillRect(x + w / 2 - 3, y, 6, h); g.fillRect(x, y + 40, w, 6)
    }
    if (!e) { g.fillStyle = '#4b4138'; for (let r = 0; r < 4; r++) g.fillRect(0, r * 192, W, 7) }
  });
  const m = tex(draw(0)); em = tex(draw(1)); return [m, em];
}

/* ---------- malzemeler ---------- */
export const MATS = {};
const SCALE = { asphalt: 6, cobble: 3, concrete: 4, brick: 2.6, corr: 1.6, wood: 2, marble: 3.2, kilim: 3, plaster: 5, damask: 1.4, paint: 2, gloss: 2, metal: 2, leaf: 1.5, facA: [13, 10.5], facB: [13, 10.5], lacquer: 2, glow: 1, wet: 3 };
export const FAC = { value: 1 };
export function bakePatch(m, kind) {
  m.customProgramCacheKey = () => 'b' + (kind || ''); m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aLight; varying vec3 vBL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBL=aLight;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBL;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=vBL*diffuseColor.rgb; reflectedLight.indirectSpecular*=clamp(dot(vBL,vec3(.5))+.12,0.,1.6);');
    if (kind) { s.vertexShader = s.vertexShader.replace('varying vec3 vBL;', 'varying vec3 vBL; varying vec3 vWP,vWN;').replace('vBL=aLight;', 'vBL=aLight; vWP=position; vWN=normal;'); s.fragmentShader = s.fragmentShader.replace('varying vec3 vBL;', 'varying vec3 vBL; varying vec3 vWP,vWN;') }
    if (kind === 'wet' || kind === 'polish') { // düzlemsel yansıma + yağmur halkaları
      Object.assign(s.uniforms, REF); s.fragmentShader = s.fragmentShader.replace('varying vec3 vWP,vWN;', 'varying vec3 vWP,vWN; uniform sampler2D uRef; uniform mat4 uRefM; uniform float uRefOn,uTime,uRain;' + RIPPLE).replace('#include <opaque_fragment>', `if(uRefOn>.5&&vWN.y>.9&&vWP.y<.05){ vec3 V=normalize(cameraPosition-vWP); vec2 e=vec2(.004,0.); float h=dot(diffuseColor.rgb,vec3(.33)); vec2 n=vec2(dot(texture2D(map,vMapUv+e).rgb,vec3(.33))-dot(texture2D(map,vMapUv-e).rgb,vec3(.33)),dot(texture2D(map,vMapUv+e.yx).rgb,vec3(.33))-dot(texture2D(map,vMapUv-e.yx).rgb,vec3(.33)));
#ifdef POLISH
 float pud=1.; n*=.02; float F=.1+.75*pow(1.-max(V.y,0.),4.);
#else
 float pud=smoothstep(-.25,.75,sin(vWP.x*.9+sin(vWP.z*.37)*2.)*sin(vWP.z*.53+1.3)+.35*sin(vWP.x*2.3+vWP.z*1.1)); n*=mix(1.1,.12,pud); float F=.2+.8*pow(1.-max(V.y,0.),3.2); n+=ripple(vWP.xz,uTime)*uRain*(.25+.75*pud)*.16;
#endif
 vec4 c=uRefM*vec4(vWP,1.); vec2 u=c.xy/c.w+n*.16; vec3 r=min(textureLod(uRef,u,mix(3.2,.4,pud)).rgb,vec3(9.)); outgoingLight*=mix(.8,.5,pud)
#ifdef POLISH
 +.35
#endif
 ; outgoingLight+=r*F*mix(.75,1.,pud); }\n#include <opaque_fragment>`) }
    if (kind === 'fac') { // yanan her pencerenin arkasında gerçek oda
      s.uniforms.uTime = TIME; s.uniforms.uFac = FAC; s.fragmentShader = s.fragmentShader.replace('varying vec3 vWP,vWN;', 'varying vec3 vWP,vWN; uniform float uTime,uFac;' + ROOM).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float lit=step(.06,emissiveColor.r); if(lit>0.&&uFac>.5){ vec3 d=normalize(vWP-cameraPosition),N=normalize(vWN); bool X=abs(N.x)>.5; vec2 g=vMapUv*4.,c=floor(g),f=fract(g); vec3 S=vec3(3.25,2.62,3.6); vec3 q=vec3(X?d.z:d.x,d.y,X?-d.x*N.x:-d.z*N.z); totalEmissiveRadiance=room(vec3(f*S.xy,0.),q,S,dot(c,vec2(3.1,7.7))+floor(X?vWP.x:vWP.z)*.37)*.9; } }`) }
  }; return m;
}
export function initMats() {
  const t = {}; for (const k in TX) t[k] = tex(TX[k](), k !== 'puddle');
  const S = (map, r, o = {}, kind) => { const { defines, ...q } = o, m = new THREE.MeshStandardMaterial({ map, roughness: r, metalness: 0, vertexColors: true, ...q }); if (defines) m.defines = defines; return bakePatch(m, kind) };
  Object.assign(MATS, {
    asphalt: S(t.asphalt, .85, { roughnessMap: t.puddle, envMapIntensity: 1.3 }, 'wet'), cobble: S(t.cobble, .45, { envMapIntensity: .6 }, 'wet'), wet: S(t.cobble, .5, { envMapIntensity: .15 }, 'wet'), concrete: S(t.concrete, .85), brick: S(t.brick, .9), corr: S(t.corr, .5, { metalness: .25 }),
    wood: S(t.wood, .7), lacquer: S(t.wood, .22, { envMapIntensity: .9 }), marble: S(t.marble, .13, { envMapIntensity: 1, defines: { STANDARD: '', POLISH: 1 } }, 'polish'), kilim: S(t.kilim, .98), plaster: S(t.plaster, .92), damask: S(t.damask, .7), paint: S(t.paint, .7), gloss: S(t.paint, .18, { metalness: .3, envMapIntensity: 1.4 }), metal: S(t.paint, .38, { metalness: .7, envMapIntensity: 1.2 }), leaf: S(t.leaf, .95),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  });
  for (const [k, i] of [['facA', 0], ['facB', 1]]) { const [m, e] = facade(i); MATS[k] = S(m, .85, { emissiveMap: e, emissive: 0xffffff, emissiveIntensity: .85 }, 'fac') }
}

/* ---------- dünya ---------- */
const _c = new THREE.Color(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m3 = new THREE.Matrix3();
export class World {
  constructor() { this.group = new THREE.Group(); this.acc = {}; this.solids = []; this.lamps = []; this.amb = [.05, .06, .09]; this.sky = [.04, .05, .08]; this.glows = []; this.dyn = [] }
  a(mat) { return this.acc[mat] || (this.acc[mat] = { p: [], n: [], u: [], c: [], i: [] }) }
  solid(x, y, z, w, h, d, o = {}) { const s = { x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2, ...o }; this.solids.push(s); return s }
  // x,z merkez; y taban
  box(mat, x, y, z, w, h, d, o = {}) {
    if (mat[0] === 'f' && mat[1] === 'a') (this.facs ||= []).push([mat, x, y, z, w, h, d]); const A = this.a(mat), q = SCALE[mat], su = q[0] || q, sv = q[1] || q, sg = o.seg || 1.1, c = _c.set(o.c ?? 0xffffff); const C = [c.r, c.g, c.b];
    const face = (ax, s) => {
      const D = [w, h, d], O = [x, y + h / 2, z], U = ax === 0 ? 2 : 0, V = ax === 1 ? 2 : 1, nu = Math.max(1, Math.ceil(D[U] / sg)), nv = Math.max(1, Math.ceil(D[V] / sg)), b = A.p.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const p = [0, 0, 0]; p[ax] = O[ax] + s * D[ax] / 2; p[U] = O[U] + (i / nu - .5) * D[U]; p[V] = O[V] + (j / nv - .5) * D[V]; A.p.push(...p); const n = [0, 0, 0]; n[ax] = s; A.n.push(...n); A.c.push(...C);
        if (o.rot) A.u.push(p[V] / sv, p[U] / su); else A.u.push(p[U] / su, p[V] / sv)
      }
      const flip = (ax === 0 ? s > 0 : ax === 1 ? s > 0 : s < 0);
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = b + j * (nu + 1) + i, l = k + nu + 1; flip ? A.i.push(k, l, k + 1, k + 1, l, l + 1) : A.i.push(k, k + 1, l, k + 1, l + 1, l) }
    };
    face(0, 1); face(0, -1); face(2, 1); face(2, -1); if (!o.noTop) face(1, 1); if (y > .05) face(1, -1);
    if (o.solid !== false) return this.solid(x, y, z, w, h, d, o.s);
  }
  floor(mat, x, z, w, d, y = 0, o = {}) { const A = this.a(mat); this.quadY(A, mat, x, y, z, w, d, 1, o) }
  ceil(mat, x, z, w, d, y, o = {}) { this.quadY(this.a(mat), mat, x, y, z, w, d, -1, o) }
  quadY(A, mat, x, y, z, w, d, s, o) {
    const q = SCALE[mat], sg = o.seg || 1, nu = Math.ceil(w / sg), nv = Math.ceil(d / sg), b = A.p.length / 3, c = _c.set(o.c ?? 0xffffff);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const X = x + (i / nu - .5) * w, Z = z + (j / nv - .5) * d; A.p.push(X, y, Z); A.n.push(0, s, 0); A.u.push(X / q, Z / q); A.c.push(c.r, c.g, c.b) }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = b + j * (nu + 1) + i, l = k + nu + 1; s > 0 ? A.i.push(k, l, k + 1, k + 1, l, l + 1) : A.i.push(k, k + 1, l, k + 1, l + 1, l) }
  }
  geo(mat, g, m, col = 0xffffff) {
    const A = this.a(mat), b = A.p.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, K = g.attributes.color, T = g.tint, c = _c.set(col), cr = c.r, cg = c.g, cb = c.b; _m3.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(m); _n.fromBufferAttribute(N, i).applyMatrix3(_m3).normalize(); A.p.push(_v.x, _v.y, _v.z); A.n.push(_n.x, _n.y, _n.z); if (K) { const t = T[i]; A.c.push(K.getX(i) * (1 + (cr - 1) * t), K.getY(i) * (1 + (cg - 1) * t), K.getZ(i) * (1 + (cb - 1) * t)) } else A.c.push(cr, cg, cb); U ? A.u.push(U.getX(i), U.getY(i)) : A.u.push(0, 0) }
    if (g.index) for (let i = 0; i < g.index.count; i++) A.i.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) A.i.push(b + i);
  }
  put(mat, g, x, y, z, col, ry = 0, rx = 0, rz = 0, s = 1) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)); this.geo(mat, g, m, col) }
  // Blender eşyası: name -> malzemesine göre parçalar
  prop(name, x, y, z, ry = 0, col = 0xffffff, s = 1, mat) { for (const [m, g] of Object.entries(PROPS[name])) this.put(mat || m, g, x, y, z, col, ry, 0, 0, s) }
  // cephe dokusundaki her pencereye 3B çerçeve (cam 3,25 x 2,625 m hücrelerde)
  windows() {
    const V = new THREE.Vector3(); let n = 0; for (const [m, x, y, z, w, h, d] of this.facs || []) for (const [ax, s] of [[0, 1], [0, -1], [2, 1], [2, -1]]) {
      const U = ax ? [x - w / 2, x + w / 2] : [z - d / 2, z + d / 2], N = ax ? z + s * d / 2 : x + s * w / 2;
      for (let i = Math.floor(U[0] / 3.25); i * 3.25 < U[1]; i++) for (let j = 0; j * 2.625 < y + h; j++) { const u = i * 3.25 + 1.625, v = j * 2.625 + 1.326; if (u - .85 < U[0] || u + .85 > U[1] || v - 1.05 < y || v + 1.05 > y + h) continue; ax ? V.set(u, v, N) : V.set(N, v, u); const px = V.x + (ax ? 0 : s * .5), pz = V.z + (ax ? s * .5 : 0); if (this.solids.some(q => px > q.x0 && px < q.x1 && v > q.y0 && v < q.y1 && pz > q.z0 && pz < q.z1)) continue; if (!this.lamps.some(l => ((ax ? l.z : l.x) - N) * s > 0 && (l.x - V.x) ** 2 + (l.z - V.z) ** 2 < 150)) continue;
        const ry = ax ? (s > 0 ? 0 : Math.PI) : s * Math.PI / 2; this.prop('pencere', V.x, v, V.z, ry, m === 'facA' ? 0xb9b5aa : 0xc9b99d); const r = Math.abs(Math.sin(i * 12.9 + j * 78.2 + N * 3.1) * 43758.5) % 1; if (m === 'facB' ? r < .5 : r < .2) this.prop('kepenk', V.x, v, V.z, ry, [0x3f5a4a, 0x3a4f62, 0x6a3f30][Math.abs(Math.round(N)) % 3]); n++ } } return n
  }
  cyl(mat, x, y, z, r0, r1, h, col, seg = 14, solid) { this.put(mat, new THREE.CylinderGeometry(r1, r0, h, seg, Math.max(1, Math.ceil(h))), x, y + h / 2, z, col); if (solid) this.solid(x, y, z, r0 * 1.75, h, r0 * 1.75) }
  lamp(x, y, z, col, i = 1, r = 12, glow = 1) { const c = new THREE.Color(col); this.lamps.push({ x, y, z, r, c: [c.r * i, c.g * i, c.b * i] }); if (glow) this.glows.push([x, y, z, col, glow]) }

  ray(ox, oy, oz, dx, dy, dz, max, list = this.solids, any = false) {
    let best = max, hit = null, ax = 0, sg = 0; const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    for (let k = 0; k < list.length; k++) {
      const s = list[k]; if (s.off || s.clip) continue;
      let a = (s.x0 - ox) * ix, b = (s.x1 - ox) * ix, t0 = a < b ? a : b, t1 = a < b ? b : a, A = 0; if (t1 < 0 || t0 > best) continue;
      a = (s.y0 - oy) * iy; b = (s.y1 - oy) * iy; let n = a < b ? a : b, f = a < b ? b : a; if (n > t0) { t0 = n; A = 1 } if (f < t1) t1 = f; if (t0 > t1) continue;
      a = (s.z0 - oz) * iz; b = (s.z1 - oz) * iz; n = a < b ? a : b; f = a < b ? b : a; if (n > t0) { t0 = n; A = 2 } if (f < t1) t1 = f; if (t0 > t1 || t1 < 0 || t0 > best) continue;
      if (any) { if (t0 > 0) return true; continue }
      if (t0 < 0) continue; best = t0; hit = s; ax = A;
    }
    if (any) return false; if (!hit) return null;
    const d = [dx, dy, dz]; const n = [0, 0, 0]; n[ax] = d[ax] > 0 ? -1 : 1; return { t: best, s: hit, n, x: ox + dx * best, y: oy + dy * best, z: oz + dz * best };
  }
  see(a, b) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1; return !this.ray(a.x, a.y, a.z, dx / l, dy / l, dz / l, l, this.solids, true) }

  build() {
    this.windows();
    const near = this.lamps.map(L => this.solids.filter(s => !s.noShade && s.x1 > L.x - L.r && s.x0 < L.x + L.r && s.z1 > L.z - L.r && s.z0 < L.z + L.r)); this.near = near;
    const G = 4, grid = new Map(), key = (a, b) => a * 4096 + b;
    for (const s of this.solids) if (!s.noShade) for (let a = Math.floor((s.x0 - 1.8) / G); a <= Math.floor((s.x1 + 1.8) / G); a++) for (let b = Math.floor((s.z0 - 1.8) / G); b <= Math.floor((s.z1 + 1.8) / G); b++) { const k = key(a, b); grid.has(k) ? grid.get(k).push(s) : grid.set(k, [s]) }
    const dirs = []; for (let i = 0; i < 7; i++) { const a = i * 2.399, u = i / 7; dirs.push([Math.cos(a) * Math.sqrt(1 - u * u), u, Math.sin(a) * Math.sqrt(1 - u * u)]) }
    for (const mat in this.acc) {
      const A = this.acc[mat], N = A.p.length / 3, g = new THREE.BufferGeometry(), L = new Float32Array(N * 3);
      if (mat !== 'glow') for (let i = 0; i < N; i++) {
        const nx = A.n[i * 3], ny = A.n[i * 3 + 1], nz = A.n[i * 3 + 2], x = A.p[i * 3] + nx * .04, y = A.p[i * 3 + 1] + ny * .04, z = A.p[i * 3 + 2] + nz * .04;
        const loc = grid.get(key(Math.floor(x / G), Math.floor(z / G))) || []; let occ = 0;
        for (const d of dirs) { const s = d[0] * nx + d[1] * ny + d[2] * nz < 0 ? -1 : 1; if (this.ray(x, y, z, d[0] * s, d[1] * s, d[2] * s, 1.7, loc, true)) occ++ }
        const ao = 1 - occ / dirs.length * .8, up = ny * .5 + .5; let r = (this.amb[0] + this.sky[0] * up) * ao, gg = (this.amb[1] + this.sky[1] * up) * ao, b = (this.amb[2] + this.sky[2] * up) * ao;
        for (let k = 0; k < this.lamps.length; k++) {
          const l = this.lamps[k], dx = l.x - x, dy = l.y - y, dz = l.z - z, q = dx * dx + dy * dy + dz * dz; if (q > l.r * l.r) continue; const d = Math.sqrt(q) || .01, nd = (dx * nx + dy * ny + dz * nz) / d, w = nd * .85 + .15; if (w <= 0) continue;
          const f = 1 - q / (l.r * l.r), e = w * f * f * 3 / (1 + q * .12); if (e < .004) continue; if (this.ray(x, y, z, dx / d, dy / d, dz / d, d - .1, near[k], true)) continue; const v = e * (.4 + .6 * ao); r += l.c[0] * v; gg += l.c[1] * v; b += l.c[2] * v
        }
        L[i * 3] = r; L[i * 3 + 1] = gg; L[i * 3 + 2] = b;
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3)); g.setAttribute('aLight', new THREE.BufferAttribute(L, 3));
      // köşeler ortak, üçgenler 14 m'lik bölgelere ayrılır: kamera görmediği bölgeyi çizmez
      const cells = new Map(), I = A.i, P = A.p; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, k = Math.floor((P[a] + P[b] + P[c]) / 42) * 512 + Math.floor((P[a + 2] + P[b + 2] + P[c + 2]) / 42); let q = cells.get(k); if (!q) cells.set(k, q = []); q.push(I[i], I[i + 1], I[i + 2]) }
      const big = [], add = (idx, cull) => { const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(idx); const B = new THREE.Box3(), V = new THREE.Vector3(); for (const i of idx) B.expandByPoint(V.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); q.boundingBox = B; q.boundingSphere = B.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(q, MATS[mat]); m.userData.lod = levels(q); m.frustumCulled = cull; m.matrixAutoUpdate = false; this.group.add(m) };
      for (const q of cells.values()) q.length < 900 ? big.push(...q) : add(q, true); if (big.length) add(big, true);
    }
    // lamba haleleri
    const gt = glowTex(); for (const [x, y, z, c, s] of this.glows) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .55, fog: false })); sp.position.set(x, y, z); sp.scale.setScalar(s * 2.6); this.group.add(sp) }
    this.acc = {}; this.navBuild(); for (const f of this.late || []) f();
  }
  // karakter ışığı: ortam + baskın yönlü ışık
  light(x, y, z, out) {
    let r = this.amb[0] + this.sky[0] * .6, g = this.amb[1] + this.sky[1] * .6, b = this.amb[2] + this.sky[2] * .6, X = 0, Y = .001, Z = 0, R = 0, Gg = 0, B = 0;
    for (let k = 0; k < this.lamps.length; k++) { const l = this.lamps[k], dx = l.x - x, dy = l.y - y, dz = l.z - z, q = dx * dx + dy * dy + dz * dz; if (q > l.r * l.r) continue; const d = Math.sqrt(q) || .01, f = 1 - q / (l.r * l.r), e = f * f * 3 / (1 + q * .12); if (this.ray(x, y, z, dx / d, dy / d, dz / d, d - .1, this.near[k], true)) continue; R += l.c[0] * e; Gg += l.c[1] * e; B += l.c[2] * e; const w = e * (l.c[0] + l.c[1] + l.c[2]); X += dx / d * w; Y += dy / d * w; Z += dz / d * w }
    const l = Math.hypot(X, Y, Z); out.amb.setRGB(r + R * .22, g + Gg * .22, b + B * .22); out.col.setRGB(R * .55, Gg * .55, B * .55); out.dir.set(X / l, Y / l, Z / l); return out;
  }
  /* --- yol bulma --- */
  navBuild() {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const [a, b, c, d] = this.bounds; x0 = a; x1 = b; z0 = c; z1 = d; const S = .5; this.nx = Math.ceil((x1 - x0) / S); this.nz = Math.ceil((z1 - z0) / S); this.x0 = x0; this.z0 = z0; this.nav = new Uint8Array(this.nx * this.nz); this.navRe();
  }
  navRe() {
    this.nav.fill(0); const R = .36; for (const s of this.solids) { if (s.off || s.y0 > 1.7 || s.y1 < .3) continue; for (let i = Math.max(0, Math.ceil((s.x0 - R - this.x0) / .5 - .5)); i < this.nx && this.x0 + (i + .5) * .5 < s.x1 + R; i++) for (let j = Math.max(0, Math.ceil((s.z0 - R - this.z0) / .5 - .5)); j < this.nz && this.z0 + (j + .5) * .5 < s.z1 + R; j++) this.nav[j * this.nx + i] = 1 }
  }
  cell(x, z) { const i = Math.floor((x - this.x0) / .5), j = Math.floor((z - this.z0) / .5); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i }
  free(x, z) { const c = this.cell(x, z); return c >= 0 && !this.nav[c] }
  near1(x, z) { let c = this.cell(x, z); if (c >= 0 && !this.nav[c]) return c; for (let r = 1; r < 7; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; c = this.cell(x + a * .5, z + b * .5); if (c >= 0 && !this.nav[c]) return c } return -1 }
  walk(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .22); for (let i = 1; i < n; i++) if (!this.free(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false; return true }
  path(ax, az, bx, bz) {
    const s = this.near1(ax, az), e = this.near1(bx, bz); if (s < 0 || e < 0) return null; const nx = this.nx, N = this.nav.length;
    if (!this.gs || this.gs.length !== N) { this.gs = new Float32Array(N); this.from = new Int32Array(N); this.st = new Uint32Array(N); this.tick = 0 } const T = ++this.tick, gs = this.gs, from = this.from, st = this.st;
    const ex = e % nx, ez = e / nx | 0, h = c => { const dx = Math.abs(c % nx - ex), dz = Math.abs((c / nx | 0) - ez); return Math.max(dx, dz) + .414 * Math.min(dx, dz) };
    const H = [], F = []; const push = (c, f) => { let i = H.length; H.push(c); F.push(f); while (i) { const p = (i - 1) >> 1; if (F[p] <= f) break; H[i] = H[p]; F[i] = F[p]; i = p } H[i] = c; F[i] = f };
    const pop = () => { const r = H[0], c = H.pop(), f = F.pop(); const n = H.length; if (n) { let i = 0; for (; ;) { let k = 2 * i + 1; if (k >= n) break; if (k + 1 < n && F[k + 1] < F[k]) k++; if (F[k] >= f) break; H[i] = H[k]; F[i] = F[k]; i = k } H[i] = c; F[i] = f } return r };
    gs[s] = 0; st[s] = T; from[s] = -1; push(s, h(s)); let ok = false, it = 0;
    while (H.length && it++ < 30000) {
      const c = pop(); if (c === e) { ok = true; break } const cx = c % nx, cz = c / nx | 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const X = cx + a, Z = cz + b; if (X < 0 || Z < 0 || X >= nx || Z >= this.nz) continue; const k = Z * nx + X; if (this.nav[k] || (a && b && (this.nav[cz * nx + X] || this.nav[Z * nx + cx]))) continue; const g = gs[c] + (a && b ? 1.414 : 1); if (st[k] === T && gs[k] <= g) continue; st[k] = T; gs[k] = g; from[k] = c; push(k, g + h(k)) }
    }
    if (!ok) return null; const P = []; for (let c = e; c !== -1; c = from[c]) P.push([this.x0 + (c % nx + .5) * .5, this.z0 + ((c / nx | 0) + .5) * .5]); P.reverse();
    const out = [P[0]]; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 40); while (j > i + 1 && !this.walk(P[i][0], P[i][1], P[j][0], P[j][1])) j--; out.push(P[j]); i = j } return out;
  }
  // eksen ayrık hareket (oyuncu)
  move(p, r, h, dx, dy, dz) {
    const hit = (x, y, z) => { for (const s of this.solids) if (!s.off && x + r > s.x0 && x - r < s.x1 && z + r > s.z0 && z - r < s.z1 && y + h > s.y0 && y < s.y1 - .001) return s; return null }; let g = false, s;
    for (const [ax, dl] of [['x', dx], ['z', dz]]) {
      if (!dl) continue; const o = p[ax]; p[ax] += dl; s = hit(p.x, p.y, p.z);
      if (s) { const st = s.y1 - p.y; if (st > 0 && st < .42 && !hit(p.x, s.y1, p.z)) p.y = s.y1; else p[ax] = o }
    }
    p.y += dy; s = hit(p.x, p.y, p.z); if (s) { if (dy <= 0) { p.y = s.y1; g = true } else p.y = s.y0 - h - .001; }
    if (p.y <= 0) { p.y = 0; g = true } return { ground: g, blocked: !!s && dy > 0 };
  }
  dispose() { this.group.traverse(o => { if (o.isMesh && !o.userData.keep) { o.geometry.dispose(); o.userData.lod?.forEach(g => g.dispose()) } }) }
}
let _gt; export function glowTex() { if (_gt) return _gt; const c = cv(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.12, 'rgba(255,255,255,.55)'); q.addColorStop(.4, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128) }); return _gt = tex(c) }

/* ---------- İstanbul gecesi ---------- */
export function skyDome(kind) {
  const W = 4096, H = 1024, HZ = 800, c = cv(W, H, g => {
    const q = g.createLinearGradient(0, 0, 0, HZ); q.addColorStop(0, '#060a14'); q.addColorStop(.6, '#101a2c'); q.addColorStop(.9, kind === 'dawn' ? '#5b3038' : '#2a2c3c'); q.addColorStop(1, kind === 'dawn' ? '#b4684a' : '#4a3a3a'); g.fillStyle = q; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 700; i++) { g.globalAlpha = rnd() * .7; g.fillStyle = '#dfe8ff'; g.fillRect(rnd() * W, rnd() * 520, 2, 2) } g.globalAlpha = 1;
    const mx = 2650, my = 330; let m = g.createRadialGradient(mx, my, 20, mx, my, 260); m.addColorStop(0, 'rgba(210,220,240,.5)'); m.addColorStop(1, 'rgba(210,220,240,0)'); g.fillStyle = m; g.fillRect(mx - 260, my - 260, 520, 520); g.fillStyle = '#e9ecf0'; g.beginPath(); g.arc(mx, my, 34, 0, 7); g.fill(); g.fillStyle = '#c4cad4'; g.beginPath(); g.arc(mx - 9, my - 5, 9, 0, 7); g.arc(mx + 12, my + 10, 6, 0, 7); g.fill();
    blotch(g, W, 640, 60, '#1b2436', .55, 100, 330);
    const hill = (base, amp, col, win, dens) => { const y = x => base - amp * (.5 + .3 * Math.sin(x * Math.PI * 2 / W * 3 + base) + .2 * Math.sin(x * Math.PI * 2 / W * 7 + amp)); g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 16) { const s = Math.floor(rnd() * 3) * 7; g.lineTo(x, y(x) - s); g.lineTo(x + 16, y(x) - s) } g.lineTo(W, H); g.fill(); for (let i = 0; i < dens; i++) { const x = rnd() * W, yy = y(x) + rnd() * (HZ - y(x)) + 4; g.globalAlpha = rr(.25, 1); g.fillStyle = win[rnd() * win.length | 0]; g.fillRect(x, yy, 3, 3) } g.globalAlpha = 1; return y };
    hill(HZ, 90, '#141b2a', ['#ffcf8a', '#ffb469', '#ffe9c4', '#9fc4ff'], 900);
    const mosque = (x, y, s) => { g.fillStyle = '#0b1019'; const dome = (a, b, r) => { g.beginPath(); g.arc(a, b, r, Math.PI, 0); g.fill() }; g.fillRect(x - 60 * s, y - 40 * s, 120 * s, 90 * s); dome(x, y - 38 * s, 46 * s); dome(x - 46 * s, y - 28 * s, 22 * s); dome(x + 46 * s, y - 28 * s, 22 * s); g.fillRect(x - 1.5, y - 100 * s, 3, 20 * s); for (const o of [-92, -70, 70, 92]) { const h = Math.abs(o) > 80 ? 120 : 145; g.fillRect(x + o * s - 3 * s, y - h * s, 6 * s, (h + 50) * s); g.fillRect(x + o * s - 6 * s, y - h * .72 * s, 12 * s, 4 * s); g.beginPath(); g.moveTo(x + o * s - 4 * s, y - h * s); g.lineTo(x + o * s, y - (h + 28) * s); g.lineTo(x + o * s + 4 * s, y - h * s); g.fill(); g.fillStyle = '#ffd796'; g.fillRect(x + o * s - 6 * s, y - h * .72 * s - 2, 12 * s, 2); g.fillStyle = '#0b1019' } const u = g.createRadialGradient(x, y, 5, x, y, 130 * s); u.addColorStop(0, 'rgba(255,190,110,.22)'); u.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = u; g.fillRect(x - 140 * s, y - 140 * s, 280 * s, 200 * s) };
    mosque(1040, 730, 1.15); mosque(3350, 745, .8); mosque(300, 748, .7);
    // köprü
    g.strokeStyle = '#59667e'; const B = 742, X0 = 1700, X1 = 2420; g.lineWidth = 5; g.beginPath(); g.moveTo(X0 - 220, B + 6); g.lineTo(X1 + 220, B + 6); g.stroke(); g.lineWidth = 9; for (const x of [X0, X1]) { g.beginPath(); g.moveTo(x, B + 50); g.lineTo(x, B - 150); g.stroke() } g.lineWidth = 2; g.beginPath(); g.moveTo(X0 - 220, B); g.lineTo(X0, B - 148); g.quadraticCurveTo((X0 + X1) / 2, B + 136, X1, B - 148); g.lineTo(X1 + 220, B); g.stroke();
    for (let i = 0; i <= 60; i++) { const t = i / 60, x = X0 + (X1 - X0) * t, y = (1 - t) * (1 - t) * (B - 148) + 2 * t * (1 - t) * (B + 136) + t * t * (B - 148); g.fillStyle = '#ff5a68'; g.fillRect(x - 1.5, y - 1.5, 4, 4); g.globalAlpha = .35; g.fillStyle = '#8290a8'; g.fillRect(x, y, 1, B - y); g.globalAlpha = 1; g.fillStyle = '#ffe2a8'; g.fillRect(x, B + 1, 4, 3) }
    hill(HZ + 6, 42, '#0a0e17', ['#ffcf8a', '#ffa552', '#ffe9c4'], 500);
    const s = g.createLinearGradient(0, HZ, 0, H); s.addColorStop(0, '#1a2233'); s.addColorStop(1, '#070a11'); g.fillStyle = s; g.fillRect(0, HZ, W, H - HZ); for (let i = 0; i < 260; i++) { g.globalAlpha = rnd() * .3; g.fillStyle = rnd() < .75 ? '#ffc37a' : '#ff5a68'; const x = rnd() * W; g.fillRect(x, HZ + 2, 3, rr(10, 90)) } g.globalAlpha = 1
  });
  const t = tex(c); const R = 180, geo = new THREE.CylinderGeometry(R, R, R * 2 * Math.PI * H / W, 48, 1, true); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); m.scale.x = -1; const TH = R * 2 * Math.PI * H / W; m.position.y = TH / 2 - TH * (H - HZ) / H; m.renderOrder = -10; m.frustumCulled = false; const g = new THREE.Group(); g.add(m);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(R * 1.01, 48), new THREE.MeshBasicMaterial({ color: 0x060a14, fog: false, depthWrite: false })); cap.rotation.x = Math.PI / 2; cap.position.y = m.position.y + TH / 2; cap.renderOrder = -10; cap.frustumCulled = false; g.add(cap); return g;
}
