// Run against dist or a Pages preview. All release, package and clipboard
// changes in this test are confined to this browser context.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const {chromium, firefox, webkit} = createRequire(import.meta.url)('playwright');
const site = new URL(process.argv[2] || 'http://127.0.0.1:8080/');
const home = 'https://github.com/aryan-astra/Moss/releases/download/';
const files = {
  windows:'Moss-12.3.4-windows-x64-Setup.exe', macos:'Moss-12.3.4-macos-universal.zip',
  linux:'Moss-12.3.4-linux-x64.deb', portable:'Moss-12.3.4-linux-x64.tar.gz',
  android:'Moss-Android.apk', checksums:'SHA256SUMS',
};

async function check(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({viewport:{width:1440,height:850}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(12000);
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
      value:{writeText:async value => {
        if (window.blockCopy) throw new Error('clipboard blocked');
        window.copied = value;
      }},
    }));
    const headers = {'Access-Control-Allow-Origin':'*'};
    let stars = 0, version = '12.3.4', keys = Object.keys(files), npm = '0.6.0';
    let offline = false;
    let publish;
    const firstLookup = new Promise(resolve => { publish = resolve; });
    const respond = async (route, json) => {
      if (offline) return route.abort();
      await firstLookup;
      return route.fulfill({json, headers});
    };
    await page.route(home + '**', route => route.fulfill({
      headers:{'Content-Disposition':'attachment; filename="Moss.zip"'},
      contentType:'application/octet-stream', body:'mock download',
    }));
    await page.route('**/api/moss', route => respond(route, {stars,release:{version,files:keys},npm}));
    await page.route('https://api.github.com/repos/aryan-astra/Moss', route =>
      respond(route, {stargazers_count:stars}));
    await page.route('https://api.github.com/repos/aryan-astra/Moss/releases/latest', route =>
      respond(route, {tag_name:'v' + version,draft:false,prerelease:false,assets:keys.map(key => ({
        name:files[key].replace('12.3.4',version),state:'uploaded',size:80,
      }))}));
    await page.route('https://registry.npmjs.org/getmoss/latest', route =>
      respond(route, {name:'getmoss',version:npm}));
    await page.route('https://getmoss.pages.dev/v0.6.*/moss-pet.js', route =>
      route.fulfill({status:npm === '0.6.0' ? 200 : 404,contentType:'application/javascript',headers}));
    const refresh = () => page.evaluate(() => window.dispatchEvent(new Event('online')));
    const count = value => page.waitForFunction(text =>
      document.querySelector('#stars').textContent === text, value);
    await page.goto(site.href);
    const clicked = page.waitForRequest(r => r.url().startsWith(home));
    await page.click('.macos');
    assert.equal(await page.getAttribute('.macos','aria-busy'), 'true');
    publish();
    assert.equal((await clicked).url(), home + 'v12.3.4/' + files.macos);
    assert.equal(await page.getAttribute('.macos','aria-busy'), null);
    await page.evaluate(() => document.fonts.ready);
    await count('0');
    assert.match(await page.getAttribute('.github','aria-label'), /0 stars$/);
    assert.equal(await page.locator('.preview:visible').count(), 0);
    assert.equal(await page.textContent('.platforms [data-release]'), 'v12.3.4');
    for (const [file,name] of Object.entries(files)) {
      const urls = await page.locator('[data-file=' + file + ']').evaluateAll(els => els.map(e => e.href));
      assert.equal(urls.length, ['portable','checksums'].includes(file) ? 1 : 2);
      assert.ok(urls.every(url => url === home + 'v12.3.4/' + name));
    }
    await page.waitForFunction(() => document.querySelector('#module-url').textContent
      === 'https://getmoss.pages.dev/v0.6.0/moss-pet.js');
    await page.click('#quick-copy');
    assert.equal(await page.evaluate(() => window.copied), 'npm install getmoss');
    await page.evaluate(() => { window.blockCopy = true; });
    await page.click('#quick-copy');
    assert.equal(await page.evaluate(() => getSelection().toString()), 'npm install getmoss');
    await page.click('[data-open=embed]');
    assert.match(await page.textContent('#snippet'), /v0\.6\.0\/moss-pet\.js/);
    await page.click('[data-install=npm]');
    assert.equal(await page.textContent('#npm-command'), 'npm install getmoss');
    assert.equal(await page.textContent('#npm-guide [data-npm-version]'), 'v0.6.0');
    await page.keyboard.press('Escape');

    // A later release with one file and a not-yet-hosted npm package
    // must preserve working files and a working HTML snippet.
    stars = 1;
    version = '12.3.5';
    keys = ['windows'];
    npm = '0.6.1';
    const missing = page.waitForResponse(r => r.url().endsWith('v0.6.1/moss-pet.js'));
    await refresh();
    await count('1');
    assert.equal((await missing).status(), 404);
    assert.match(await page.getAttribute('.github','aria-label'), /1 star$/);
    assert.match(await page.getAttribute('.windows','href'), /v12\.3\.5\/Moss-12\.3\.5-/);
    assert.match(await page.getAttribute('.macos','href'), /v12\.3\.4\/Moss-12\.3\.4-/);
    assert.match(await page.textContent('#module-url'), /v0\.6\.0\/moss-pet\.js/);
    assert.equal(await page.locator('[data-file=checksums]').getAttribute('hidden'), '');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.locator('a.donate').hover();
    assert.equal(await page.locator('.sprout').evaluate(el => getComputedStyle(el).animationName), 'none');
    assert.equal(await page.getAttribute('a.donate','href'), 'https://buymeacoffee.com/ryanlovescaffeine');

    stars = 3275;
    await refresh();
    await count('3,275');
    for (const width of [1440,1381,1291,1211,1111,1024,1009,970,851,768,672,576,441,411,390,375,360,320]) {
      await page.setViewportSize({width,height:width === 320 ? 568 : 810});
      const fits = await page.evaluate(() => {
        const box = selector => document.querySelector(selector).getBoundingClientRect();
        return box('nav').left > box('.brand').right && box('nav').right <= innerWidth
          && box('.quick-install').left >= 0 && box('.quick-install').right <= innerWidth
          && box('#stars').width > 0;
      });
      assert.ok(fits, 'Header and npm command fit at ' + width);
    }
    const trigger = page.locator('[data-open=downloads]');
    await trigger.focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('#downloads[open]');
    assert.ok(await page.locator('#downloads').evaluate(d => d.scrollWidth <= d.clientWidth));
    assert.equal(await page.locator('#downloads .packages a:visible').count(), 5);
    assert.ok(await page.locator('moss-pet').evaluate(el => el.hasAttribute('paused')));
    await page.keyboard.press('Escape');
    await page.waitForSelector('#downloads', {state:'hidden'});
    assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
    offline = true;
    await page.reload();
    await page.waitForSelector('#pets canvas');
    await count('3,275');
    assert.match(await page.getAttribute('.github','aria-label'), /last checked/);
    assert.match(await page.getAttribute('.windows','href'), /v12\.3\.5\/Moss-12\.3\.5-/);
    assert.match(await page.getAttribute('.macos','href'), /macos-universal\.zip$/);
    assert.match(await page.getAttribute('.linux','href'), /linux-x64\.deb$/);
    await trigger.click();
    await page.locator('#downloads .close').click();
    assert.deepEqual(errors, []);
    console.log(engine.name() + ' downloads, stars, npm, compact layout and offline fallback passed');
  } finally {
    await browser.close();
  }
}

for (const engine of [chromium, firefox, webkit]) await check(engine);
