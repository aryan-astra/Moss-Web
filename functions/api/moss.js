import {readMetadata} from '../../public/release.js';

export async function onRequestGet({request, waitUntil}) {
  // One cache key per site. Never forward query strings, cookies or credentials.
  const key = new Request(new URL('/api/moss', request.url));
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit;

  const info = await readMetadata();
  const complete = info.stars !== undefined && info.release && info.npm;
  const response = Response.json(info, {headers: {
    'Cache-Control': complete ? 'public, max-age=60, s-maxage=240' : 'public, max-age=20',
    'X-Content-Type-Options': 'nosniff',
  }});
  waitUntil(cache.put(key, response.clone()));
  return response;
}
