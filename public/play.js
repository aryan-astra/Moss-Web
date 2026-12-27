import {petNames, petLabels, petGroups as groups, normalizeLook} from '/v0.5.0/moss-pet.js';
import {createPainter} from '/v0.5.0/art/paint.js';
import {createMotion} from '/v0.5.0/art/motion.js';
import {createStudio} from './motion.js';
import {watchUpdates} from './updates.js';

const get = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const pet = get('moss-pet');
const stage = get('#field');
const strip = get('#pets');
const roster = get('#roster');
const featured = ['midnight','ducky','snorlax','pip','tiger','moss','axolotl','puck'];
const companions = [...new Set([...featured.filter(id => petNames.includes(id)), ...petNames])];
const gentle = matchMedia('(prefers-reduced-motion: reduce)');
const touchscreen = matchMedia('(pointer: coarse)');
const settings = ['size','speed','hue'].map(id => get('#'+id));
const details = all('[data-look]');
const toy = get('#toy');
const voice = get('#voice');
const mark = (items, key, value) => items.forEach(b =>
  b.setAttribute('aria-pressed', String(b.dataset[key] === value)));
const use = (el, name) => el.querySelector('use').setAttribute('href', '#i-' + name);
const storageKey = 'moss.playground';
// Sound belongs to the visitor and stays separate from shared pet settings.
const soundKey = storageKey + '.sound';
try { voice.checked = localStorage.getItem(soundKey) !== 'off'; } catch { /* Keep the markup default. */ }
function saveSound() {
  try { localStorage.setItem(soundKey, voice.checked ? 'on' : 'off'); } catch { /* Private browsing. */ }
}
let saved;
try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { /* Storage is optional. */ }
// A pet-only link uses the natural palette and Original art, even if a
// different look is saved.
const params = new URL(location.href).searchParams;
const shared = params.has('pet') || params.has('variant') || params.has('look');
let preset;
if (shared) {
  try { preset = JSON.parse(params.get('look')); } catch { /* Use defaults for an incomplete link. */ }
} else preset = saved;
let look = normalizeLook(shared ? preset : saved?.look);
let appearance;
for (const input of settings) {
  const value = preset?.[input.id];
  if (Number.isFinite(value) && value >= +input.min && value <= +input.max) input.value = value;
}
if (typeof preset?.yarn === 'boolean') toy.checked = preset.yarn;
const requested = shared ? params.get('pet')?.toLowerCase() : saved?.pet;
let name = companions.includes(requested) ? requested : companions[0];
let variant = (shared ? params.get('variant') : saved?.variant) === 'anime' ? 'anime' : 'original';
let mode = 'page';
let install = 'hosted';
let moduleURL = 'https://getmoss.pages.dev/v0.5.0/moss-pet.js';
get('#module-url').textContent = moduleURL;
get('#npm-command').textContent = get('#quick-command').textContent;
for (const label of all('[data-npm-version]')) label.textContent = moduleURL.split('/')[3];
get('#npm-import').textContent = "import 'getmoss';";
let paused = false, busyTimer;
const openDialog = () => get('dialog[open]');
const sampleCanvas = portrait();

function customLook() {
  return Object.fromEntries(Object.entries(look).filter(([,value]) => value != null && value !== 1));
}
function shareURL(url, initial = false) {
  const data = customLook();
  for (const input of settings) {
    if (input.value !== input.defaultValue) data[input.id] = +input.value;
  }
  if (!toy.checked) data.yarn = false;
  const customized = Object.keys(data).length > 0;
  if (!initial || shared || customized || name !== companions[0] || variant !== 'original') {
    url.searchParams.set('pet', name);
    if (variant === 'anime' || params.has('variant')) url.searchParams.set('variant', variant);
    else url.searchParams.delete('variant');
    if (customized) url.searchParams.set('look', JSON.stringify(data));
    else url.searchParams.delete('look');
  }
  return url;
}
function saveSelection(initial = false) {
  const url = shareURL(new URL(location.href), initial);
  if (url.href !== location.href) history.replaceState(history.state, '', url);
  if (!initial) {
    const choices = {pet:name, variant, look, yarn:toy.checked};
    for (const input of settings) choices[input.id] = +input.value;
    try { localStorage.setItem(storageKey, JSON.stringify(choices)); } catch { /* Private browsing. */ }
  }
  appearance = JSON.stringify([variant, look, get('#hue').value]);
  for (const button of strip.children) {
    if (button.firstElementChild) fillPortrait(button);
  }
  get('#look-link').hidden = true;
}

function portrait(size = 272) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = canvas.height = size;
  return canvas;
}

// Share one painter and only allocate canvases for visible portraits.
const studio = portrait();
const paint = createPainter(studio);
const still = createMotion().pose;
function drawPortrait(target, id, pose = still) {
  paint(id, {...pose, look}, variant);
  const hue = Number(get('#hue').value);
  target.style.filter = hue ? 'hue-rotate(' + hue + 'deg)' : '';
  const context = target.getContext('2d');
  context.clearRect(0, 0, target.width, target.height);
  context.drawImage(studio, 0, 0, target.width, target.height);
}

function fillPortrait(button) {
  if (!button.firstElementChild) {
    button.prepend(portrait(button.parentNode === strip ? 160 : 256));
  }
  if (button.dataset.style !== appearance) {
    drawPortrait(button.firstElementChild, button.dataset.pet);
    button.dataset.style = appearance;
  }
}

// Only the hovered or focused pet moves. The settings sample walks continuously
// so changing the speed slider gives feedback while the meadow is paused.
let preview, frame;
function stopPreview() {
  if (!preview) return;
  cancelAnimationFrame(frame);
  drawPortrait(preview, preview.parentElement.dataset.pet ?? name);
  preview = null;
}

function animatePortrait(canvas) {
  if (paused || gentle.matches || document.hidden || preview === canvas) return;
  stopPreview();
  preview = canvas;
  const model = createMotion();
  const id = canvas.parentElement.dataset.pet ?? name;
  let last = performance.now();
  function step(now) {
    frame = requestAnimationFrame(step);
    if (now - last < 1000 / 30) return;
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    const speed = Number(get('#speed').value);
    const age = model.pose.time;
    const wave = canvas !== sampleCanvas && age < 1.45;
    model.step(dt, {
      age, speed, size:80, side:1, dx:38, dy:27, vx:98 * speed, vy:79 * speed,
      action:wave ? 'wave' : null, pressed:false, dragging:false,
    });
    drawPortrait(canvas, id, model.pose);
  }
  frame = requestAnimationFrame(step);
}

function makePicker() {
  get('.portrait').append(sampleCanvas);
  const visible = new IntersectionObserver(entries => {
    for (const {isIntersecting, target} of entries) {
      if (isIntersecting) fillPortrait(target);
      else if (preview?.parentElement === target) stopPreview();
    }
  });
  for (const area of [strip, roster]) {
    area.replaceChildren(...companions.map(id => {
      const title = petLabels[id];
      const button = document.createElement('button');
      button.setAttribute('aria-label', title);
      button.dataset.pet = id;
      button.title = title;
      if (area === roster) button.append(title);
      const start = () => {
        fillPortrait(button);
        animatePortrait(button.firstElementChild);
      };
      button.onpointerenter = e => { if (e.pointerType !== 'touch') start(); };
      button.onfocus = () => { if (button.matches(':focus-visible')) start(); };
      button.onpointerleave = button.onblur = () => {
        if (preview?.parentElement === button) stopPreview();
      };
      button.onclick = () => {
        name = id;
        if (area === roster) get('#gallery').close();
        select();
      };
      visible.observe(button);
      return button;
    }));
    area.onkeydown = browse;
  }
}

function browse(event) {
  const area = event.currentTarget;
  const items = [...area.children].filter(button => !button.hidden);
  const index = items.indexOf(event.target);
  if (index < 0 || event.altKey || event.metaKey || event.ctrlKey) return;
  const moves = {ArrowLeft:index - 1, ArrowRight:index + 1, Home:0, End:items.length - 1};
  if (area === roster) {
    const columns = getComputedStyle(roster).gridTemplateColumns.split(' ').length;
    moves.ArrowUp = index - columns;
    moves.ArrowDown = index + columns;
  }
  if (!Object.hasOwn(moves, event.key)) return;
  event.preventDefault();
  const next = items[Math.max(0, Math.min(items.length - 1, moves[event.key]))];
  event.target.tabIndex = -1;
  next.tabIndex = 0;
  next.focus();
}

const search = get('#search');
const groupButtons = all('[data-group]');
let group = 'all';
function filterPets() {
  stopPreview();
  const query = search.value.trim().toLowerCase();
  let count = 0, first, selected;
  for (const button of roster.children) {
    const id = button.dataset.pet;
    const matches = (group === 'all' || groups[group].includes(id)) &&
      (id.includes(query) || petLabels[id].toLowerCase().includes(query));
    button.hidden = !matches;
    button.tabIndex = -1;
    if (matches) {
      count++;
      first ??= button;
      if (name === id) selected = button;
    }
  }
  if (first) (selected ?? first).tabIndex = 0;
  get('#pet-count').textContent = count + (count === 1 ? ' pet' : ' pets');
  get('#empty').hidden = count !== 0;
  roster.scrollTop = 0;
  mark(groupButtons, 'group', group);
}
function resetGallery() {
  group = 'all';
  search.value = '';
  filterPets();
}
for (const button of groupButtons) button.onclick = () => {
  group = button.dataset.group;
  filterPets();
};
search.oninput = filterPets;
search.onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'Enter') {
    e.preventDefault();
    roster.querySelector('[tabindex="0"]')?.focus();
  }
};
get('#clear-search').onclick = () => { resetGallery(); search.focus(); };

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
  const values = customLook();
  const custom = details.filter(e => Object.hasOwn(values, e.dataset.look));
  const options = [...settings,...custom].map(e => e.id + '="' + e.value + '"').concat(flags).join(' ');
  const tag = '<moss-pet pet="' + name + '" variant="' + variant + '" ' + options + '></moss-pet>';
  const html = mode === 'page' ? tag : '<div style="position:relative; height:360px">\n  ' + tag + '\n</div>';
  const script = '<script type="module" src="' + moduleURL + '"></script>\n';
  get('#snippet').textContent = install === 'hosted' ? script + html : html;
  get('#help').textContent = mode === 'page' ?
    'Follows the pointer across the page. Links and buttons stay clickable.' :
    'Stays inside a 360 px section. Change its height to fit your layout.';
}

function fit() {
  const h = stage.clientHeight, w = stage.clientWidth;
  const mobile = w <= 670;
  const top = get('.intro').getBoundingClientRect().bottom - stage.getBoundingClientRect().top;
  // Magnify the default 80px embed for play, keeping space above for jumps
  // and headroom at the upper end of the slider on narrow screens.
  const requestedSize = Number(get('#size').value);
  const cap = Math.min(w * .39, (h - top) * .68, 220);
  const fraction = requestedSize <= 80 ? .86 * requestedSize / 80 : .86 + (requestedSize - 80) / 1000;
  const size = Math.max(32, Math.round(cap * fraction));
  const ideal = get('main').clientHeight * (mobile ? .622 : .64);
  const home = Math.round(Math.min(h - .67 * size, Math.max(top + size * .84, ideal)));
  pet.setAttribute('home-y', (home / h).toFixed(4));
  pet.setAttribute('size',size);
  const hint = get('#hint');
  const radius = Math.min(34,Math.max(14,size * .21));
  const label = parseFloat(getComputedStyle(hint).fontSize);
  const narrow = w <= 740;
  hint.style.top = home + (narrow ? -size * .51 : size * .28 - radius * .25 - label * 1.8) + 'px';
  const ball = w / 2 + size * .9;
  hint.style.left = (narrow ? Math.min(w - 58, ball + radius) : ball + radius + 4) + 'px';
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
  sample.style.transform = 'scale(' + Math.min(1.18, .52 + size / 190) + ')';
  if (preview !== sampleCanvas) drawPortrait(sampleCanvas, name);
  iconButton('sound',voice.checked,voice.checked?'volume':'mute',voice.checked?'Turn sound off':'Turn sound on');
  fit();
  renderCode();
}

function applyLook() {
  pet.look = look;
  for (const input of details) {
    const value = look[input.dataset.look];
    input.value = value ?? input.defaultValue;
    // Some WebKit builds expose color controls as text. Only sliders have outputs.
    if (input.getAttribute('type') === 'color') {
      input.parentElement.style.setProperty('--swatch', value ?? '');
      input.nextElementSibling.textContent = value ?? 'Natural';
      input.setAttribute('aria-description', value ?? 'Natural color');
    } else {
      const label = Math.round(value * 100) + '%';
      get('output[for='+input.id+']').value = label;
      input.setAttribute('aria-valuetext', label);
    }
  }
  get('#clear-colors').disabled = !look.coatColor && !look.eyeColor && !look.earColor;
}
function select(initial = false) {
  saveSelection(initial);
  mark(all('[data-pet]'), 'pet', name);
  for (const button of strip.children) {
    button.tabIndex = button.dataset.pet === name ? 0 : -1;
  }
  mark(all('[data-variant]'), 'variant', variant);
  for (const el of all('#who,.chosen')) el.textContent = petLabels[name];
  pet.setAttribute('pet', name);
  pet.setAttribute('variant', variant);
  applyLook();
  returnHome();
  adjust();
}

function setNap(value) {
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
  const dialog = openDialog();
  pet.toggleAttribute('paused', paused || !!dialog);
  if (paused || gentle.matches || document.hidden || !dialog?.contains(preview)) stopPreview();
  if (dialog?.id === 'settings') animatePortrait(sampleCanvas);
  iconButton('pause-play',paused,paused?'play':'pause',paused?'Resume motion':'Pause motion');
  get('#move').textContent = gentle.matches ? 'Use the buttons to play with' :
    touchscreen.matches ? 'Tap the grass to lead' : 'Move your cursor to lead';
  get('#where').textContent = gentle.matches ? '.' : touchscreen.matches ? '. Tap your pet for a pat.' : '. Click to swat. Scroll to roll.';
  get('#still-tip').hidden = !gentle.matches;
  fit();
}
function returnHome() {
  clearTimeout(busyTimer);
  pet.home();
  get('#hint').classList.remove('used');
}

function paintTricks() {
  for (const button of all('#tricks [data-act]')) {
    const action = button.dataset.act;
    if (!button.firstElementChild) button.prepend(portrait(200));
    const model = createMotion();
    model.step(.05, {
      action, age: action === 'roll' ? .23 : .52, speed:1, size:80, side:1,
      dx:0, dy:0, vx:0, vy:0, pressed:false, dragging:false,
    });
    drawPortrait(button.firstElementChild, name, model.pose);
  }
}

function copyButton(selector, target) {
  const button = get(selector);
  const label = button.querySelector('span');
  const original = label.textContent;
  let timer;
  button.onclick = async () => {
    if (target.id === 'look-link') target.value = shareURL(new URL(location.pathname, location.origin)).href;
    try {
      await navigator.clipboard.writeText(target.value ?? target.textContent);
      label.textContent = 'Copied!';
      use(button, 'check');
    } catch {
      if (target instanceof HTMLInputElement) {
        target.hidden = false;
        target.select();
      } else {
        const range = document.createRange();
        range.selectNodeContents(target);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      }
      label.textContent = 'Select & copy';
    }
    clearTimeout(timer);
    timer = setTimeout(() => { label.textContent = original; use(button,'copy'); }, 2400);
  };
}
copyButton('#copy-code', get('#snippet'));
copyButton('#share-look', get('#look-link'));
copyButton('#copy-url', get('#module-url'));
copyButton('#copy-install', get('#npm-command'));
copyButton('#quick-copy', get('#quick-command'));
copyButton('#copy-import', get('#npm-import'));

const viewer = get('#motion');
let showStudio;
function openPanel(id) {
  const panel = get('#'+id);
  if (panel.open) return;
  openDialog()?.close();
  if (panel === get('#tricks')) paintTricks();
  panel.showModal();
  if (panel === viewer) {
    showStudio ??= createStudio(panel, gentle, (id, style) => {
      name = id;
      variant = style;
      select();
    });
    showStudio(name, variant, get('#hue').value, paused, look);
    if (!location.hash) history.replaceState(history.state, '', '#motion');
  }
  if (panel === get('#gallery')) {
    resetGallery();
    roster.querySelector('[aria-pressed=true]').focus();
  }
  sync();
}
for (const button of all('[data-open]')) button.onclick = () => openPanel(button.dataset.open);
viewer.addEventListener('close', () => {
  if (location.hash === '#motion') history.replaceState(history.state, '', location.pathname + location.search);
});
addEventListener('hashchange', () => {
  if (location.hash === '#motion') openPanel('motion');
  else viewer.close();
});
for (const panel of all('dialog')) {
  panel.addEventListener('close', sync);
  for (const button of panel.querySelectorAll('.close,.done')) button.onclick = () => panel.close();
  panel.onclick = e => {
    const r = panel.getBoundingClientRect();
    if (e.target === panel && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) panel.close();
  };
}

for (const button of all('[data-act]')) button.onclick = () => {
  if (paused || openDialog()) {
    openDialog()?.close();
    paused = false;
    sync();
  }
  const action = button.dataset.act;
  if (action === 'sleep' && pet.sleeping) pet.follow();
  else pet.play(action);
};
for (const button of all('[data-variant]')) button.onclick = () => {
  if (variant === button.dataset.variant) return;
  variant = button.dataset.variant;
  select();
};
for (const button of all('[data-mode]')) button.onclick = () => {
  mode = button.dataset.mode;
  mark(all('[data-mode]'), 'mode', mode);
  renderCode();
};
for (const button of all('[data-install]')) button.onclick = () => {
  install = button.dataset.install;
  mark(all('[data-install]'), 'install', install);
  get('#hosted-guide').hidden = install !== 'hosted';
  get('#npm-guide').hidden = install !== 'npm';
  renderCode();
};
get('#prev').onclick = () => page(-1);
get('#next').onclick = () => page(1);
get('#home').onclick = returnHome;
get('#sound').onclick = () => {
  voice.checked = !voice.checked;
  saveSound();
  adjust();
  if (voice.checked && !paused) pet.play('wave');
};
get('#pause-play').onclick = () => { paused = !paused; sync(); };
for (const input of all('.editor input')) {
  input.oninput = () => {
    if (input.dataset.look) {
      look = normalizeLook({...look, [input.dataset.look]:input.value});
      applyLook();
    }
    adjust();
  };
  input.onchange = input === voice ? saveSound : () => saveSelection();
}
get('#clear-colors').onclick = () => {
  look = normalizeLook({eyeSize:look.eyeSize, earSize:look.earSize});
  applyLook();
  adjust();
  saveSelection();
};
get('#reset').onclick = () => {
  settings.forEach(s => s.value = s.defaultValue);
  look = normalizeLook();
  toy.checked = true;
  voice.checked = voice.defaultChecked;
  saveSound();
  variant = 'original';
  select();
};
stage.addEventListener('pointerdown', () => get('#hint').classList.add('used'), {passive:true});
pet.addEventListener('moss-sleep', e => setNap(e.detail.sleeping));
pet.addEventListener('moss-action', e => {
  clearTimeout(busyTimer);
  // The embed can wait indefinitely. Demonstrate a short wait in the playground.
  if (e.detail.action === 'busy') busyTimer = setTimeout(() => pet.follow(), 2000);
});
pet.addEventListener('moss-yarn', e => {
  if (['grab','throw'].includes(e.detail.event)) clearTimeout(busyTimer);
  get('#hint').classList.add('used');
});
pet.addEventListener('moss-error', () => {
  get('#notice').textContent = 'Couldn’t load this pet. Try another one.';
});
pet.addEventListener('moss-ready', () => get('#notice').textContent = '');
makePicker();
setNap(false);
select(true);
sync();
if (location.hash === '#motion') openPanel('motion');
new ResizeObserver(fit).observe(stage);
document.fonts.ready.then(fit);
gentle.addEventListener('change',sync);
touchscreen.addEventListener('change',sync);
document.addEventListener('visibilitychange',sync);

watchUpdates(async version => {
  // Only offer a new hosted snippet once its versioned module is actually
  // deployed. Installed npm packages and desktop apps have separate versions.
  const url = 'https://getmoss.pages.dev/v' + version + '/moss-pet.js';
  if (url === moduleURL) return;
  try {
    const response = await fetch(url, {
      method:'HEAD', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
      signal:AbortSignal.timeout(3500),
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('javascript')) return;
    moduleURL = url;
    get('#module-url').textContent = url;
    renderCode();
  } catch { /* The deployed embed is always available as a fallback. */ }
});
