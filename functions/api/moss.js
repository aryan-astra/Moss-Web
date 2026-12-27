import {readMetadata} from '../../public/release.js';

export async function onRequestGet({request, waitUntil}) {
  // One cache key per site. Never forward query strings, cookies or credentials.
  const key = new Request(new URL('/api/moss', request.url));
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit;

  const info = await readMetadata();
  const complete = info.stars !== undefined && info.release && info.npm;
  // Shared GitHub quotas can temporarily leave either response empty. Keep
  // the last complete public result separate so clients can still retry.
  const backup = new Request(key.url + '?last-complete');
  if (complete) {
    waitUntil(cache.put(backup, Response.json({...info, checked:Date.now()}, {
      headers:{'Cache-Control':'public, max-age=86400'},
    })));
  } else {
    const prior = await cache.match(backup);
    if (prior) info.previous = await prior.json();
  }
  const response = Response.json(info, {headers: {
    'Cache-Control': complete ? 'public, max-age=60, s-maxage=240' : 'public, max-age=20',
    'X-Content-Type-Options': 'nosniff',
  }});
  waitUntil(cache.put(key, response.clone()));
  return response;
}
