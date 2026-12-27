// Optional browser check. Run against the same server as playground-smoke.mjs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const {chromium} = createRequire(import.meta.url)('playwright');
const site = new URL(process.argv[2] || 'http://127.0.0.1:8080/');
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL});

try {
  const page = await browser.newPage({viewport:{width:1366,height:768}, reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // Keep the user's system clipboard untouched.
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    value:{writeText:async value => { window.lastCopy = value; }},
  }));
  const visit = async url => {
    await page.goto(new URL(url,site).href);
    await page.waitForSelector('#pets [aria-pressed=true] canvas');
    await page.evaluate(() => document.fonts.ready);
  };
  const copy = async id => {
    await page.evaluate(() => { window.lastCopy = null; });
    await page.click(id);
    return page.evaluate(() => window.lastCopy);
  };
  const pet = page.locator('moss-pet');
  const look = () => pet.evaluate(el => el.look);
  const snapshot = id => page.locator(id).evaluate(canvas => canvas.toDataURL());
  const config = {
    coatColor:'#5973db', eyeColor:'#78eaab', earColor:'#ea9a9a', eyeSize:1.25, earSize:.75,
  };
  await visit('');
  assert.equal(await page.getAttribute('.github','href'), 'https://github.com/aryan-astra/Moss');
  assert.equal(await page.getAttribute('.donate','href'), 'https://buymeacoffee.com/ryanlovescaffeine');
  assert.match(await page.getAttribute('.android','href'), /Moss\/releases\/download\/v[\d.]+\/Moss-Android\.apk$/);
  assert.match(await page.getAttribute('.windows','href'), /Moss\/releases\/download\/v[\d.]+\/Moss-[\d.]+-windows-x64-Setup\.exe$/);
  await page.click('.customize');
  const natural = await snapshot('.portrait canvas');
  for (const [key,value] of Object.entries(config)) {
    await page.fill('[data-look=' + key + ']', String(value));
  }
  assert.ok(natural !== await snapshot('.portrait canvas'));
  assert.deepEqual(await look(), config);
  await page.fill('#speed', '1.4');
  await page.fill('#size', '142');
  await page.fill('#hue','42');
  await page.click('[data-variant=anime]');
  await page.uncheck('#toy');
  await page.check('#voice');
  const shared = new URL(await copy('#share-look'));
  assert.equal(shared.searchParams.get('pet'), 'midnight');
  assert.equal(shared.searchParams.get('variant'), 'anime');
  assert.deepEqual(JSON.parse(shared.searchParams.get('look')), {...config, size:142, speed:1.4, hue:42, yarn:false});
  await page.click('#settings .done');
  await page.click('[data-open=embed]');
  const hosted = await copy('#copy-url');
  assert.equal(hosted, 'https://getmoss.pages.dev/v0.5.0/moss-pet.js');
  const code = await copy('#copy-code');
  assert.ok(code.startsWith('<script type="module" src="' + hosted + '"></script>'));
  for (const part of ['pet="midnight"','variant="anime"','coat-color="#5973db"','eye-color="#78eaab"',
    'ear-color="#ea9a9a"','eye-size="1.25"','ear-size="0.75"','speed="1.4"','size="142"','hue="42"',' sound']) {
    assert.ok(code.includes(part),part);
  }
  assert.doesNotMatch(code,/ yarn/);
  await page.click('[data-install=npm]');
  assert.match(await copy('#copy-install'), /^npm install (https:\/\/getmoss\.pages\.dev\/v0\.5\.0\/getmoss-0\.5\.0\.tgz|getmoss(@0\.5\.0)?)$/);
  assert.equal(await copy('#copy-import'), "import 'getmoss';");
  const html = await copy('#copy-code');
  assert.equal(html, code.split('\n').slice(1).join('\n'));
  await page.click('[data-mode=local]');
  const section = await copy('#copy-code');
  assert.match(section,/height:360px/);
  assert.match(section,/mode="local"/);
  assert.doesNotMatch(section,/<script/);
  await page.click('[data-install=hosted]');
  assert.ok((await copy('#copy-code')).endsWith(section));

  await visit('?pet=midnight');
  assert.equal((await look()).coatColor, undefined);
  assert.equal(await pet.getAttribute('variant'), 'original');
  await visit('');
  assert.deepEqual(await look(), config);
  await page.evaluate(() => localStorage.clear());
  await visit(shared.href + '#motion');
  assert.equal(await page.inputValue('#studio-style'), 'anime');
  assert.deepEqual(await look(), config);
  const colored = await snapshot('#studio-pet-art');
  assert.equal(await pet.getAttribute('sound'), '');
  assert.equal(await pet.getAttribute('yarn'), null);
  assert.equal(await pet.getAttribute('hue'), '42');
  await visit('?pet=midnight&variant=anime#motion');
  assert.ok(await snapshot('#studio-pet-art') !== colored);

  await visit(shared.href);
  await page.click('.customize');
  await page.click('#clear-colors');
  assert.equal((await look()).coatColor,undefined);
  assert.equal((await look()).eyeSize,1.25);
  await page.uncheck('#voice');
  assert.equal(await pet.getAttribute('sound'), null);
  await page.click('#reset');
  assert.equal(await pet.getAttribute('sound'), '');
  assert.equal((await look()).eyeSize,1);
  assert.equal((await look()).earSize,1);
  assert.ok(!new URL(page.url()).searchParams.has('look'));
  const invalid = new URL(site);
  await page.uncheck('#voice');
  invalid.searchParams.set('look', JSON.stringify({coatColor:'unknown',earSize:100,eyeSize:-1,sound:true}));
  await visit(invalid.href);
  assert.equal((await look()).coatColor,undefined);
  assert.equal((await look()).earSize,1.25);
  assert.equal((await look()).eyeSize,.75);
  assert.equal(await pet.getAttribute('sound'), null);

  for (const width of [1021,921,881,741,671,471,411,390,380,360,320]) {
    await page.setViewportSize({width,height:width === 320 ? 568 : 844});
    assert.ok(await page.locator('header').evaluate(header => {
      const brand = header.querySelector('.brand').getBoundingClientRect();
      const nav = header.querySelector('nav').getBoundingClientRect();
      return nav.left > brand.right && nav.right <= header.getBoundingClientRect().right + 1;
    }), 'Navigation fits at ' + width);
  }
  for (const [button,id] of [['.customize','#settings'],['[data-open=embed]','#embed']]) {
    await page.click(button);
    assert.ok(await page.locator(id).evaluate(d => d.scrollWidth <= d.clientWidth));
    await page.keyboard.press('Escape');
  }
  assert.deepEqual(errors, []);
  console.log('Appearance, share links, install options and header passed');
} finally {
  await browser.close();
}
