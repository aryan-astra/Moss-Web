import {isCount, isVersion, readMetadata, releaseLinks} from './release.js';

function showStars(count, previous = false) {
  const link = document.querySelector('.github');
  const full = count.toLocaleString('en-US');
  const label = 'Star Moss on GitHub · ' + full + (count === 1 ? ' star' : ' stars') +
    (previous ? ' (last checked)' : '');
  link.title = label;
  link.setAttribute('aria-label', label);
  link.classList.toggle('wide', count >= 100);
  document.querySelector('#stars').textContent = count < 10000 ? full :
    count.toLocaleString('en-US', {notation:'compact',maximumFractionDigits:1});
}

function showRelease(release) {
  const links = releaseLinks(release);
  if (!links.notes) return;
  for (const label of document.querySelectorAll('[data-release]')) {
    label.textContent = 'v' + release.version;
  }
  for (const link of document.querySelectorAll('a[data-file]')) {
    const file = link.dataset.file;
    // Keep a working download during a partial rollout. Never present a
    // previous checksum list as belonging to the new release.
    if (file === 'checksums') link.hidden = !links.checksums;
    if (links[file]) link.href = links[file];
    const preview = link.querySelector('.preview');
    if (preview) preview.hidden = !link.pathname.includes('/v2.7.1/');
    const detail = link.querySelector('small:not(.preview)');
    if (!detail) continue;
    detail.dataset.original ??= detail.textContent;
    const tag = link.pathname.split('/').at(-2);
    detail.textContent = (links[file] ? '' : tag + ' · ') + detail.dataset.original;
  }
}

const storageKey = 'moss.publicMetadata';

function restore(info) {
  const age = Date.now() - info?.checked;
  if (!Number.isFinite(age) || age < 0 || age > 86400000) return;
  if (isCount(info.stars)) showStars(info.stars, true);
  if (info.release) showRelease(info.release);
  if (isVersion(info.npm)) showPackage(info.npm);
}

function showPackage(version) {
  for (const label of document.querySelectorAll('[data-npm-version]')) {
    label.textContent = 'v' + version;
  }
}

async function metadata() {
  const data = {};
  // The local static server has no Pages Functions. Published sites share
  // cached requests, falling back to public data only for absent fields.
  if (location.protocol === 'https:') {
    try {
      const response = await fetch('/api/moss', {
        credentials:'omit', redirect:'error', signal:AbortSignal.timeout(5000),
      });
      if (response.ok) {
        const info = await response.json();
        if (info?.previous && !document.querySelector('#stars').textContent) restore(info.previous);
        if (isCount(info?.stars)) data.stars = info.stars;
        if (releaseLinks(info?.release).notes) data.release = info.release;
        if (isVersion(info?.npm)) data.npm = info.npm;
      }
    } catch { /* A static mirror can still reach the public APIs. */ }
  }
  return Object.assign(data, await readMetadata(data));
}

export function watchUpdates(onPackage) {
  try { restore(JSON.parse(sessionStorage.getItem(storageKey))); } catch { /* Storage is optional. */ }
  let next = 0;
  let pending;
  // A fast click on first paint should use the release we are fetching.
  // Keep normal link behavior for new tabs, context menus and modified clicks.
  function earlyClick(event) {
    const link = event.target.closest('a[data-file]');
    if (!link || event.defaultPrevented || event.button || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    pending?.removeAttribute('aria-busy');
    pending = link;
    link.setAttribute('aria-busy','true');
  }
  document.addEventListener('click', earlyClick);

  async function refresh() {
    if (document.hidden || Date.now() < next) return;
    next = Date.now() + 240000;
    const info = await metadata();
    if (isCount(info.stars)) showStars(info.stars);
    if (info.release) showRelease(info.release);
    if (info.npm) {
      showPackage(info.npm);
      // Firefox and WebKit can cancel a pending module check when a file
      // download navigates. Verify a changed embed before replaying the click.
      await onPackage(info.npm);
    }
    document.removeEventListener('click', earlyClick);
    if (pending) {
      pending.removeAttribute('aria-busy');
      if (pending.getClientRects().length && !document.hidden) pending.click();
      pending = null;
    }
    if (isCount(info.stars) && info.release && info.npm) {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({...info, checked:Date.now()}));
      } catch { /* Storage is optional. */ }
    } else next = Date.now() + 60000;
  }
  refresh();
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('online', () => { next = 0; refresh(); });
  setInterval(refresh, 60000);
}
