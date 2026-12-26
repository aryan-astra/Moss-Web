// Optional browser check. Run against the same server as playground-smoke.mjs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const {chromium} = createRequire(import.meta.url)('playwright');
const site = new URL(process.argv[2] || 'http://127.0.0.1:8080/');
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL});

async function check(touch) {
  const page = await browser.newPage({
    viewport:touch ? {width:390,height:844} : {width:1366,height:768},
    hasTouch:touch, isMobile:touch, reducedMotion:touch ? 'reduce' : 'no-preference',
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });
  const activate = id => touch ? page.tap(id) : page.click(id);
  const panel = page.locator('#motion');
  const canvas = page.locator('#studio-pet-art');
  const time = page.locator('#studio-time');
  const play = page.locator('#studio-play');
  const clip = page.locator('#studio-clip');
  const heading = page.locator('#studio-angle');
  const pet = page.locator('moss-pet');
  const seek = ms => time.fill(String(ms));
  const frame = () => canvas.evaluate(element => element.toDataURL());
  const moved = async () => page.waitForFunction(initial =>
    document.querySelector('#studio-time').value !== initial, await time.inputValue());
  const open = async () => {
    await activate('[data-open=tricks]');
    await activate('[data-open=motion]');
    await panel.waitFor();
    assert.equal(new URL(page.url()).hash, '#motion');
    assert.equal(await pet.getAttribute('paused'), '');
  };
  await page.goto(new URL('?pet=midnight&variant=anime#motion',site).href);
  await panel.waitFor();
  assert.equal(await page.inputValue('#studio-pet'), 'midnight');
  assert.equal(await page.inputValue('#studio-style'), 'anime');
  assert.equal(await time.getAttribute('max'), '720');
  assert.equal(await play.getAttribute('aria-label'), touch ? 'Play clip' : 'Pause clip');
  if (!touch) await moved();
  await seek(100);
  const still = await frame();
  await time.press('ArrowRight');
  assert.equal(await time.inputValue(), '101');
  await seek(400);
  assert.ok(await frame() !== still);
  await seek(100);
  assert.ok(await frame() === still);
  assert.equal(await play.getAttribute('aria-label'), 'Play clip');
  await activate('[data-skip="1"]');
  assert.equal(await clip.inputValue(), 'run');
  assert.equal(await time.getAttribute('max'), '440');
  await activate('[data-skip="-1"]');
  assert.equal(await clip.inputValue(), 'walk');
  await activate('#studio-contacts');
  assert.ok(await page.isVisible('#studio-guides'));
  await activate('#studio-contacts');

  if (!touch) {
    const headings = new Set();
    for (const button of await panel.locator('[data-heading]').all()) {
      await button.click();
      assert.equal(await button.getAttribute('aria-pressed'), 'true');
      headings.add(await heading.inputValue());
    }
    assert.equal(headings.size, 8);
    const {x,y} = await page.locator('#studio-scene').boundingBox();
    await page.mouse.move(x + 80, y + 80);
    await page.mouse.down();
    await page.mouse.move(x + 107, y + 80);
    await page.mouse.up();
    assert.equal(await heading.inputValue(), '72');
    await heading.press('ArrowLeft');
    assert.equal(await heading.inputValue(), '71');
    const width = await canvas.evaluate(c => c.width);
    await page.fill('#studio-zoom','60');
    assert.ok(await canvas.evaluate(c => c.width) < width);

    const names = await clip.locator('option').evaluateAll(list => list.map(o => o.value));
    assert.equal(names.length, 17);
    for (const name of names) {
      await clip.selectOption(name);
      await seek(0);
      const start = await frame();
      await seek(Number(await time.getAttribute('max')) * .4);
      assert.ok(await frame() !== start, name + ' updates the drawing');
      if (name === 'walk' || name === 'run') {
        await time.press('End');
        assert.ok(await frame() === start, name + ' loops at the stride boundary');
      }
    }
    await clip.selectOption('walk');
    // Switch through the entire roster on one paused frame. Every painter
    // must produce visible pixels for both art styles.
    const looks = await panel.evaluate(dialog => {
      const art = dialog.querySelector('#studio-pet-art');
      const sample = document.createElement('canvas');
      sample.width = sample.height = 40;
      const ctx = sample.getContext('2d', {willReadFrequently:true});
      const choose = (id,value) => {
        const picker = dialog.querySelector(id);
        picker.value = value;
        picker.dispatchEvent(new Event('change'));
      };
      const images = new Set();
      for (const option of dialog.querySelectorAll('#studio-pet option')) {
        choose('#studio-pet', option.value);
        for (const style of ['anime','original']) {
          choose('#studio-style', style);
          ctx.clearRect(0,0,40,40);
          ctx.drawImage(art,0,0,40,40);
          if (!ctx.getImageData(0,0,40,40).data.some(Boolean)) throw new Error('Empty ' + option.value);
          images.add(sample.toDataURL());
        }
      }
      return images.size;
    });
    assert.equal(looks, 80);
  } else {
    for (const [width,height] of [[390,844],[320,568],[704,408],[844,390]]) {
      await page.setViewportSize({width,height});
      const {x,y} = await panel.evaluate(d => ({x:d.scrollWidth - d.clientWidth, y:d.scrollHeight - d.clientHeight}));
      assert.equal(x,0,'No horizontal overflow at ' + width);
      assert.equal(y,0,'No vertical overflow at ' + height);
    }
  }
  await page.selectOption('#studio-pet','shorthair');
  await page.selectOption('#studio-style','original');
  await activate('[data-rate=".25"]');
  assert.equal(await page.getAttribute('[data-rate=".25"]','aria-pressed'), 'true');
  await activate('#studio-play');
  await moved();
  if (!touch) {
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.locator('#studio-play[aria-label="Play clip"]').waitFor();
    await page.emulateMedia({reducedMotion:'no-preference'});
  }
  await page.keyboard.press('Escape');
  await panel.waitFor({state:'hidden'});
  await page.waitForFunction(() => !location.hash);
  assert.equal(await pet.getAttribute('pet'), 'shorthair');
  assert.equal(await pet.getAttribute('variant'), 'original');
  assert.equal(await pet.getAttribute('paused'), null);
  assert.equal(new URL(page.url()).searchParams.get('pet'), 'shorthair');

  await activate('#pause-play');
  await open();
  assert.equal(await play.getAttribute('aria-label'), 'Play clip');
  await activate('#motion .close');
  await page.waitForFunction(() => !location.hash);
  assert.equal(await pet.getAttribute('paused'), '');
  await activate('#pause-play');
  await open();
  await activate('#motion .close');
  await page.waitForFunction(() => !document.querySelector('moss-pet').hasAttribute('paused'));
  assert.deepEqual(errors, []);
  await page.close();
  console.log('Movement Studio passed on ' + (touch ? 'touch' : 'desktop'));
}
try {
  await check(false);
  await check(true);
} finally {
  await browser.close();
}
