import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isCount, publicRelease, readMetadata, releaseLinks} from './public/release.js';

const checked = name => ({name, size:42, state:'uploaded', browser_download_url:'https://example.org/'});
const release = {
  tag_name:'v12.3.4', draft:false, prerelease:false,
  assets:['Moss-12.3.4-windows-x64-Setup.exe', 'Moss-12.3.4-macos-universal.zip',
    'Moss-12.3.4-linux-x64.deb', 'Moss-12.3.4-linux-x64.tar.gz', 'Moss-Android.apk',
    'Moss-12.3.4-macos-universal.sha256', 'Moss-12.3.4-linux-x64.sha256',
    'Moss-12.3.4-windows-x64.sha256', 'SHA256SUMS'].map(checked),
};

test('a published tag resolves only exact assets under Moss on GitHub', () => {
  const links = releaseLinks(publicRelease(release));
  assert.equal(links.notes, 'https://github.com/aryan-astra/Moss/releases/tag/v12.3.4');
  const keys = ['windows','macos','linux','portable','android','macHash','linuxHash','windowsHash','checksums'];
  keys.forEach((key, i) => assert.equal(links[key],
    'https://github.com/aryan-astra/Moss/releases/download/v12.3.4/' + release.assets[i].name));
});

test('drafts, prereleases, missing files and unsafe release metadata cannot become links', () => {
  for (const invalid of [{draft:true},{prerelease:true},{assets:null},{tag_name:'v2/../3'},
    {tag_name:'v2.3.4-beta'}, {tag_name:'x12.3.4'}, {tag_name:null}])
    assert.equal(publicRelease({...release, ...invalid}), undefined);
  assert.deepEqual(releaseLinks({version:'1.0.0/..', files:['macos']}), {});
  const data = publicRelease({...release, assets:[
    {...release.assets[0], state:'open'}, {...release.assets[1], size:0}, release.assets[3],
    checked('Moss-1.0.0-linux-x64.deb'), checked('../../another.exe'), null,
  ]});
  assert.deepEqual(data.files, ['portable']);
});

test('unavailable endpoints are independent and zero is a real star count', async () => {
  for (const invalid of [-1, NaN, '6', 2.5, 2**53, null]) assert.equal(isCount(invalid), false);
  const data = await readMetadata({}, async (url, options) => {
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal(options.redirect, 'error');
    if (url.endsWith('/releases/latest')) throw new Error('offline');
    if (url.includes('npmjs.org')) return Response.json({name:'getmoss',version:'0.6.0'});
    return Response.json({stargazers_count:0});
  });
  assert.deepEqual(data, {stars:0, npm:'0.6.0'});
  const urls = [];
  const second = await readMetadata(data, async url => {
    urls.push(url);
    return Response.json(release);
  });
  assert.deepEqual(urls, ['https://api.github.com/repos/aryan-astra/Moss/releases/latest']);
  assert.equal(second.release.version, '12.3.4');
  assert.deepEqual(await readMetadata({}, async () => Response.json({}, {status:403})), {});
});
