import '/v0.4.0/moss-pet.js';
import {createPainter} from '/v0.4.0/art/paint.js';
import {createMotion} from '/v0.4.0/art/motion.js';

const get = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const pet = get('moss-pet');
const stage = get('#field');
const strip = get('#pets');
const roster = get('#roster');
const companions = ['Midnight','Ducky','Snorlax','Moss','Clover','Inky','Ayush','Pip',
  'Puck','Waffle','Maple','Ember','Boba','Soot','Skipper','Lark','Pipkin','Bramble'];
const gentle = matchMedia('(prefers-reduced-motion: reduce)');
const touchscreen = matchMedia('(pointer: coarse)');
const settings = all('.settings input[type=range]');
const toy = get('#toy');
const voice = get('#voice');
const mark = (items, key, value) => items.forEach(b =>
  b.setAttribute('aria-pressed', String(b.dataset[key] === value)));
const use = (el, name) => el.querySelector('use').setAttribute('href', '#i-' + name);
const storageKey = 'moss.playground';
let saved;
try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { /* Storage is optional. */ }
for (const input of settings) {
  const value = saved?.[input.id];
  if (Number.isFinite(value) && value >= +input.min && value <= +input.max) input.value = value;
}
if (typeof saved?.yarn === 'boolean') toy.checked = saved.yarn;
// A shared link describes the whole look. A pet-only link always uses Original.
const params = new URL(location.href).searchParams;
const shared = params.has('pet') || params.has('variant');
const requested = shared ? params.get('pet')?.toLowerCase() : saved?.pet;
let name = companions.find(n => n.toLowerCase() === requested) || companions[0];
let variant = (shared ? params.get('variant') : saved?.variant) === 'anime' ? 'anime' : 'original';
let mode = 'page';
let asleep = false, paused = false, played = false, copied;
const openDialog = () => get('dialog[open]');
const sampleCanvas = portrait();

function remember() {
  const choices = {pet: name.toLowerCase(), variant, yarn: toy.checked};
  for (const input of settings) choices[input.id] = +input.value;
  try { localStorage.setItem(storageKey, JSON.stringify(choices)); } catch { /* Private browsing. */ }
}

function portrait() {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = canvas.height = 272;
  return canvas;
}

function copyPortrait(source, target) {
  const context = target.getContext('2d');
  context.clearRect(0, 0, target.width, target.height);
  context.drawImage(source, 0, 0);
}

function makePicker() {
  get('.portrait').append(sampleCanvas);
  for (const area of [strip, roster]) {
    area.replaceChildren(...companions.map(title => {
      const button = document.createElement('button');
      button.setAttribute('aria-label', title);
      button.dataset.name = title;
      button.title = title;
      button.append(portrait());
      if (area === roster) button.append(title);
      button.onclick = () => {
        name = title;
        if (area === roster) get('#gallery').close();
        select();
      };
      return button;
    }));
  }
  paintPicker();
}

function paintPicker() {
  // Draw each companion once per style and reuse its pose in the gallery.
  const pose = createMotion().pose;
  companions.forEach((title, i) => {
    const canvas = strip.children[i].firstElementChild;
    const kitten = title === 'Snorlax' || title === 'Soot';
    createPainter(canvas)(title.toLowerCase(), kitten ? {...pose, facing:.93} : pose, variant);
    copyPortrait(canvas, roster.children[i].firstElementChild);
  });
}

function reveal() {
  const active = strip.children[companions.indexOf(name)];
  const left = active.offsetLeft - strip.offsetLeft;
  if (left < strip.scrollLeft - 2 || left > strip.scrollLeft + strip.clientWidth - active.offsetWidth + 2) {
    strip.scrollTo({left:left - (strip.clientWidth - active.offsetWidth)/2, behavior:'instant'});
  }
}
function page(by) {
  const max = strip.scrollWidth - strip.clientWidth;
  const step = strip.children[1].offsetLeft - strip.children[0].offsetLeft;
  const width = Math.round(strip.clientWidth / step) * step;
  const goal = by > 0 && strip.scrollLeft >= max - 3 ? 0 :
    by < 0 && strip.scrollLeft < 3 ? max : strip.scrollLeft + by * width;
  strip.scrollTo({left:goal,behavior:gentle.matches?'instant':'smooth'});
}

function renderCode() {
  const flags = [mode === 'local' && 'mode="local"', toy.checked && 'yarn', voice.checked && 'sound'].filter(Boolean);
  const options = settings.map(e => e.id + '="' + e.value + '"').concat(flags).join(' ');
  const tag = '<moss-pet pet="' + name.toLowerCase() + '" variant="' + variant + '" ' + options + '></moss-pet>';
  const html = mode === 'page' ? tag : '<div style="position:relative; height:360px">\n  ' + tag + '\n</div>';
  get('#snippet').textContent = '<script type="module" src="https://getmoss.pages.dev/v0.4.0/moss-pet.js"></script>\n' + html;
  get('#help').textContent = mode === 'page' ?
    'Follows the pointer across the page. Links and buttons stay clickable.' :
    'Stays inside a 360 px section. Change its height to fit your layout.';
  copyLabel('Copy code');
}

function fit() {
  const h = stage.clientHeight, w = stage.clientWidth;
  const mobile = w <= 670;
  const cap = Math.min(w * .285, h * .255, 185);
  const size = Math.round(Math.min(cap, +get('#size').value * (mobile ? 1.31 : 1.79)));
  const top = get('.gestures').getBoundingClientRect().bottom - stage.getBoundingClientRect().top;
  const ideal = get('main').clientHeight * (mobile ? .622 : .64);
  const home = Math.round(Math.min(h - .67 * size, Math.max(top + size * .68, ideal)));
  pet.setAttribute('home-y', (home / h).toFixed(4));
  pet.setAttribute('size',size);
  const hint = get('#hint');
  const radius = Math.min(34,Math.max(14,size * .21));
  const label = parseFloat(getComputedStyle(hint).fontSize);
  hint.style.top = home + (mobile ? -size * .51 : size * .28 - radius * .25 - label * 1.8) + 'px';
  hint.style.left = w / 2 + size * (mobile ? 1.2 : .9) + (mobile ? 0 : radius + 4) + 'px';
  hint.hidden = !toy.checked || gentle.matches || paused || (mobile && w < 380);
  reveal();
}

function adjust() {
  const [size,speed,hue] = settings.map(e => Number(e.value));
  const labels = [size+' px',speed.toFixed(1)+'×',hue+'°'];
  settings.forEach((e,i) => get('output[for='+e.id+']').value = labels[i]);
  pet.setAttribute('speed',speed);
  pet.setAttribute('hue',hue);
  pet.toggleAttribute('yarn',toy.checked);
  pet.toggleAttribute('sound',voice.checked);
  const sample = get('.portrait');
  sample.style.filter = 'hue-rotate(' + hue + 'deg)';
  sample.style.transform = 'scale(' + Math.min(1.18, .52 + size / 190) + ')';
  iconButton('sound',voice.checked,voice.checked?'volume':'mute',voice.checked?'Turn sound off':'Turn sound on');
  fit();
  renderCode();
}

function select(initial = false) {
  const url = new URL(location.href);
  if (!initial || shared || name !== companions[0] || variant !== 'original') {
    url.searchParams.set('pet', name.toLowerCase());
    if (variant === 'anime' || params.has('variant')) url.searchParams.set('variant', variant);
    else url.searchParams.delete('variant');
  }
  if (url.href !== location.href) history.replaceState(history.state, '', url);
  if (!initial) remember();
  mark(all('[data-name]'), 'name', name);
  mark(all('[data-variant]'), 'variant', variant);
  for (const el of all('#who,.chosen')) el.textContent = name;
  copyPortrait(strip.children[companions.indexOf(name)].firstElementChild, sampleCanvas);
  pet.setAttribute('pet', name.toLowerCase());
  pet.setAttribute('variant', variant);
  pet.home();
  setNap(false);
  resetHint();
  adjust();
}

function setNap(value) {
  asleep = value;
  const nap = get('[data-act=sleep]');
  use(nap, value ? 'sun':'moon');
  nap.querySelector('span').textContent = value?'Wake':'Nap';
  nap.setAttribute('aria-pressed',String(value));
}
function iconButton(id,on,icon,text) {
  const button = get('#'+id);
  button.title = text;
  button.setAttribute('aria-label',text);
  button.setAttribute('aria-pressed',String(on));
  use(button,icon);
}
function sync() {
  pet.toggleAttribute('paused', paused || !!openDialog());
  iconButton('motion',paused,paused?'play':'pause',paused?'Resume motion':'Pause motion');
  get('#move').textContent = gentle.matches ? 'Use the buttons to play with' :
    touchscreen.matches ? 'Tap the grass to lead' : 'Move your cursor to lead';
  get('#where').textContent = gentle.matches ? '.' : touchscreen.matches ? '. Tap again to play.' : '. Click to see a swat.';
  fit();
}
function resetHint() {
  played = false;
  get('#hint').classList.remove('used');
}
function clearHint() {
  if (played) return;
  played = true;
  get('#hint').classList.add('used');
}

function copyLabel(label) {
  const button = get('#copy-code');
  button.querySelector('span').textContent = label;
  use(button, label === 'Copied!' ? 'check' : 'copy');
}
get('#copy-code').onclick = async () => {
  const snippet = get('#snippet');
  try {
    await navigator.clipboard.writeText(snippet.textContent);
    copyLabel('Copied!');
  } catch {
    const range = document.createRange();
    range.selectNodeContents(snippet);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copyLabel('Select & copy');
  }
  clearTimeout(copied);
  copied = setTimeout(() => copyLabel('Copy code'), 2400);
};

for (const button of all('[data-open]')) button.onclick = () => {
  openDialog()?.close();
  const panel = get('#'+button.dataset.open);
  panel.showModal();
  if (panel === get('#gallery')) panel.querySelector('[aria-pressed=true]').focus();
  sync();
};
for (const panel of all('dialog')) {
  panel.addEventListener('close', sync);
  for (const button of panel.querySelectorAll('.close,.done')) button.onclick = () => panel.close();
  panel.onclick = e => {
    const r = panel.getBoundingClientRect();
    if (e.target === panel && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) panel.close();
  };
}

for (const button of all('[data-act]')) button.onclick = () => {
  if (paused) { paused = false; sync(); }
  if (button.dataset.act === 'sleep' && asleep) {
    setNap(false);
    pet.follow();
  } else pet.play(button.dataset.act);
};
for (const button of all('[data-variant]')) button.onclick = () => {
  if (variant === button.dataset.variant) return;
  variant = button.dataset.variant;
  paintPicker();
  select();
};
for (const button of all('[data-mode]')) button.onclick = () => {
  mode = button.dataset.mode;
  mark(all('[data-mode]'), 'mode', mode);
  renderCode();
};
get('#prev').onclick = () => page(-1);
get('#next').onclick = () => page(1);
get('#home').onclick = () => { pet.home(); setNap(false); resetHint(); };
get('#sound').onclick = () => {
  voice.checked = !voice.checked;
  adjust();
  if (voice.checked && !paused) pet.play('wave');
};
get('#motion').onclick = () => { paused = !paused; sync(); };
for (const input of all('.settings input')) {
  input.oninput = adjust;
  if (input !== voice) input.onchange = remember;
}
get('#reset').onclick = () => {
  settings.forEach(s => s.value = s.defaultValue);
  toy.checked = true;
  voice.checked = false;
  if (variant !== 'original') {
    variant = 'original';
    paintPicker();
  }
  select();
};
stage.addEventListener('pointermove', clearHint, {passive:true});
stage.addEventListener('pointerdown', clearHint, {passive:true});
pet.addEventListener('moss-action', e => setNap(e.detail.action === 'sleep'));
pet.addEventListener('moss-yarn', e => {
  clearHint();
  if (['grab','throw'].includes(e.detail.event)) setNap(false);
});
pet.addEventListener('moss-error', () => {
  get('#notice').textContent = 'Couldn’t load this pet. Try another one.';
});
pet.addEventListener('moss-ready', () => get('#notice').textContent = '');
makePicker();
select(true);
sync();
new ResizeObserver(fit).observe(stage);
document.fonts.ready.then(fit);
gentle.addEventListener('change',sync);
touchscreen.addEventListener('change',sync);
