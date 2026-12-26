import {cpSync, readFileSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {execFileSync} from 'node:child_process';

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
  ['moss-pet-v4', ['art','sounds']],
  ['getmoss', ['art','sounds']],
]) {
  const component = dirname(fileURLToPath(import.meta.resolve(dependency)));
  const {version} = JSON.parse(readFileSync(join(component,'package.json')));
  const folder = 'v' + version;
  if (dependency === 'getmoss' && !scripts.includes('/' + folder + '/moss-pet.js')) {
    throw new Error('The embed and dependency versions must agree');
  }
  for (const part of ['moss-pet.js', 'LICENSE', ...parts]) {
    cpSync(join(component, part), join(dist,folder,part), {recursive:true});
  }
  if (dependency === 'getmoss') {
    // Keep the registry-independent download in sync with the hosted module.
    const target = join(dist, folder);
    const args = ['pack', '--ignore-scripts', '--silent', '--pack-destination', target];
    if (!process.env.npm_execpath) throw new Error('Use npm run build to pack the hosted download.');
    execFileSync(process.execPath, [process.env.npm_execpath, ...args], {cwd: component});
  }
  console.log('Bundled ' + folder);
}
