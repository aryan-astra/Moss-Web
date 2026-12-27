const repo = 'https://api.github.com/repos/aryan-astra/Moss';
const releases = 'https://github.com/aryan-astra/Moss/releases';
export const isCount = value => Number.isSafeInteger(value) && value >= 0;
export const isVersion = value => typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value);

function filenames(version) {
  const base = 'Moss-' + version;
  return {
    windows: base + '-windows-x64-Setup.exe',
    macos: base + '-macos-universal.zip',
    linux: base + '-linux-x64.deb',
    portable: base + '-linux-x64.tar.gz',
    android: 'Moss-Android.apk',
    macHash: base + '-macos-universal.sha256',
    linuxHash: base + '-linux-x64.sha256',
    windowsHash: base + '-windows-x64.sha256',
    checksums: 'SHA256SUMS',
  };
}

// Only publish links to completed uploads with the names used by Moss CI.
// Repository descriptions, asset URLs and arbitrary filenames never enter the DOM.
export function publicRelease(data) {
  if (data?.draft !== false || data.prerelease !== false || !Array.isArray(data.assets)) return;
  const version = typeof data.tag_name === 'string' && data.tag_name.slice(1);
  if (!isVersion(version) || data.tag_name !== 'v' + version) return;
  const uploaded = new Set(data.assets
    .filter(asset => asset?.state === 'uploaded' && isCount(asset.size) && asset.size > 0)
    .map(asset => asset.name));
  const files = Object.entries(filenames(version))
    .filter(([, name]) => uploaded.has(name)).map(([key]) => key);
  if (files.length) return {version, files};
}

export function releaseLinks(release) {
  if (!isVersion(release?.version) || !Array.isArray(release.files)) return {};
  const tag = 'v' + release.version;
  const links = {notes: releases + '/tag/' + tag};
  for (const [key, name] of Object.entries(filenames(release.version))) {
    if (release.files.includes(key)) links[key] = releases + '/download/' + tag + '/' + name;
  }
  return links;
}

// A failed request should never blank another source's data. The same parser
// handles local static previews and the Pages cache's public API fallback.
export async function readMetadata(known = {}, request = fetch) {
  const result = {};
  const read = async (url, save) => {
    try {
      const response = await request(url, {
        redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(3500),
        headers: typeof window === 'undefined' ? {'User-Agent':'Moss-Web'} : {},
      });
      if (response.ok) save(await response.json());
    } catch { /* Preserve working links when a service is offline. */ }
  };
  await Promise.all([
    !isCount(known.stars) && read(repo, data => {
      if (isCount(data?.stargazers_count)) result.stars = data.stargazers_count;
    }),
    !known.release && read(repo + '/releases/latest', data => {
      const release = publicRelease(data);
      if (release) result.release = release;
    }),
    !isVersion(known.npm) && read('https://registry.npmjs.org/getmoss/latest', data => {
      if (data?.name === 'getmoss' && isVersion(data.version)) result.npm = data.version;
    }),
  ]);
  return result;
}
