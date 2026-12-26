# Moss Web

[Open the playground](https://moss-web.pages.dev/) · [Web component](https://github.com/aryan-astra/moss-npm-package) · [Moss for Windows](https://github.com/aryan-astra/Moss)

Try a companion in the meadow, switch between Original and Anime, and copy an HTML embed. The playground uses the same custom element it ships. Large preview art is stored separately so an embedded pet only downloads its selected lightweight sheet.

## Local development

Use Node.js 22 or newer. The package lock pins a specific commit from the public component repository. For npm 12, allow the single direct tarball dependency for the install command. With earlier npm versions omit `--allow-remote=root`.

```sh
npm ci --allow-remote=root --ignore-scripts
npm run build
npm test
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [localhost](http://127.0.0.1:8080). The static site lives in `public/`. Rebuild after changes. The versioned path in the copied snippet always points to the hosted component, even on localhost.

## Deploy

Upload `dist/` to Cloudflare Pages. Keep `_headers` in the output so other websites can load the module. When updating the component, pin its new commit, refresh the lockfile and check the module, generated snippet and headers together. Keep old versioned embeds available when adding a new URL.

The browser loads fonts, illustrations and sprites from the same origin. The two fonts, Fraunces and DM Sans, are self-hosted Latin WOFF2 files from Fontsource Variable 6.0.0. The respective SIL Open Font Licenses are in `public/fonts/`. The Moss artwork and code are distributed under the [MIT license](LICENSE).
