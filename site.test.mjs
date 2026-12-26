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
  assert.ok(javascript.includes('https://getmoss.pages.dev/' + prefix + '/moss-pet.js'));
  assert.equal(read(prefix + '/moss-pet.js'), readFileSync(join(component,'moss-pet.js'), 'utf8'));
  assert.ok(read('_headers').replaceAll('\r','').includes('/' + prefix + '/*\n  Access-Control-Allow-Origin: *'));
  assert.match(read(prefix + '/LICENSE'), /MIT License/);
});

test('the 18 pets have live renderers or matched preview and embed sheets', () => {
  const names = javascript.match(/const companions = \[([^\]]+)\]/)[1].match(/[A-Za-z]+/g);
  assert.equal(new Set(names).size,18);
  assert.deepEqual(names.splice(0,2), ['Ducky','Midnight']);
  const files = names.flatMap(name => ['anime','original'].map(art => name.toLowerCase()+'-'+art+'.webp'));
  for (const folder of ['portraits','showcase',prefix+'/assets']) {
    assert.deepEqual(readdirSync(join('dist',folder)).sort(),files.sort());
  }
});

test('both hosted versions include their runtime files and CORS headers', () => {
  const headers = read('_headers').replaceAll('\r','');
  for (const [version, pkg, dirs] of [
    [prefix, component, ['assets','art','sounds']],
    ['v0.1.0', dirname(fileURLToPath(import.meta.resolve('moss-pet-v1'))), ['assets']],
  ]) {
    assert.ok(headers.includes('/' + version + '/*\n  Access-Control-Allow-Origin: *'));
    assert.equal(read(version + '/moss-pet.js'), readFileSync(join(pkg,'moss-pet.js'),'utf8'));
    for (const dir of dirs) {
      for (const file of readdirSync(join(pkg,dir))) {
        const hosted = readFileSync(join('dist',version,dir,file));
        assert.ok(hosted.equals(readFileSync(join(pkg,dir,file))),file);
      }
    }
  }
  for (const file of ['motion','duck','midnight','paint','yarn'])
    assert.ok(read(prefix + '/art/' + file + '.js').length > 0);
  assert.ok(readFileSync(join('dist',prefix,'sounds','duck.mp3')).length > 0);
});

test('all local links have destinations and all assets are included', () => {
  for (const [,anchor] of html.matchAll(/href="#([^"]+)"/g))
    assert.ok(html.includes('id="' + anchor + '"'),anchor);
  for (const [,file] of html.matchAll(/(?:href|src)="\/([^"]+)"/g))
    assert.ok(readFileSync(join('dist',file)).length>0, file);
  assert.ok(readFileSync('dist/meadow.png').length > 0);
});
