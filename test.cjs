// Desktop smoke for Drill's Ricochet.
// Run: node test.cjs [url]
const { chromium } = require('playwright-core');
const URL = process.argv[2] || 'https://sanyziahj.github.io/drills-ricochet/';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
let pass = 0, fail = 0;
const bad = [];
const ok = (c, m) => { if (c) pass++; else { fail++; bad.push(m); } console.log((c ? 'PASS ' : 'FAIL ') + m); };

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 800 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.body.dataset.mode === 'title');
  const labels = await p.locator('#overlay .menu-btn').allInnerTexts();
  ok(labels.includes("LET'S RIDE") && labels.includes('STAGE SELECT') && labels.includes('HOW TO PLAY'), 'title menu ' + labels.join(' | '));
  const grown = await p.evaluate(() => {
    const el = document.querySelector('#overlay .menu-btn.sel');
    return el && /LET'S RIDE/.test(el.textContent) && getComputedStyle(el).transform !== 'none';
  });
  ok(grown, "LET'S RIDE is the grown selection");
  await p.click('#overlay .menu-btn.sel');
  await p.waitForFunction(() => document.body.dataset.mode === 'brief');
  ok(/ROLL OUT/.test(await p.locator('#overlay').innerText()), 'briefing offers ROLL OUT');
  await p.locator('#overlay .menu-btn', { hasText: 'ROLL OUT' }).click();
  await p.waitForFunction(() => document.body.dataset.mode === 'play');
  ok(await p.evaluate(() => document.getElementById('hud') && !document.getElementById('hud').hidden), 'HUD is up while the range is live');
  await p.keyboard.press('Space');
  await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.body.dataset.mode) === 'play', 'Space shoots without leaving the range');
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2).join(' | '));
  console.log(pass + ' passed, ' + fail + ' failed');
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
