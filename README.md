# Moss Web

[Play with Moss](https://getmoss.pages.dev/) · [npm](https://www.npmjs.com/package/getmoss) · [Windows, macOS, Linux and Android](https://github.com/aryan-astra/Moss/releases/latest) · [★ Star Moss](https://github.com/aryan-astra/Moss) · [Donate](https://buymeacoffee.com/ryanlovescaffeine)

Choose from 40 companions. Move the pointer to lead, click the grass to swat, drag to reach with both paws or tap the pet to give it a pat. Try [Midnight](https://getmoss.pages.dev/?pet=midnight) or [Anime Inky](https://getmoss.pages.dev/?pet=inky&variant=anime). Use **Customize** to change colors, eye and ear sizes, movement, yarn and sound. Share the resulting URL. [Movement Studio](https://getmoss.pages.dev/#motion) lets you turn your pet and scrub through each action.

![Midnight waving in the summer meadow](public/meadow.png)

The playground runs the same `<moss-pet>` element it shares. Both styles are drawn live on canvas, from picker thumbnails to the full-size meadow. The site respects reduced motion. Sound is on by default and plays when you interact with a pet. The speaker button and **Customize → Sounds** remember your choice on this device, even when you open a shared link. **Reset** restores the default.

## Download Moss

Select a platform to start a download. Open the version menu, or **Get Moss** on a phone, for all five packages, release notes and SHA-256 checksums. Linux defaults to the Debian package. The menu also offers a portable tarball. See the [Mac](https://github.com/aryan-astra/Moss/blob/main/macos/README.md#first-launch) and [Linux](https://github.com/aryan-astra/Moss/blob/main/linux/README.md#install) guides before installing a preview.

Every few minutes the page checks GitHub for the star count and latest published release. It recognizes completed uploads by the exact names produced by the [Moss build](https://github.com/aryan-astra/Moss/blob/main/scripts/check-release.ps1). If only some assets are ready, the other platforms keep their last working links and the menu shows those versions. The macOS and Linux packages attached to v2.7.1 carry a Preview badge.

## Add Moss to a site

Copy `npm install getmoss` from the center of the meadow and run it in your project. Add `import 'getmoss';` in your browser entry point. For plain HTML you can paste both lines below. The **Add to your website** dialog copies the options you picked.

```html
<script type="module" src="https://getmoss.pages.dev/v0.5.0/moss-pet.js"></script>
<moss-pet pet="midnight" eye-color="#ffce70" ear-size="1.08" yarn sound></moss-pet>
```

The package badge follows the latest [getmoss release on npm](https://www.npmjs.com/package/getmoss). The hosted HTML snippet advances to that version only when its JavaScript file is available on getmoss.pages.dev. Existing versioned embeds keep their original URLs.

See the [component reference](https://github.com/aryan-astra/moss-npm-package#readme) for attributes, methods, events, TypeScript and audio paths.

## Local development

Use Node.js 22 or newer. The lockfile pins the current npm package and four public GitHub tarballs so sites with older embeds keep working. With npm 12, allow these direct dependencies for this command. With earlier npm versions omit `--allow-remote=root`.

```sh
npm ci --allow-remote=root --ignore-scripts
npm run build
npm test
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [localhost](http://127.0.0.1:8080). Rebuild after editing `public/`. The embed code always uses the public host, including during local development.

With Playwright available, run the checks in `tools/` with a site URL as the first argument. Use `node tools/embed-smoke.mjs https://getmoss.pages.dev/` on a deployment to check cross-origin imports, all 80 pet and style combinations, custom features and sound delivery in Chromium, Firefox and WebKit.

Run `node tools/sound-smoke.mjs http://127.0.0.1:8080/` to verify first-gesture playback, mute persistence across shared links and controls when storage is blocked in those three browsers.

Run `node tools/downloads-smoke.mjs http://127.0.0.1:8080/` for simulated releases, star changes, npm updates, clipboard fallback, compact screens and keyboard access in all three browsers. The test intercepts metadata in the browser and leaves live releases alone.

## Cloudflare Pages

From the repository root, deploy the built `dist/` directory with Wrangler so it bundles `functions/api/moss.js`. Test a preview on both projects before deploying the same revision to their production branch, `main`.

```sh
wrangler pages deploy dist --project-name=getmoss --branch=preview
wrangler pages deploy dist --project-name=moss-web --branch=preview
```

Check `/api/moss` for `stars`, `release` and `npm`. The function caches fresh public data for up to four minutes and needs no secrets. The edge and the current browser tab can keep the last complete response for up to a day. If a refresh fails, the star tooltip marks the saved count as last checked. A local static server uses the public GitHub and npm APIs directly. Published sites can also request individual missing fields this way. Keep `_routes.json` scoped to this endpoint so embeds, art and audio remain static.

Keep `_headers` and all versioned directories intact. The build packs a [direct install archive](https://getmoss.pages.dev/v0.5.0/getmoss-0.5.0.tgz) from the same dependency. When shipping a new embed, keep the previous dependency under a versioned alias, update the hosted import, refresh the lockfile and test an embed from another origin.

The site self-hosts Fredoka, DM Sans and Caveat (Fontsource Variable 6.0.0). Their SIL Open Font Licenses are in `public/fonts/`. The Moss code and art use the [MIT license](LICENSE).
