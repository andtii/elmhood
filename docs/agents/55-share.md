# 55. The card, the tags and the icons (core area `share`)

| What | Where |
|---|---|
| What a shared link shows (title, text, picture: Open Graph, Twitter), in Swedish | `apps/client/index.html` |
| The picture, 1200 × 630: the title screen's town and figures from the game, held still | `apps/client/src/card/`, the page `/card/` in `pnpm dev` (not in the build) |
| The icon, and all that is made from it | `apps/client/public/favicon.svg`; `favicon.ico`, `apple-touch-icon.png`, `icons/`, `manifest.webmanifest` |
| Drawing the picture and the icons | `pnpm card` (`tools/scripts/card.ts`, `cardFiles.ts`); tested in `card.test.ts` |
| For search engines: `robots.txt`, `sitemap.xml`, JSON-LD (`VideoGame`, `WebSite`) and a `<noscript>` in `index.html` | `apps/client/public/`, `apps/client/index.html` |
| `/om`: what Elmhood is, in Swedish, with pictures from the game; no script | `apps/client/om.html`, `src/om/om.css`, `public/om-bilder/` |
| An address that is nothing: 404 with `404.html`, not the game (`not_found_handling` in `deploy/cloudflare/wrangler.jsonc`; `appType: 'mpa'` in `pnpm dev`) | `apps/client/public/404.html`; `pages` in the browser check |

- After a change to the card, the title screen's `Scene.tsx` or the icon: `pnpm dev` in one terminal, `pnpm card` in another, look at the picture, commit it. Its name is a hash of what it holds, and the script writes it in `index.html`: WhatsApp and Facebook keep a picture for weeks by its address. `pnpm card --look <folder>` only draws the designs (day, evening).
- WhatsApp often shows only the middle square, about 300 pixels wide on a phone: the logo, the line under it and the faces stay within it (x 285 to 915). Under 300 kB, or WhatsApp leaves it out.
- No brands, real people or celebrations in the picture.
- **A new page** (like `/om`): a file the build makes, an entry in `sitemap.xml` if it is worth finding, and nothing else: there is no fallback to the game any more. A new path the Worker answers goes in `run_worker_first` as before (section 15).
- `/om` says only what is true today: when something it names goes, or something big comes, change it there too.
