# Moss Web

[Play with Moss](https://getmoss.pages.dev/) · [Component](https://github.com/aryan-astra/moss-npm-package) · [Moss for Windows](https://github.com/aryan-astra/Moss)

Choose from 18 companions. Move the pointer to lead, click the grass to swat, drag to reach with both paws or tap the pet to give it a pat. Try [Snorlax](https://getmoss.pages.dev/?pet=snorlax) or [Anime Inky](https://getmoss.pages.dev/?pet=inky&variant=anime). The address bar follows your selection so you can share a favorite. Open **Customize** to change its style, size, speed, hue, ball and sounds. **Add to site** copies a hosted snippet for a whole page or one section.

![Ducky in the summer meadow](public/meadow.png)

The playground runs the same `<moss-pet>` element it shares. All 18 pets are drawn live on canvas, from the picker thumbnails to the full-size meadow. Both styles are available for every pet. The site starts with muted audio and respects reduced motion.

## Local development

Use Node.js 22 or newer. The lockfile pins four public GitHub tarballs so sites with an older embed keep working. With npm 12, allow these direct dependencies for this command. With earlier npm versions omit `--allow-remote=root`.

```sh
npm ci --allow-remote=root --ignore-scripts
npm run build
npm test
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [localhost](http://127.0.0.1:8080). Rebuild after editing `public/`. The embed code always uses the public host, including during local development.

## Cloudflare Pages

Upload `dist/` to the `getmoss` project. The original `moss-web` project also serves the site and previously copied v0.1.0, v0.2.0 and v0.3.0 embeds. Keep `_headers` and all versioned directories intact. When shipping a new embed, pin its package revision, update the hosted import, refresh the lockfile and test an embed from another origin.

The site self-hosts Fredoka, DM Sans and Caveat (Fontsource Variable 6.0.0). Their SIL Open Font Licenses are in `public/fonts/`. The Moss code and art use the [MIT license](LICENSE).
