// Optional browser check. Serve dist, install Playwright with Chromium, then run
// node tools/playground-smoke.mjs http://127.0.0.1:8080/
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const {chromium} = createRequire(import.meta.url)('playwright');
const site = new URL(process.argv[2] || 'http://127.0.0.1:8080/');
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL});

async function check(width, height, touch) {
  const page = await browser.newPage({
    viewport:{width,height}, hasTouch:touch, isMobile:touch, reducedMotion:'no-preference',
  });
  const errors = [];
  const sounds = [];
  page.on('request', request => {
    if (request.url().includes('/sounds/')) sounds.push(request.url());
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });
  page.setDefaultTimeout(8000);
  const visit = async (query = '') => {
    await page.goto(new URL(query, site).href);
    await page.locator('#pets [aria-pressed=true] canvas').waitFor();
  };
  const press = key => page.keyboard.press(key);
  const activate = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
  const pet = page.locator('moss-pet');
  const selected = () => pet.getAttribute('pet');
  const ids = buttons => page.locator(buttons).evaluateAll(items => items.map(item => item.dataset.pet));
  await visit();
  assert.equal(await selected(), 'midnight');
  const assertSound = async on => {
    assert.equal(await pet.getAttribute('sound'), on ? '' : null);
    assert.equal(await page.isChecked('#voice'), on);
    assert.equal(await page.getAttribute('#sound', 'aria-pressed'), String(on));
    assert.equal(await page.getAttribute('#sound', 'aria-label'), on ? 'Turn sound off' : 'Turn sound on');
    assert.equal(await page.getAttribute('#sound use', 'href'), on ? '#i-volume' : '#i-mute');
  };
  await assertSound(true);
  assert.deepEqual(sounds, [], 'Audio waits for interaction');
  const [trill] = await Promise.all([
    page.waitForResponse(response => response.url().endsWith('/sounds/cat-trill.mp3')),
    activate('[data-act=wave]'),
  ]);
  assert.ok(trill.ok(), 'First gesture loads Midnight’s voice');
  await activate('#sound');
  await assertSound(false);
  await visit('?pet=midnight');
  await assertSound(false);
  await activate('[data-act=pat]');
  await activate('[data-open=embed]');
  assert.doesNotMatch(await page.textContent('#snippet'), / sound/);
  assert.ok(!sounds.some(url => url.includes('/sounds/cat-pat')));
  await press('Escape');
  await activate('#sound');
  await assertSound(true);
  await visit();
  await assertSound(true);
  const companions = await ids('#pets button');
  assert.equal(new Set(companions).size, 40);
  assert.ok(await page.locator('#pets canvas').count() < companions.length);

  // Exercise real pointer routing, including movement past the action buttons.
  const position = () => pet.evaluate(el => el.shadowRoot.querySelector('canvas').style.transform);
  const initial = await position();
  const x = width * .12, y = height * .53;
  if (touch) await page.touchscreen.tap(x,y);
  else await page.mouse.move(x,y);
  await page.waitForFunction(prior =>
    document.querySelector('moss-pet').shadowRoot.querySelector('canvas').style.transform !== prior, initial);
  await activate('#home');
  await page.evaluate(() => {
    window.actions = [];
    document.addEventListener('moss-action', event => window.actions.push(event.detail.action));
  });
  await activate('[data-act=jump]');
  await activate('[data-act=sleep]');
  assert.equal(await page.innerText('[data-act=sleep]'), 'Wake');
  await activate('[data-act=sleep]');
  assert.equal(await page.innerText('[data-act=sleep]'), 'Nap');
  for (const action of ['roll','speak','dizzy','busy']) {
    await activate('[data-open=tricks]');
    await activate('[data-act=' + action + ']');
  }
  assert.deepEqual(await page.evaluate(() => window.actions), ['jump','sleep','roll','speak','dizzy','busy']);

  await page.locator('#all').focus();
  await press('Enter');
  await press('ArrowRight');
  assert.equal(await page.getAttribute(':focus', 'data-pet'), 'ducky');
  const frame = await page.locator(':focus canvas').evaluate(canvas => canvas.toDataURL());
  await page.waitForFunction(before => document.querySelector(':focus canvas').toDataURL() !== before, frame);
  await press('End');
  assert.equal(await page.getAttribute(':focus', 'data-pet'), companions.at(-1));
  const groups = [];
  for (const group of ['cats','dogs','birds','wild','small']) {
    await activate('[data-group=' + group + ']');
    groups.push(...await ids('#roster button:visible'));
  }
  assert.deepEqual(groups.sort(), companions.sort());
  await page.fill('#search','no such pet');
  await activate('#clear-search');
  await page.fill('#search','British Short');
  assert.deepEqual(await ids('#roster button:visible'), ['shorthair']);
  await press('ArrowDown');
  await press('Enter');
  assert.equal(await selected(), 'shorthair');
  assert.equal(await page.innerText('#who'), 'British Shorthair');
  assert.equal(new URL(page.url()).searchParams.get('pet'), 'shorthair');

  await activate('.customize');
  await activate('[data-variant=anime]');
  await activate('#settings .done');
  await activate('[data-open=embed]');
  assert.match(await page.textContent('#snippet'), /pet="shorthair" variant="anime"/);
  await press('Escape');
  await visit('?pet=midnight');
  assert.equal(await selected(), 'midnight');
  assert.equal(await pet.getAttribute('variant'), 'original');
  await visit();
  assert.equal(await selected(), 'shorthair');
  assert.equal(await pet.getAttribute('variant'), 'anime');
  await activate('#pause-play');
  await activate('#all');
  await press('Escape');
  assert.equal(await pet.getAttribute('paused'), '');
  await activate('#pause-play');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('#hint').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), height);
  assert.deepEqual(errors, []);
  await page.close();
  console.log(width + '×' + height + ' passed');
}

try {
  await check(1366,768,false);
  await check(390,844,true);
  await check(320,568,true);
  await check(844,390,true);
} finally {
  await browser.close();
}
