import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const read = path => readFileSync(join('dist', path), 'utf8');
const html = read('index.html');
const javascript = read('play.js');
const component = dirname(fileURLToPath(import.meta.resolve('getmoss')));
const {version} = JSON.parse(readFileSync(join(component,'package.json')));
const prefix = 'v' + version;

test('the copied embed uses the same version as the playground', () => {
  assert.ok(javascript.includes("from '/" + prefix + "/moss-pet.js'"));
  assert.ok(javascript.includes('https://getmoss.pages.dev/' + prefix + '/moss-pet.js'));
  assert.equal(read(prefix + '/moss-pet.js'), readFileSync(join(component,'moss-pet.js'), 'utf8'));
  assert.ok(read('_headers').replaceAll('\r','').includes('/' + prefix + '/*\n  Access-Control-Allow-Origin: *'));
  assert.match(read(prefix + '/LICENSE'), /MIT License/);
});

test('all picker entries use the same live artists as the embed', async () => {
  const {petNames, petGroups, normalizeLook, MossPet} = await import('./dist/' + prefix + '/moss-pet.js');
  const names = Object.values(petGroups).flat();
  assert.equal(new Set(names).size, 40);
  assert.deepEqual(petNames.slice().sort(), names.sort());
  assert.match(javascript, /petGroups as groups/);
  assert.equal(normalizeLook({eyeSize: 3}).eyeSize, 1.25);
  for (const attr of ['eye-color', 'coat-color', 'ear-color', 'ear-size', 'eye-size'])
    assert.ok(MossPet.observedAttributes.includes(attr));
  assert.ok(!existsSync(join('dist',prefix,'assets')));
  assert.doesNotMatch(html + javascript, /asset-base|\/portraits\/|\/showcase\//);
  assert.doesNotMatch(read(prefix + '/moss-pet.js'), /\.webp|new Image\(/);
});

test('all five hosted versions include their runtime files and CORS headers', () => {
  const headers = read('_headers').replaceAll('\r','');
  for (const [version, pkg, dirs] of [
    [prefix, component, ['art','sounds']],
    ['v0.4.0', dirname(fileURLToPath(import.meta.resolve('moss-pet-v4'))), ['art','sounds']],
    ['v0.3.0', dirname(fileURLToPath(import.meta.resolve('moss-pet-v3'))), ['art','sounds']],
    ['v0.2.0', dirname(fileURLToPath(import.meta.resolve('moss-pet-v2'))), ['assets','art','sounds']],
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

test('the npm command, self-hosted archive and native downloads are discoverable', () => {
  assert.match(html, /<code id="quick-command">npm install getmoss<\/code>/);
  assert.ok(html.includes('https://www.npmjs.com/package/getmoss'));
  assert.match(javascript, /import 'getmoss'/);
  const tar = readFileSync(join('dist', prefix, 'getmoss-' + version + '.tgz'));
  assert.equal(tar.readUInt16BE(0), 0x1f8b);
  for (const link of ['Moss-Android.apk', 'windows-x64-Setup.exe', 'macos-universal.zip',
    'linux-x64.deb', 'linux-x64.tar.gz', 'SHA256SUMS', 'buymeacoffee.com/ryanlovescaffeine'])
    assert.ok(html.includes(link));
});

test('all local links have destinations and all assets are included', () => {
  for (const [,anchor] of html.matchAll(/href="#([^"]+)"/g))
    assert.ok(html.includes('id="' + anchor + '"'),anchor);
  for (const [,file] of html.matchAll(/(?:href|src)="\/([^"]+)"/g))
    assert.ok(readFileSync(join('dist',file)).length>0, file);
  assert.ok(readFileSync('dist/meadow.png').length > 0);
});
