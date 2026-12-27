import {isCount, isVersion, readMetadata, releaseLinks} from './release.js';

function showStars(count) {
  const link = document.querySelector('.github');
  const full = count.toLocaleString('en-US');
  const label = 'Star Moss on GitHub · ' + full + (count === 1 ? ' star' : ' stars');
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

async function metadata() {
  let data = {};
  // The local static server has no Pages Functions. Published sites share
  // cached requests, falling back to public data only for absent fields.
  if (location.protocol === 'https:') {
    try {
      const response = await fetch('/api/moss', {
        credentials:'omit', redirect:'error', signal:AbortSignal.timeout(5000),
      });
      if (response.ok) {
        const info = await response.json();
        if (isCount(info?.stars)) data.stars = info.stars;
        if (releaseLinks(info?.release).notes) data.release = info.release;
        if (isVersion(info?.npm)) data.npm = info.npm;
      }
    } catch { /* A static mirror can still reach the public APIs. */ }
  }
  return Object.assign(data, await readMetadata(data));
}

export function watchUpdates(onPackage) {
  let next = 0;
  async function refresh() {
    if (document.hidden || Date.now() < next) return;
    next = Date.now() + 240000;
    const info = await metadata();
    if (isCount(info.stars)) showStars(info.stars);
    if (info.release) showRelease(info.release);
    if (info.npm) {
      for (const label of document.querySelectorAll('[data-npm-version]')) {
        label.textContent = 'v' + info.npm;
      }
      onPackage(info.npm);
    }
    if (!isCount(info.stars) || !info.release || !info.npm) next = Date.now() + 60000;
  }
  refresh();
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('online', () => { next = 0; refresh(); });
  setInterval(refresh, 60000);
}
