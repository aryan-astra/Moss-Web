import {readFileSync, readdirSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const read = path => readFileSync(join('dist', path), 'utf8');
const html = read('index.html');
const javascript = read('play.js');
const component = dirname(fileURLToPath(import.meta.resolve('@aryan-astra/moss-pet')));
const {version} = JSON.parse(readFileSync(join(component,'package.json')));
const prefix = 'v' + version;

test('the copied embed uses the same version as the playground', () => {
  assert.ok(javascript.includes("import '/" + prefix + "/moss-pet.js'"));
  assert.ok(javascript.includes('https://moss-web.pages.dev/' + prefix + '/moss-pet.js'));
  assert.equal(read(prefix + '/moss-pet.js'), readFileSync(join(component,'moss-pet.js'), 'utf8'));
  assert.ok(read('_headers').replaceAll('\r','').includes('/' + prefix + '/*\n  Access-Control-Allow-Origin: *'));
  assert.match(read(prefix + '/LICENSE'), /MIT License/);
});

test('every pet has two matched previews and embed sheets', () => {
  const names = javascript.match(/const companions = \[([^\]]+)\]/)[1].match(/[A-Za-z]+/g);
  assert.equal(new Set(names).size,16);
  const files = names.flatMap(name => ['anime','original'].map(art => name.toLowerCase()+'-'+art+'.webp'));
  for (const folder of ['portraits','showcase',prefix+'/assets']) {
    assert.deepEqual(readdirSync(join('dist',folder)).sort(),files.sort());
  }
});

test('all local links have destinations and all assets are included', () => {
  for (const [,anchor] of html.matchAll(/href="#([^"]+)"/g))
    assert.ok(html.includes('id="' + anchor + '"'),anchor);
  for (const [,file] of html.matchAll(/(?:href|src)="\/([^"]+)"/g))
    assert.ok(readFileSync(join('dist',file)).length>0, file);
  assert.ok(readFileSync('dist/meadow.png').length > 0);
});
