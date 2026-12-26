import '/v0.1.0/moss-pet.js';

const get = selector => document.querySelector(selector);
const list = selector => [...document.querySelectorAll(selector)];
const slug = name => name.toLowerCase();
const pet = get('moss-pet');
const rail = get('.pets');
const art = name => '/portraits/' + slug(name) + '-' + variant + '.webp';
const companions = ['Snorlax','Moss','Pip','Lark','Inky','Clover','Puck','Waffle',
  'Maple','Ember','Boba','Soot','Skipper','Ayush','Pipkin','Bramble'];
const variants = list('[data-variant]');
const modes = list('[data-mode]');
const settings = list('.settings input');
const gentle = matchMedia('(prefers-reduced-motion: reduce)');
let name = companions[0], variant = 'anime', mode = 'page';
let nap = false, copied;
const mark = (group, active) => group.forEach(button =>
  button.setAttribute('aria-pressed', String(active === button)));

function renderCode() {
  const tag = '<moss-pet pet="' + slug(name) + '" variant="' + variant + '"' +
    (mode === 'local' ? ' mode="local"' : '') + '\n  size="' + get('#size').value +
    '" speed="' + get('#speed').value + '" hue="' + get('#hue').value + '"></moss-pet>';
  const body = mode === 'page' ? tag :
    '<div style="position:relative; height:360px">\n  ' + tag + '\n</div>';
  get('#snippet').textContent =
    '<script type="module" src="https://moss-web.pages.dev/v0.1.0/moss-pet.js"></script>\n' + body;
  get('#help').textContent = mode === 'page'
    ? 'Follows the pointer anywhere on the page. Links and buttons still work.'
    : 'Stays inside a 360 px playground. Adjust its height to suit your layout.';
  get('#copy-code span').textContent = 'Copy code';
}

function adjust() {
  const [size, speed, hue] = settings.map(s => +s.value);
  const display = [size + ' px', speed.toFixed(1) + '×', hue + '°'];
  settings.forEach((s, i) => get('output[for="' + s.id + '"]').value = display[i]);
  // The meadow is a magnified demonstration. Show relative size beside the sliders.
  scalePreview();
  pet.setAttribute('speed', speed);
  pet.setAttribute('hue', hue);
  const sample = get('#mini img');
  sample.style.filter = 'hue-rotate(' + hue + 'deg)';
  sample.style.height = (90 + size * .47) + 'px';
  renderCode();
}

function scalePreview() {
  const field = get('#field');
  const maximum = Math.min(203, field.clientWidth / 3.15, field.clientHeight / 2.42);
  pet.setAttribute('size', Math.round(Math.min(maximum, get('#size').value * 1.94)));
}
new ResizeObserver(scalePreview).observe(get('#field'));

function motion(paused) {
  if (paused) pet.pause(); else pet.resume();
  const label = (paused ? 'Resume' : 'Pause') + ' motion';
  const control = get('#motion');
  control.title = label;
  control.setAttribute('aria-label', label);
  control.querySelector('use').setAttribute('href', paused ? '#play' : '#pause');
}

function sleeping(value) {
  nap = value;
  const button = get('[data-act="sleep"]');
  button.setAttribute('aria-pressed', String(value));
  button.querySelector('span').textContent = value ? 'Wake' : 'Nap';
}

function choose() {
  const index = companions.indexOf(name);
  mark([...rail.children], rail.children[index]);
  mark(variants, get('[data-variant="' + variant + '"]'));
  get('#chosen').textContent = get('#who').textContent = name;
  get('#mini img').src = art(name);
  pet.setAttribute('pet', slug(name));
  pet.setAttribute('variant', variant);
  for (const image of rail.querySelectorAll('img')) image.src = art(image.dataset.name);
  sleeping(false);
  pet.follow();
  renderCode();
}

for (const title of companions) {
  const button = document.createElement('button');
  const thumb = new Image();
  thumb.alt = '';
  thumb.dataset.name = title;
  thumb.draggable = false;
  button.append(thumb, title);
  button.onclick = () => {
    name = title;
    choose();
    if (get('#field').getBoundingClientRect().bottom < 120)
      get('#playground').scrollIntoView({ block: 'center', behavior: gentle.matches ? 'instant' : 'smooth' });
  };
  rail.append(button);
}

function scroll(by) {
  const max = rail.scrollWidth - rail.clientWidth;
  const left = rail.scrollLeft;
  const step = rail.children[1].offsetLeft - rail.children[0].offsetLeft;
  const page = step * Math.round(rail.clientWidth / step);
  const goal = by > 0 && left >= max - 4 ? 0 :
    by < 0 && left < 4 ? max : left + by * page;
  rail.scrollTo({ left: goal, behavior: gentle.matches ? 'instant' : 'smooth' });
}

get('#prev').onclick = () => scroll(-1);
get('#next').onclick = () => scroll(1);
get('#motion').onclick = () => motion(!pet.hasAttribute('paused'));
for (const button of variants) button.onclick = () => { variant = button.dataset.variant; choose(); };
for (const button of modes) button.onclick = () => {
  mode = button.dataset.mode;
  mark(modes, button);
  renderCode();
};
for (const button of list('[data-act]')) button.onclick = () => {
  motion(false);
  if (button.dataset.act === 'sleep' && nap) {
    pet.follow();
    sleeping(false);
  } else pet.play(button.dataset.act);
};
pet.addEventListener('moss-action', event => sleeping(event.detail.action === 'sleep'));
pet.addEventListener('moss-error', () => {
  // Keep the normal component sheet as a fallback on a weak connection.
  if (pet.hasAttribute('asset-base')) pet.removeAttribute('asset-base');
  else get('#notice').textContent = 'Couldn’t load this pet. Try another one.';
});
pet.addEventListener('moss-ready', () => get('#notice').textContent = '');

for (const control of settings) control.oninput = adjust;
get('#reset').onclick = () => {
  settings.forEach(input => input.value = input.defaultValue);
  adjust();
};
get('#copy-code').onclick = async () => {
  const code = get('#snippet');
  const status = get('#copy-code span');
  try {
    await navigator.clipboard.writeText(code.textContent);
    status.textContent = 'Copied!';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(code);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = 'Select & copy';
  }
  clearTimeout(copied);
  copied = setTimeout(() => status.textContent = 'Copy code', 2400);
};
choose();
adjust();
