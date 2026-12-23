// Web oyunundan (../index.html) Unity projesine veri, görsel ve ses aktarır.
// Kullanım:  node unity/Tools/export.js [rooms|sprites|sounds|all]
// Gereken: Playwright + Chromium. Çıktı: unity/Assets/Resources/{Data,Rooms,Sprites,Audio}
const {chromium} = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'Assets/Resources'), GAME = path.resolve(ROOT, '../index.html');
const what = process.argv[2] || 'all';
// Aktarılacak odalar: açılış bölgesi. Yeni bölge eklemek için listeyi genişlet.
const ROOMS_OUT = ['o_giris','o_dis','o_sinif','o_egitim','o_kutup','school','o_yatak','o_gecit','o_kule','o_salon','o_ogretmen','o_meydan','o_gizli','o_gizligecit','o_kanal'];
const MOVES_OUT = ['l1_20','l2_20','l3_20','hv_20','hv2_20','up_20','tm_k1','tm_k2','sp_20','fin_20','counter20','run_p','knee','slam','low','hk','slide','a_l1','a_l2','a_l3','a_up','a_hv','a_kk','a_fly','hpunch','hkick','ki','risingKnee','breakingPalm'];
const save = (f, d) => { const p = path.join(OUT, f); fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, d); };
const png = u => Buffer.from(u.split(',')[1], 'base64');

async function open(browser) {
  const p = await browser.newPage({viewport: {width: 1280, height: 720}});
  p.on('pageerror', e => { console.error('SAYFA HATASI', e.message); process.exitCode = 1; });
  await p.addInitScript(() => localStorage.setItem('sf_lang', 'tr'));
  await p.goto('file://' + GAME + '?dev=1&view=640'); await p.waitForTimeout(1500);
  await p.evaluate(() => {
    document.getElementById('warpPanel').close(); startGame(false); G.dlg = null; testMapOpen = true;
    window.cv0 = (x, y) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false; g.clearRect(0, 0, 400, 400); g.setTransform(1, 0, 0, 1, x, y); };
    window.mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
    // Kareleri kırpıp tek atlasa dizer. ax,ay: çapanın (ayak noktası) kırpılmış kare içindeki yeri.
    window.packer = width => { const fr = []; return {
      add(c, ax, ay) { const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 3) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 0; }
        const s = mk(x1 - x0 + 1, y1 - y0 + 1); s.getContext('2d').drawImage(c, -x0, -y0); fr.push({c: s, w: s.width, h: s.height, ax: ax - x0, ay: ay - y0}); return fr.length - 1; },
      done() { const o = fr.map((f, i) => i).sort((a, b) => fr[b].h - fr[a].h); let x = 1, y = 1, row = 0;
        for (const i of o) { const f = fr[i]; if (x + f.w + 1 > width) { x = 1; y += row + 1; row = 0; } f.x = x; f.y = y; x += f.w + 1; row = Math.max(row, f.h); }
        const A = mk(width, y + row + 1), q = A.getContext('2d'); for (const f of fr) q.drawImage(f.c, f.x, f.y);
        return {png: A.toDataURL(), width: A.width, height: A.height, frames: fr.map(({x, y, w, h, ax, ay}) => ({x, y, w, h, ax, ay}))}; } }; };
  });
  return p;
}

async function rooms(browser) {
  // odalar birbirinden bağımsız: üç sayfada paralel
  const out = {}, queue = ROOMS_OUT.slice();
  await Promise.all([0, 1, 2].map(async () => { const p = await open(browser);
    for (let id; (id = queue.shift());) {
      await p.evaluate(id => { G.done = {}; World.enter(id); G.dlg = null; G.scene = 'play'; }, id);
      for (let i = 0; i < 6; i++) { await p.evaluate(() => render()); await p.waitForTimeout(120); }
      out[id] = await p.evaluate(({id, all}) => {
        const K = 2, PD = 48, w = LEN, h = RH - ROY; // PD: oda dışındaki taş dolgu payı (SceneView.Pad ile aynı)
        const bake = (fn, cull = true) => { const c = mk((w + 2 * PD) * K, (h + 2 * PD) * K), q = c.getContext('2d'); q.imageSmoothingEnabled = false;
          const x0 = Math.min(0, (w - W) / 2), y0 = ROY + Math.min(0, (h - H) / 2); // ekrandan küçük oda ortalanır, çevresi taşla dolar
          for (let y = y0; y < RH; y += H) for (let x = x0; x < w; x += W) { cam.x = x; cam.y = y; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cv.width, cv.height);
            g.setTransform(S, 0, 0, S, -x * S, -y * S); g.save(); fn(); g.restore(); q.drawImage(cv, 0, 0, W * S, H * S, (x + PD) * K, (y - ROY + PD) * K, W * K, H * K); } return c; };
        const world = () => { BackWall.draw(); schoolYard.skyline(); drawTiles(); Props.draw(); schoolYard.bamboo(); schoolYard.details(); schoolYard.edge(); };
        const dyn = [...BRKS.map(b => ({...b, t: 'brk'})), ...GATES.map(b => ({...b, t: 'gate'})), ...VEILS.map(b => ({...b, t: 'veil'})), ...(World.FW || []).map(b => ({...b, t: 'fake'}))];
        const closed = bake(world); for (const d of dyn) G.done[d.id] = 1; World.rebuild(); BackWall.id = null; const opened = bake(world);
        const base = RECTS.map(r => ({x1: r.x1, y1: r.y1, x2: r.x2, y2: r.y2})), P2 = packer(1024), M = 6;
        const blocks = dyn.map(d => { const x = d.x1 - M, y = d.y1 - M, c = mk((d.x2 - d.x1 + 2 * M) * K, (d.y2 - d.y1 + 2 * M) * K); c.getContext('2d').drawImage(closed, -(x + PD) * K, -(y - ROY + PD) * K);
          return {id: d.id, type: d.t, kind: d.kind || d.type || '', x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, frame: P2.add(c, -x * K, -(y - ROY) * K)}; });
        G.done = {}; World.rebuild(); const objs = OBJS.slice();
        const one = (o, done) => { OBJS = [o]; if (done) { G.done[o.id] = 1; if (o.k === 'V') for (const q of GATES) G.done[q.id] = 1; } const sx = o.x - 48, sy = o.y - 88; cam.x = sx; cam.y = sy; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(S, 0, 0, S, -sx * S, -sy * S); g.save(); try { drawObjs(); } catch (e) { console.error(String(e)); } g.restore();
          const c = mk(96 * K, 104 * K); c.getContext('2d').drawImage(cv, 0, 0, 96 * S, 104 * S, 0, 0, 96 * K, 104 * K); OBJS = objs; G.done = {}; return P2.add(c, 48 * K, 88 * K); };
        const ob = objs.map(o => ({id: o.id, k: o.k, i: o.i, x: o.x, y: o.y, frame: one(o, false), frameDone: one(o, true),
          text: o.k === 'S' ? String((ROOM.scrolls || [])[o.i] || '') : o.k === 'T' ? ((ROOM.lore || [])[o.i] || []).map(l => l.join(': ')).join('\n') : '',
          mp: o.k === 'C' ? (((ROOM.chests || [])[o.i] || {mp: 5}).mp || 0) : o.k === 'O' ? ((ROOM.orbs || [])[o.i] || 3) : o.k === 'J' ? 6 : o.k === 'S' ? 2 : 0}));
        cam.x = Math.max(0, Math.min(w - W, w / 2 - W / 2)); cam.y = Math.max(ROY, RH - H); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(S, 0, 0, S, 0, 0); g.save(); try { Parallax.bg(); } catch (e) {} g.restore(); const bg = cv.toDataURL();
        let dark = Atmos.dark[ROOM.theme] != null ? Atmos.dark[ROOM.theme] : .55; if (BackWall.c) dark = Math.min(dark, .5); else if (TS32_ROOM[id]) dark = Math.min(dark, .54);
        World.enter(id); OBJS.length || 0;
        const pack = P2.done();
        return {png: opened.toDataURL(), bg, px: pack.png, data: {id, name: ROOM.n, theme: ROOM.theme || '', w: LEN, top: ROY, bottom: RH, dark, tint: (sceneLight.grades || {})[ROOM.theme] || '#e2dee6', rects: base,
          plats: PLATS.map(q => ({x: q.x, y: q.y, w: q.w})), ladders: LADDERS.map(l => ({x: l.x, y1: l.y1, y2: l.y2, rope: l.rope ? 1 : 0})), spikes: SPIKES.map(({x1, y1, x2, y2}) => ({x1, y1, x2, y2})), water: WATER.map(({x1, y1, x2, y2}) => ({x1, y1, x2, y2})),
          doors: DOORS.map(d => { const L = (ROOM.links || {})[d.id], ow = ONEWAY[d.id]; return {id: d.id, side: d.side, x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, to: L && all.includes(L[0]) ? L[0] : '', toDoor: L ? L[1] : d.id, need: L && L[3] || ''}; }),
          objs: ob, blocks, spawns: SPAWNS.map(s => ({type: s[0], x: s[1], y: s[2]})), arenas: (Arena.list || []).map(a => ({id: a.id, x1: a.x1, x2: a.x2, y1: a.y1, y2: a.y2, waves: (a.waves || []).map(q => ({types: [...q].map(ch => ENEMY_CH[ch])})), mb: a.mb || ''})), sheet: pack.frames}};
      }, {id, all: ROOMS_OUT});
    } await p.close(); }));
  const p = await open(browser);
  const extra = await p.evaluate(({MO, RO}) => { const num = v => typeof v === 'number' ? v : v ? 1 : 0;
    const moves = MO.filter(k => MOVES[k]).map(k => { const m = MOVES[k], yr = m.yr || [0, 0], o = {id: k, name: m.n || k, tag: m.tag || '', kind: m.kind || '', sfx: m.sfx || 'punch', y1: yr[0], y2: yr[1]};
      for (const f of ['dmg','su','ac','rc','rng','kb','lift','stun','hs','qi','mv','aoe','multi','cost','lastKb','lastLift','wall','gb','ab','trip','spike','launch','slam','air','otg','both','charged','proj']) o[f] = num(m[f]); o.kick = KICKS.test(m.kind) ? 1 : 0; return o; });
    const types = new Set(); for (const id of RO) { World.enter(id); for (const s of SPAWNS) types.add(s[0]); for (const a of Arena.list || []) { for (const q of a.waves || []) for (const c of q) types.add(ENEMY_CH[c]); if (a.mb) types.add(a.mb); } }
    const enemies = [...types].filter(t => ET[t]).map(t => { const d = ET[t], o = {id: t, name: d.n || t, pr: d.pr || 'recoil', projKind: d.proj || 'arrow', s: d.s || 1};
      for (const f of ['hp','spd','rng','hitR','dmg','tele','act','rec','cd','mp','armor','lunge','retreat','ranged','guard','shield','wave','fly','dummy','mb','unb']) o[f] = num(d[f]); return o; });
    return {moves, enemies}; }, {MO: MOVES_OUT, RO: ROOMS_OUT});
  await p.close();
  for (const id of ROOMS_OUT) { const r = out[id]; save(`Rooms/${id}.png`, png(r.png)); save(`Rooms/${id}_bg.png`, png(r.bg)); save(`Rooms/${id}_x.png`, png(r.px)); }
  save('Data/game.json', JSON.stringify({start: 'o_giris', rooms: ROOMS_OUT.map(id => out[id].data), moves: extra.moves, enemies: extra.enemies}));
  console.log('oda', ROOMS_OUT.length, 'hamle', extra.moves.length, 'düşman', extra.enemies.map(e => e.id).join(' '));
}

async function sprites(browser) {
  const types = JSON.parse(fs.readFileSync(path.join(OUT, 'Data/game.json'))).enemies.map(e => e.id);
  const kai = async () => { const p = await open(browser); const r = await p.evaluate(MO => {
    World.enter('o_giris'); G.scene = 'play'; E = []; P.style = 20; P.inv = 0; const A = packer(2048), clips = [], CW = 200, CH = 170, AX = 90, AY = 120, c = mk(CW, CH), q = c.getContext('2d', {willReadFrequently: true}), GX = P.x, GY0 = P.y;
    const K = keys, clear = () => { for (const a in K) K[a] = false; };
    // her kare: durum -> poz -> iskelet; oyundaki yumuşatma (p.sm) da çalışır
    const shot = o => { G.t++; P.t++; if (o.before) o.before(); q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, CW, CH); q.imageSmoothingEnabled = false; cv0(AX - Math.round(P.x), AY - Math.round(P.y));
      try { if (P.st === 'ladder') drawKai(); else { const a = Anim.kai(P), gy = o.gy != null ? o.gy : P.y; drawFighter({x: P.x, y: P.y + (a.ks ? a.ks.ly : 0), face: 1, sx: a.ks ? Math.cos(a.ks.turn * Math.PI) : 1, akA: a.ks ? a.ks.A : null, pose: a.pose, kind: a.kind, aph: a.aph, ak: a.ak, inAir: !P.on && !a.ks, t: P.t, dt: P.stT, pal: PAL.kai, form: 0, kit: 'kai', flash: 0, si: 20, psi: 20, swk: 0, hand: HANDS[20], recoil: P.blockHit, rot: (o.rot || 0) + (a.ks ? a.ks.rot : 0), vx: o.vx || 0, vy: P.vy, land: P.land, ladderExit: 0, gy, sm: P.sm}); } } finally { q.drawImage(cv, 0, 0, CW, CH, 0, 0, CW, CH); } };
    const reset = () => { clear(); Object.assign(P, {x: GX, y: GY0, st: 'free', stT: 0, mv: null, on: true, face: 1, vx: 0, vy: 0, running: false, crouch: false, wall: 0, wallRunT: 0, land: 0, anTurn: 0, anLand: 0, anImp: 0, parryAnim: 0, blockHit: 0, sub: 0, dodgeDir: 1, slamLanded: false, sm: {}, t: 0, inv: 0, swFlash: 0, coil: 0}); WPH = 0; RPH = 0; for (let i = 0; i < 24; i++) shot({}); };
    // keep: warm kareden sonra her "every" karede bir yakala; key: o karenin anahtar değeri
    const clip = (name, n, every, set, opt = {}) => { reset(); const f = [], k = []; const warm = opt.warm || 0; for (let i = -warm; i < n; i++) { const o = set(i) || {}; shot(o); if (i >= 0 && i % every === 0) { f.push(A.add(c, AX, AY)); k.push(o.key != null ? o.key : i); } } clips.push({name, loop: opt.loop ? 1 : 0, frames: f, keys: k}); };
    clip('idle', 90, 6, i => ({key: i}), {loop: 1, warm: 90});
    clip('walk', 24, 2, i => { K.R = true; P.x += 1.5; WPH = ((i % 24) + 24) % 24 / 24; return {vx: 1.5, key: ((i % 24) + 24) % 24 / 24}; }, {loop: 1, warm: 48});
    clip('run', 15, 1, i => { K.R = true; P.running = true; P.rs = 3.3; P.x += 3.3; RPH = ((i % 15) + 15) % 15 / 15; return {vx: 3.3, key: ((i % 15) + 15) % 15 / 15}; }, {loop: 1, warm: 45});
    clip('crouch', 90, 9, i => { P.crouch = true; return {}; }, {loop: 1, warm: 20});
    clip('cwalk', 28, 2, i => { P.crouch = true; K.R = true; P.x += .9; return {vx: .9}; }, {loop: 1, warm: 28});
    { let vy = -8.4; clip('jump', 40, 2, i => { P.on = false; P.vy = vy; P.y += vy; const key = vy; vy = Math.min(11, vy + (vy > 0 ? .58 : .5) * (Math.abs(vy) < 1.3 ? .55 : 1)); return {gy: GY0 + 40, key}; }); }
    clip('land', 9, 1, i => { P.land = 8 - i; P.anLand = Math.max(0, 7 - i); P.anLandK = .7; return {}; });
    clip('wall', 24, 3, i => { P.on = false; P.wall = 1; P.vy = 1.3; P.y += 1.3; return {gy: GY0 + 200}; }, {loop: 1, warm: 12});
    clip('ledge', 48, 4, i => { P.on = false; P.st = 'ledge'; P.stT = i; return {gy: GY0 + 80}; });
    clip('climb', 16, 1, i => { P.on = false; P.st = 'climb'; P.cK = i / 16; return {gy: GY0 + 80, key: i / 16}; });
    clip('vault', 16, 1, i => { P.st = 'vault'; P.cK = i / 16; return {gy: GY0 + 20, key: i / 16}; });
    clip('ladder', 24, 2, i => { P.on = false; P.st = 'ladder'; P.lad = {x: P.x, y1: -9999, y2: 9999}; P.lsl = 0; P.y = i + 24 * 20; return {key: i}; }, {loop: 1});
    clip('ladderslide', 12, 3, i => { P.on = false; P.st = 'ladder'; P.lad = {x: P.x, y1: -9999, y2: 9999}; P.lsl = 1; return {}; }, {loop: 1}); P.lsl = 0;
    clip('slide', 24, 2, i => { P.st = 'slide'; P.stT = 24 - i; P.x += 4; return {vx: 4}; });
    clip('dodge', 14, 1, i => { P.st = 'dodge'; P.dk = 'step'; P.dur = 13; P.stT = 13 - i; P.dodgeDir = -1; P.x -= 4; return {vx: -4}; });
    clip('roll', 18, 1, i => { P.st = 'dodge'; P.dk = 'roll'; P.dur = 18; P.stT = 18 - i; P.x += 4; return {vx: 4, rot: (i / 18) * 6.283}; });
    clip('block', 24, 3, i => { P.st = 'block'; return {}; });
    clip('blockhit', 10, 1, i => { P.st = 'block'; P.blockHit = 10 - i; return {}; }, {warm: 6});
    clip('parry', 14, 1, i => { P.st = 'block'; P.parryAnim = 14 - i; return {}; });
    clip('hurt', 18, 1, i => { P.st = 'hurt'; P.stT = Math.max(1, 16 - i); P.x -= 1; return {vx: -1}; });
    clip('heal', 40, 4, i => { P.st = 'heal'; P.stT = 40 - i; return {}; });
    clip('dead', 1, 1, i => { P.st = 'dead'; P.stT = 60; return {}; });
    clip('gbreak', 30, 3, i => { P.st = 'dstun'; P.dk = 'gbreak'; P.stT = 50 - i; return {}; });
    clip('pfail', 18, 2, i => { P.st = 'dstun'; P.dk = 'pfail'; P.stT = 18 - i; return {}; });
    clip('charge_heavy', 30, 2, i => { P.st = 'charge'; P.chK = 'heavy'; P.chT = i; return {}; });
    clip('charge_kick', 30, 2, i => { P.st = 'charge'; P.chK = 'kick'; P.chT = i; return {}; });
    for (const id of MO) { const m = MOVES[id]; if (!m) continue; const n = m.su + m.ac + m.rc; clip('atk_' + id, n + 1, 1, i => { const air = !!m.air || (!!m.slam && i < m.su + 2); P.st = 'atk'; P.mv = id; P.su = m.su; P.stT = i; P.on = !air; P.slamLanded = !!m.slam && !air; P.sub = m.multi ? Math.max(0, Math.min(m.multi - 1, Math.floor((i - m.su) / (m.ac / m.multi)))) : 0; return {gy: air ? GY0 + 30 : null}; }); }
    const r = A.done(); return {png: r.png, meta: {width: r.width, height: r.height, frames: r.frames, clips}};
  }, MOVES_OUT); await p.close(); save('Sprites/kai.png', png(r.png)); save('Data/kai.json', JSON.stringify(r.meta)); console.log('kai kare', r.meta.frames.length, r.meta.width + 'x' + r.meta.height); };
  const foe = async list => { const p = await open(browser); for (const type of list) { const r = await p.evaluate(type => {
    World.enter('o_giris'); G.scene = 'play'; const d = ET[type], A = packer(1024), clips = [], CW = 260, CH = 220, AX = 130, AY = 160, c = mk(CW, CH), q = c.getContext('2d', {willReadFrequently: true}), X = P.x, Y = P.y; E = [];
    const mkE = () => { const e = mkEnemy(type, X, 0, Y); e.face = 1; e.armor = 0; return e; };
    const clip = (name, n, every, set, opt = {}) => { const e = mkE(), f = [], k = [], warm = opt.warm || 10; for (let i = -warm; i < n; i++) { G.t++; e.t++; const key = set(e, Math.max(0, i), i); q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, CW, CH); q.imageSmoothingEnabled = false; cv0(AX - Math.round(e.x), AY - Math.round(e.y)); const n0 = FX.length; try { drawEnemy(e); } finally { q.drawImage(cv, 0, 0, CW, CH, 0, 0, CW, CH); } FX.length = n0; if (i >= 0 && i % every === 0) { f.push(A.add(c, AX, AY)); k.push(key != null ? key : i); } } clips.push({name, loop: opt.loop ? 1 : 0, frames: f, keys: k}); };
    clip('idle', 72, 8, e => { e.st = 'idle'; }, {loop: 1, warm: 30});
    clip('walk', 28, 2, e => { e.st = 'chase'; e.cd = 99; e._pw = 1; e.x += 1; }, {loop: 1, warm: 28});
    clip('tele', d.tele, 2, (e, i) => { e.st = 'tele'; e.tele = d.tele - i; e.tl = d.tele; return i / d.tele; });
    clip('act', Math.max(2, d.act), 1, (e, i) => { if (!e._w) { e._w = 1; } e.st = 'act'; e.stT = Math.max(1, d.act - i); return i / Math.max(1, d.act); });
    clip('rec', d.rec, 3, (e, i) => { e.st = 'rec'; e.stT = Math.max(1, d.rec - i); return i / d.rec; });
    clip('stun', 20, 2, (e, i) => { e.st = 'chase'; e.stun = 20 - i; e.vx = -1.2 * Math.max(0, 1 - i / 14); }, {warm: 2});
    clip('air', 32, 2, (e, i) => { e.st = 'chase'; e.air = true; e.on = false; e.jug = 1; e.vy = -5 + i * .34; e.rt = -Math.min(1.3, i * .05); });
    clip('down', 1, 1, e => { e.st = 'chase'; e.down = 11; });
    clip('block', 8, 2, e => { e.st = 'chase'; e.grd = 20; });
    clip('dead', 40, 4, (e, i) => { e.st = 'dead'; e.dt = i; e.hp = 0; e.on = true; }, {warm: 1});
    const r = A.done(); return {png: r.png, meta: {width: r.width, height: r.height, frames: r.frames, clips}};
  }, type); save(`Sprites/${type}.png`, png(r.png)); save(`Data/${type}.json`, JSON.stringify(r.meta)); console.log(type, r.meta.frames.length, r.meta.width + 'x' + r.meta.height); } await p.close(); };
  await Promise.all([kai(), foe(types.filter((_, i) => i % 2)), foe(types.filter((_, i) => !(i % 2)))]);
}

async function sounds(browser) {
  // Sesler oyunda WebAudio ile üretiliyor; aynı üretici çevrimdışı bağlamda çalıştırılıp WAV yazılır.
  const p = await open(browser), LIST = {punch: .6, kick: .6, heavy: .9, swing: .5, jump: .5, dodge: .5, block: .7, parry: 1.2, hurt: .7, die: 1.2, kill: 1, boom: 1.4, door: .9, bell: 1.8, heal: 1, tele: .6, unb: .8, grab: .5, climb: .5, vault: .5, clang: .8, gbreak: 1.2, pfail: .8, pdodge: 1, metal: 1, heart: 1.2, ui: .4, spec: 1.2, style: .8, veil: 1.2, reflect: .8};
  let n = 0; for (const [k, dur] of Object.entries(LIST)) { const b = await p.evaluate(async ({k, dur}) => { const sr = 44100, ctx = new OfflineAudioContext(1, Math.ceil(sr * dur), sr), A = window.AudioContext; window.AudioContext = function () { return ctx; }; Snd.ac = null; Snd.mute = false; Snd.init(); clearInterval(Snd.timer); window.AudioContext = A; Snd.mb.gain.cancelScheduledValues(0); Snd.mb.gain.setValueAtTime(0, 0); Snd.mb.disconnect(); Snd._sfx(k, 1);
      const d = (await ctx.startRendering()).getChannelData(0); let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v)); if (pk < .002) return null; const F = sr * .03 | 0, o = new Int16Array(d.length); for (let i = 0; i < d.length; i++) o[i] = Math.max(-1, Math.min(1, d[i] * Math.min(1, (d.length - i) / F))) * 32767; let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }, {k, dur});
    if (!b) { console.log('  sessiz, atlandı:', k); continue; } const d = Buffer.from(b, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); save(`Audio/${k}.wav`, Buffer.concat([h, d])); n++; }
  await p.close(); console.log('ses', n);
}

(async () => { const b = await chromium.launch(); try { if (what === 'all' || what === 'rooms') await rooms(b); await Promise.all([what === 'all' || what === 'sprites' ? sprites(b) : 0, what === 'all' || what === 'sounds' ? sounds(b) : 0]); } finally { await b.close(); } })().catch(e => { console.error(e); process.exit(1); });
