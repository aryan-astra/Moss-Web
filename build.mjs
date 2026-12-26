import {cpSync, readFileSync, readdirSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const source = join(root, 'public');
const dist = join(root, 'dist');
const legacy = dirname(fileURLToPath(import.meta.resolve('moss-pet-v1')));
const component = dirname(fileURLToPath(import.meta.resolve('@aryan-astra/moss-pet')));
const { version } = JSON.parse(readFileSync(join(component, 'package.json')));
const folder = 'v' + version;
if (!readFileSync(join(source, 'play.js'), 'utf8').includes('/' + folder + '/moss-pet.js')) {
  throw new Error('The embed and dependency versions must agree');
}
const output = join(dist, folder);
mkdirSync(output, {recursive:true});
cpSync(source, dist, {recursive:true});
// Keep previously copied snippets working on the original Pages hostname.
for (const part of ['moss-pet.js', 'assets', 'LICENSE']) {
  cpSync(join(legacy,part), join(dist, 'v0.1.0',part), {recursive:true});
}
for (const part of ['moss-pet.js', 'assets', 'art', 'sounds', 'LICENSE']) {
  cpSync(join(component, part), join(output, part), {recursive:true});
}
const images = readdirSync(join(output, 'assets')).filter(n => n.endsWith('.webp'));
if (images.length !== 32 || images.some(n => !readdirSync(join(dist,'portraits')).includes(n))) {
  throw new Error('Missing pet art or thumbnails');
}
console.log('Built the playground with ' + folder + ' and ' + images.length + ' sprite sheets.');
