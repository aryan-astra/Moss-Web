import {cpSync, readFileSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const source = join(root, 'public');
const dist = join(root, 'dist');
const scripts = readFileSync(join(source, 'play.js'), 'utf8');
mkdirSync(dist, {recursive:true});
cpSync(source, dist, {recursive:true});

// Every embed URL is immutable. Older versions still use their own graphics.
for (const [dependency, parts] of [
  ['moss-pet-v1', ['assets']],
  ['moss-pet-v2', ['assets','art','sounds']],
  ['moss-pet-v3', ['art','sounds']],
  ['@aryan-astra/moss-pet', ['art','sounds']],
]) {
  const component = dirname(fileURLToPath(import.meta.resolve(dependency)));
  const {version} = JSON.parse(readFileSync(join(component,'package.json')));
  const folder = 'v' + version;
  if (dependency === '@aryan-astra/moss-pet' && !scripts.includes('/' + folder + '/moss-pet.js')) {
    throw new Error('The embed and dependency versions must agree');
  }
  for (const part of ['moss-pet.js', 'LICENSE', ...parts]) {
    cpSync(join(component, part), join(dist,folder,part), {recursive:true});
  }
  console.log('Bundled ' + folder);
}
