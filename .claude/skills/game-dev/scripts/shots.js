// Kullanım: node shots.js <cikti-klasoru> [oda ...] [--view=480|640]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const args = process.argv.slice(2);
const view = (args.find(a => a.startsWith('--view=')) || '--view=640').slice(7);
const [out, ...want] = args.filter(a => !a.startsWith('--'));
if (!out) { console.error('Kullanım: node shots.js <cikti-klasoru> [oda ...] [--view=480|640]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const url = pathToFileURL(path.resolve(__dirname, '../../../../index.html')) + '?dev=1&view=' + view;
const viewport = view === '480' ? { width: 960, height: 540 } : { width: 1280, height: 720 };

(async () => {
  const browser = await chromium.launch();
  const problems = [];
  let queue = [], count = 0;
  const open = async () => {
    const page = await browser.newPage({ viewport });
    page.room = 'açılış';
    page.on('pageerror', e => problems.push(page.room + ': ' + e.message));
    page.on('console', m => { if (m.type() === 'error') problems.push(page.room + ': ' + m.text().slice(0, 200)); });
    await page.goto(url);
    await page.waitForTimeout(2500);
    await page.evaluate(() => { document.getElementById('warpPanel').close(); startGame(false); G.dlg = null; G.scene = 'play'; });
    return page;
  };
  const work = async page => {
    for (let id; (id = queue.shift());) {
      page.room = id;
      const ok = await page.evaluate(id => {
        const r = ROOMS[id]; if (!r) return false;
        const d = r.grows || r.rows;
        const ok = [.5, .35, .65, .2, .8].some(f => testWarp(id, d[0].length * f, d.length * .65));
        G.dlg = null; G.scene = 'play'; return ok;
      }, id);
      if (!ok) { problems.push(id + ': odaya girilemedi'); continue; }
      await page.waitForTimeout(1200);
      const png = await page.evaluate(() => {
        if (G.errT > 0) console.error('oyun hatası: ' + G.errMsg);
        G.dlg = null; G.scene = 'play'; render(); return cv.toDataURL('image/png');
      });
      fs.writeFileSync(path.join(out, id + '.png'), Buffer.from(png.split(',')[1], 'base64'));
      count++;
    }
  };
  const first = await open();
  queue = want.length ? [...want] : await first.evaluate(() => Object.keys(ROOMS));
  const extra = await Promise.all(Array.from({ length: Math.min(3, queue.length - 1) }, open));
  await Promise.all([first, ...extra].map(work));
  await browser.close();
  console.log(count + ' görüntü: ' + path.resolve(out));
  console.log(problems.length ? 'SORUNLAR:\n' + [...new Set(problems)].join('\n') : 'Hata yok');
  process.exit(problems.length ? 1 : 0);
})();
