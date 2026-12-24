# botmakerdev.github.io

The BotMaker website: <https://botmakerhub.com/>. Home (with a demo editor), Download, Explore
(every bot and plugin) and the docs, in one Astro site. Design: the umbrella's
`docs/superpowers/specs/2026-12-24-website-redesign-design.md`; plan:
`docs/superpowers/plans/2026-12-24-website-redesign.md`.

## Building it

```bash
npm ci
npm test                       # node --test over test/*.test.mjs
node tools/check-contrast.mjs  # every text colour AA in both looks, from tokens.css
npm run dev                    # http://localhost:4321/
npm run build                  # writes dist/
npx astro preview              # serves dist/ at http://localhost:4321/
tools/check-links.sh dist
```

`CATALOG_FILE=test/fixtures/catalog-v5.json npm run build` reads a local catalog instead of
botmaker-catalog's `main`, to preview entries the live one does not have. After a change to how code
blocks render (Expressive Code), build clean: `rm -rf dist .astro node_modules/.astro` first, or a stale content
cache keeps the old renders and their stylesheet 404s.

CI (`.github/workflows/pages.yml`) runs, in order: the tests, the contrast check, the build, the tests again (those
that read `dist/`: nothing emitted under a project site's path, menus naming real pages) and the link check, which
fetches every address the pages name, the install snippets' and the Download buttons' included. It runs on
every push, daily at 06:17 UTC, and on demand (*Actions ▸ pages ▸ Run workflow*), then deploys `dist/`. The daily run is what keeps versions current
when a release lands in a different repository. A failed fetch fails the job and deploys nothing, so the
site already published — correct as of its own run — stays up.

## Accounts

`/account/`, Explore's *Send to my PC* and each publisher's *Your listings* sign in with Firebase (project
`botmaker-pilot`) and talk to the relay's account socket, `wss://pilot.botmakerhub.com/relay/account`
(spec: the umbrella's `docs/superpowers/specs/2026-12-21-website-account-design.md`). The Firebase web config is
public by design: the build reads `PUBLIC_FIREBASE_API_KEY` and `PUBLIC_FIREBASE_APP_ID`, which CI takes from the
repository's Actions **variables** (not secrets). Without them the site builds with every account feature turned
off. What protects the key is Firebase's *Authorized domains*, which must name the address the site is opened at
(`botmakerhub.com`, and `localhost` to try it here), and the relay's origin list. Each page's CSP is a meta tag (`src/components/AccountHead.astro`). Every check is local:
`PUBLIC_FIREBASE_API_KEY=build-check npm run build` builds the account code without signing anyone in.

## Vue, where a page does something

Explore's list and a publisher's (`src/components/explore/`), and the account page (`src/components/account/`), are Vue
components. The build draws them as plain HTML, so the page reads without JavaScript, and the page's own script takes
them over with the same props (`src/scripts/take-over.mjs`). No `client:` directive: Astro's islands start from inline
scripts, which these pages' CSP refuses. A component's first drawing must be the build's, so what only the browser
knows (the address, the catalog as it is now, who is signed in) comes in after `onMounted`; `test/explore.test.mjs` and
`test/account.test.mjs` fail when the two differ.

`@astrojs/vue` stays at 7.1.2 while Astro is at 7.4: a newer one needs Astro 7.5.

## Where the data comes from

- `src/data/tools.json`: what there is to install, the only file to edit when that changes.
- `src/lib/installs.mjs`: each of them with its version and commands, read once per build. `/download/` shows the short
  way, `/docs/how-to/install-studio/` every other one. `/download/` follows what it is read on, by CSS: a phone gets
  the app first, with buttons; a computer gets Studio first, and a code to scan for the app.
- `src/lib/versions.mjs`: each tool's version, from its repository's latest GitHub release.
- `src/lib/tools.mjs`: the dnf, apt and download snippets, derived from the addresses every project page
  publishes, the Download buttons' release files (`downloads` in `tools.json`), and the check that one key
  signs every packaged repository.
- `src/lib/catalog.mjs`: botmaker-catalog's `catalog.json`, in the schemas `src/lib/catalog-read.mjs` names. Another
  schema shows as "the catalog could not be read"; a catalog that does not answer fails the build.
- `src/content/plugins/<owner>__<repo>.md`: a plugin's page written by hand. Any other plugin's is made from its
  catalog entry.

## The docs, by reader

`src/lib/docs-parts.mjs` lists the docs' pages in four parts, one per reader: run a bot, make a bot, make a plugin,
and what serves everyone. The bar under the docs' header, the side menu (`src/docs-menu.ts` keeps a page's own part),
previous/next and the docs home all come from it. A new page goes in one part, or `test/docs.test.mjs` fails. The
folders under `src/content/docs/docs/` are addresses only: a page keeps its own when it changes parts.

## One design, light and dark

`src/styles/tokens.css` holds it; dark changes colours and nothing else (`test/tokens.test.mjs`). The system
setting picks one; the header toggle overrides it and is remembered under the same `localStorage` key
Starlight uses (`src/lib/theme.mjs`), so the docs follow the same choice. Fonts are self-hosted
(`@fontsource-variable`, Archivo and JetBrains Mono), so no page asks another site for a font.

| Stylesheet in `src/styles/` | What wears it |
|---|---|
| `tokens.css`, `header.css` | every page, the docs included |
| `site.css` | the base of every page but the docs |
| `starlight.css` | the docs |
| `demo.css`, `explore.css`, `plugin.css`, `account.css` | the pages that import them |

What one component alone wears is in that component. `site.css` is one layer, so a page's own rule wins over it.
`test/styles.test.mjs` fails on a class no source names, and on a page that does not link the stylesheet of a class it
wears.

## It is also the stylesheet for the project pages

`public/assets/style.css` and `public/assets/copy.js` are served at `/assets/style.css` and
`/assets/copy.js`, and the four project pages link them, each generating its own HTML from its own
`build-repo.sh`. The stylesheet covers **both** markups: a hero and card grid, and a project page's
plain column. Do not remove a rule because this site does not use it.

## What this repository is not

**It does not replace a project's own page.** `botmaker-cli`, `botmaker-studio`, `botmaker-dashboard`
and `pocketclaude` each publish their own site at `/<repo>/` on this origin, carrying the dnf
and apt repositories, the signing key and the checksums. Those addresses are installed on people's
machines, so this site emits nothing under them, nor under `/fdroid/`, the app's F-Droid repository
(`test/reserved-paths.test.mjs`, run in CI after the build).

So this repository repeats **no snippet it cannot regenerate**, and **types no version**: versions are
fetched from each repository's latest GitHub release at build time.

## Where it sits

A submodule of [`BotMakerDev/botmaker`](https://github.com/BotMakerDev/botmaker), like every other
repository here, and not in its Maven reactor (there is no pom).
