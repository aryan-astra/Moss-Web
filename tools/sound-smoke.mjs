// Serve dist or pass a deployment URL. Use real media playback in each engine.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const {chromium,firefox,webkit} = createRequire(import.meta.url)('playwright');
const site = new URL(process.argv[2] || 'http://127.0.0.1:8080/');
for (const engine of [chromium,firefox,webkit]) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // The pet uses detached Audio elements. Observe calls without replacing playback.
    await page.addInitScript(() => {
      window.sounds = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function() {
        window.sounds.push(this.src);
        this.addEventListener('playing', () => { window.playing = true; }, {once:true});
        return play.call(this);
      };
    });
    const visit = async (query = '') => {
      await page.goto(new URL(query, site).href);
      await page.waitForSelector('#pets [aria-pressed=true] canvas');
    };
    await visit();
    assert.deepEqual(await page.evaluate(() => window.sounds), []);
    await page.click('[data-act=wave]');
    await page.waitForFunction(() => window.playing);
    assert.match(await page.evaluate(() => window.sounds[0]), /\/sounds\/cat-trill\.mp3$/);

    await page.click('#sound');
    await visit('?pet=inky&look=' + encodeURIComponent('{"sound":true}'));
    assert.equal(await page.getAttribute('moss-pet','sound'), null);
    await page.click('[data-act=pat]');
    assert.deepEqual(await page.evaluate(() => window.sounds), []);

    await page.addInitScript(() => Object.defineProperty(window,'localStorage',{
      get() { throw new Error('Storage unavailable'); },
    }));
    await visit();
    assert.equal(await page.getAttribute('moss-pet','sound'), '');
    await page.click('#sound');
    assert.equal(await page.getAttribute('moss-pet','sound'), null);
    assert.deepEqual(errors, []);
    console.log(engine.name(), 'first gesture playback, saved mute and unavailable storage passed');
  } finally {
    await browser.close();
  }
}
