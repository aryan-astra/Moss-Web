# Moss Web

[Play with Moss](https://getmoss.pages.dev/) · [Component](https://github.com/aryan-astra/moss-npm-package) · [Moss for Windows](https://github.com/aryan-astra/Moss)

Choose from 18 companions. Move the pointer or tap the meadow, give your pet a pat, and throw the yarn. Open **Customize** to change its style, size, speed, hue, ball and sounds. **Add to site** copies a hosted snippet for a whole page or one section.

![Ducky in the summer meadow](public/meadow.png)

The playground runs the same `<moss-pet>` element it shares. Ducky and Midnight are drawn on canvas. The other 16 pets use a high-resolution preview sheet in the playground and a smaller sheet in the embed. Both styles are available for every pet. The site starts with muted audio and respects reduced motion.

## Local development

Use Node.js 22 or newer. The lockfile pins two public GitHub tarballs so sites with an older embed keep working. With npm 12, allow these direct dependencies for this command. With earlier npm versions omit `--allow-remote=root`.

```sh
npm ci --allow-remote=root --ignore-scripts
npm run build
npm test
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [localhost](http://127.0.0.1:8080). Rebuild after editing `public/`. The embed code always uses the public host, including during local development.

## Cloudflare Pages

Upload `dist/` to the `getmoss` project. The original `moss-web` project also serves the site and previously copied v0.1.0 embeds. Keep `_headers` and both versioned directories intact. When shipping a new embed, pin its package revision, update the hosted import, refresh the lockfile and test an embed from another origin.

The site self-hosts Fredoka, DM Sans and Caveat (Fontsource Variable 6.0.0). Their SIL Open Font Licenses are in `public/fonts/`. The Moss code and art use the [MIT license](LICENSE).
