// Phone smoke for Drill's Ricochet. Touch emulation, not a physical phone.
// Upright 390x844 and sideways 844x390.
// Run: node mobile.cjs [url]
const { chromium } = require('playwright-core');
const URL = process.argv[2] || 'https://sanyziahj.github.io/drills-ricochet/';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
let pass = 0, fail = 0;
const bad = [];
const ok = (c, m) => { if (c) pass++; else { fail++; bad.push(m); } console.log((c ? 'PASS ' : 'FAIL ') + m); };

function overlaps(a, b) {
  return a.x < b.x + b.w - 1 && a.x + a.w > b.x + 1 && a.y < b.y + b.h - 1 && a.y + a.h > b.y + 1;
}

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  for (const [w, h, name] of [[390, 844, 'upright'], [844, 390, 'sideways']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => document.body.dataset.mode === 'title' && document.body.classList.contains('touch'));
    await p.tap('#overlay .menu-btn.sel');
    await p.waitForFunction(() => document.body.dataset.mode === 'brief');
    await p.locator('#overlay .menu-btn', { hasText: 'ROLL OUT' }).tap();
    await p.waitForFunction(() => document.body.dataset.mode === 'play');
    const lay = await p.evaluate(() => {
      const box = (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      };
      return {
        view: box(document.getElementById('view')),
        stick: box(document.querySelector('.stick')),
        fire: box(document.getElementById('btnFire')),
        special: box(document.getElementById('btnSpecial')),
        land: document.body.classList.contains('land'),
        vw: innerWidth,
        vh: innerHeight,
      };
    });
    const onScreen = (r) => r.w >= 44 && r.h >= 44 && r.x >= -1 && r.y >= -1 && r.x + r.w <= lay.vw + 1 && r.y + r.h <= lay.vh + 1;
    ok(onScreen(lay.stick) && onScreen(lay.fire) && onScreen(lay.special), name + ' touch emulation: stick, FIRE and special are at least 44px and on screen');
    ok(!overlaps(lay.stick, lay.view) && !overlaps(lay.fire, lay.view) && !overlaps(lay.special, lay.view), name + ' touch emulation: controls stay off the range');
    if (name === 'upright') ok(lay.stick.y >= lay.view.y + lay.view.h - 1 && lay.fire.y >= lay.view.y + lay.view.h - 1, name + ' touch emulation: controls sit under the range');
    else ok((lay.stick.x + lay.stick.w <= lay.view.x + 1 || lay.stick.x >= lay.view.x + lay.view.w - 1) && (lay.fire.x + lay.fire.w <= lay.view.x + 1 || lay.fire.x >= lay.view.x + lay.view.w - 1), name + ' touch emulation: controls sit in the side gutters');
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: lay.fire.x + lay.fire.w / 2, y: lay.fire.y + lay.fire.h / 2, id: 1 }] });
    await p.waitForTimeout(80);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(150);
    ok(await p.evaluate(() => document.body.dataset.mode) === 'play', name + ' touch emulation: FIRE leaves the range running');
    ok(errs.length === 0, name + ' touch emulation: no page errors ' + errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  console.log(pass + ' passed, ' + fail + ' failed');
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
