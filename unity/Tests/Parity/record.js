// Web oyununda sabit tuş dizilerini oynatıp Kai'nin ve düşmanların durumunu kare kare kaydeder.
const {chromium} = require('playwright'), fs = require('fs'), path = require('path');
const F = 240; // zemin
const SCENES = [
 {name: 'yürüme, dönme', room: 'o_yatak', x: 420, y: F, script: [['R', 40], ['L', 30], ['', 20], ['R', 5]]},
 {name: 'koşu, ani dönüş, koşarak zıplama', room: 'o_yatak', x: 400, y: F, script: [['R+run', 40], ['L+run', 30], ['L+run+jump', 40], ['', 20]]},
 {name: 'kısa ve uzun zıplama', room: 'o_yatak', x: 420, y: F, script: [['jump', 4], ['', 50], ['jump', 50], ['', 10], ['R', 6], ['R+jump', 50]]},
 {name: 'çömelme, kayma', room: 'o_yatak', x: 400, y: F, script: [['D', 20], ['R+D', 20], ['', 5], ['R+run', 20], ['R+run+D', 40], ['', 10]]},
 {name: 'kaçış, takla, blok', room: 'o_yatak', x: 480, y: F, script: [['dodge', 3], ['', 40], ['D', 3], ['D+dodge', 3], ['', 40], ['block', 30], ['R+block', 20], ['', 10]]},
 {name: 'yumruk zinciri, ağır, tekmeler', room: 'o_yatak', x: 420, y: F, script: [['light', 2], ['', 10], ['light', 2], ['', 12], ['light', 2], ['', 40], ['heavy', 2], ['', 40], ['kick', 2], ['', 14], ['kick', 2], ['', 40], ['U+heavy', 2], ['', 40], ['D+kick', 2], ['', 40], ['U+kick', 2], ['', 40]]},
 {name: 'yüklemeli yumruk, yere vuruş, hava saldırıları', room: 'o_yatak', x: 420, y: F, script: [['heavy', 40], ['', 50], ['D+heavy', 2], ['', 70], ['jump', 12], ['jump+light', 2], ['jump', 8], ['light', 2], ['', 40], ['jump', 14], ['kick', 2], ['', 40], ['spec', 2], ['', 40]]},
 {name: 'avlu: basamak, kenar, tırmanış', room: 'o_dis', x: 300, y: F, script: [['R', 60], ['R+jump', 30], ['R', 30], ['R+run', 60], ['R+run+jump', 30], ['R+run', 80], ['U', 30], ['R', 40]]},
 {name: 'kütüphane: merdiven, platformlar', room: 'o_kutup', x: 60, y: 240, script: [['R', 50], ['R+jump', 40], ['R+run', 60], ['R+run+jump', 40], ['R', 60], ['U', 40], ['L+jump', 40], ['L', 60], ['D', 40]]},
 {name: 'çan kulesi', room: 'o_kule', x: 300, y: 200, script: [['', 40], ['U', 60], ['R', 40], ['R+jump', 40], ['U', 60], ['L', 60], ['L+jump', 40], ['D', 60]]},
 {name: 'duvardan zıplama, çift zıplama, hava kaçışı', room: 'o_dis', x: 110, y: F, skills: ['g_wj', 'g_dj', 'g_ad'], script: [['L', 30], ['L+jump', 30], ['L', 2], ['L+jump', 14], ['R', 4], ['R+jump', 20], ['R', 3], ['R+dodge', 3], ['R', 60]]},
 {name: 'düşmana kombo', room: 'o_yatak', x: 420, y: F, foes: [['grunt', 446, F, 200]], script: [['light', 2], ['', 12], ['light', 2], ['', 12], ['light', 2], ['', 90]]},
 {name: 'havaya kaldırma ve devam', room: 'o_yatak', x: 420, y: F, foes: [['mb_tie', 700, F, 400], ['fast', 446, F, 200]], script: [['U+heavy', 2], ['', 26], ['jump', 10], ['jump+light', 2], ['', 60]]},
 {name: 'düşman saldırısı isabet eder', room: 'o_yatak', x: 420, y: F, foes: [['grunt', 500, F, 10]], script: [['', 160]]},
 {name: 'blok ve savunma', room: 'o_yatak', x: 420, y: F, foes: [['grunt', 460, F, 5]], script: [['R', 2], ['', 6], ['block', 120], ['', 40]]},
 {name: 'okçu', room: 'o_yatak', x: 420, y: F, foes: [['archer', 580, F, 5]], script: [['R', 1], ['', 150]]},
];
(async () => { const b = await chromium.launch(); const only = process.argv[3];
 const list = SCENES.filter(s => !only || s.name.includes(only)), out = new Array(list.length); let next = 0;
 await Promise.all([0, 1, 2].map(async () => { const p = await b.newPage({viewport: {width: 640, height: 360}}); await p.goto('file://' + path.resolve(__dirname, '../../../index.html') + '?dev=1&view=640'); await p.waitForTimeout(1200);
  await p.evaluate(() => { document.getElementById('warpPanel').close(); startGame(false); testMapOpen = true; Math.random = () => .99; });
  while (next < list.length) { const i = next++, s = Object.assign({skills: [], foes: []}, list[i]);
   s.trace = await p.evaluate(s => { G.done = {}; G.slain = {}; G.sk = {}; for (const k of s.skills) G.sk[k] = 1; for (const a in keys) keys[a] = false; for (const a in pressed) delete pressed[a]; G.dlg = null; G.scene = 'play'; G.trans = null; G.hs = 0; G.slow = 0; G.t = 1000; G.mode = 'story'; Combo.reset(); Defense.exposed = 0;
     P = newPlayer(s.x, s.y); P.style = 20; World.enter(s.room); Object.assign(P, {x: s.x, y: s.y, prevY: s.y, prevHead: s.y - 38, safeX: s.x, safeY: s.y, inv: 0, vy: 0, st: 'free', lad: null, qi: 100, face: 1}); FIN.can = () => false;
     E = s.foes.map((f, i) => { const e = mkEnemy(f[0], f[1], 'T' + i, f[2]); e.st = 'chase'; e._pi = 1; e.home = f[1]; e.cd = f[3]; return e; }); const tr = [], r = v => Math.round(v * 1e6) / 1e6;
     for (const [k, n] of s.script) { const on = k.split('+').filter(Boolean); for (const a in keys) if (!on.includes(a)) keys[a] = false; for (const a of on) { if (!keys[a]) pressed[a] = true; keys[a] = true; }
      for (let q = 0; q < n; q++) { G.scene = 'play'; G.dlg = null; step(); for (const a in pressed) delete pressed[a]; tr.push([r(P.x), r(P.y), P.st, r(P.hp), E.map(e => [r(e.x), r(e.y), r(e.hp), e.st]), P.mv]); } } return tr; }, s); out[i] = s; } await p.close(); }));
 fs.writeFileSync(process.argv[2], JSON.stringify(out)); console.log(out.length + ' sahne kaydedildi'); await b.close(); })();
