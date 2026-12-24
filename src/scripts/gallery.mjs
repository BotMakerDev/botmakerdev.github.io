// The catalog's entries as rows, and what Explore does with them: the search, the filter by kind and the re-read of the
// catalog in the browser, so a listing merged since the last build shows. Pure functions, tested by
// test/gallery.test.mjs; src/components/explore/ draws them.

import { CATALOG_URL, PLATFORM_LABEL, readCatalog } from '../lib/catalog-read.mjs';
import { DOWNLOAD } from '../lib/nav.mjs';

/**
 * A row's `icon` is its icon.png's address, shown over its `letter`; a plugin's `page` is the one the build made for
 * its repository. A bot's `bmkTag` is the release whose `.bmk` the build looked up, `download` where it is and
 * `gone` when it no longer is. `updated` is the day of the newest release; a bot's `platforms` are its newest
 * release's ids (absent: every system) and `downloads` its `.bmk` downloads (absent: none counted). `rank`, `tag` and
 * `stars` are the catalog's: a row made without it (writtenRows) has none.
 *
 * @typedef {{kind: 'bot' | 'plugin', repo: string, name: string, description: string,
 *   rank?: string, tag?: string, stars?: number, letter: string, forkOf?: string, page?: string, icon?: string,
 *   bmkTag?: string, bmkSha256?: string, download?: string, gone?: true, updated?: string, platforms?: string[],
 *   downloads?: number}} Row
 */

/** What tells two rows of a list apart: a repository may be listed as a bot and as a plugin. @param {Row} row */
export const keyOf = (row) => `${row.kind}:${row.repo}`;

/** The Download link's text: it names the file's release when that is not the newest one the row shows. */
export const downloadLabel = (row) => (row.bmkTag && row.bmkTag !== row.tag
  ? `Download .bmk (${row.bmkTag})` : 'Download .bmk');

/**
 * The link Open in Studio follows: an installed Studio registers `botmaker://` and gets the catalog's file itself,
 * so nothing lands in the reader's downloads (2026-10-25, the user's call).
 */
export const openLink = (repo) => `botmaker://run/${repo}`;

/** A plugin's page, named by its repository like everything else about it. */
export const pagePath = (repo) => `/plugins/${repo}/`;
export const repoUrl = (repo) => `https://github.com/${repo}`;

/** The Download page, which the Open line sends to: a link or a `.bmk` opens only where BotMaker is installed. */
export const INSTALL = DOWNLOAD;
export const GONE = 'This release is no longer available.';

/** How long a click on Open in Studio waits for the page to lose focus before it says Studio did not open. */
export const OPEN_WAIT_MS = 1500;

/**
 * Calls `onMissed` when a `botmaker://` link seems to have opened nothing. A page cannot ask whether an app took the
 * link; an app that did takes the focus (and a browser that asks first takes it too), while a scheme no app
 * registered leaves the page as it was. So no `blur`, and still visible after `ms`, is a miss.
 *
 * @param {Pick<Window, 'addEventListener' | 'removeEventListener' | 'setTimeout'>} win
 * @param {Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>} doc
 * @param {() => void} onMissed
 */
export function watchOpen(win, doc, onMissed, ms = OPEN_WAIT_MS) {
  let left = false;
  const leave = () => { left = true; };
  const hidden = () => { if (doc.visibilityState !== 'visible') left = true; };
  win.addEventListener('blur', leave);
  doc.addEventListener('visibilitychange', hidden);
  win.setTimeout(() => {
    win.removeEventListener('blur', leave);
    doc.removeEventListener('visibilitychange', hidden);
    if (!left && doc.visibilityState === 'visible') onMissed();
  }, ms);
}

/** The square an entry without an icon shows: its name's first letter or digit. */
export const letterOf = (name) => (/[A-Za-z0-9]/.exec(name)?.[0] ?? '?').toUpperCase();

/**
 * The row's facts line: the systems its newest release runs on (none named: every one, so none shown), its
 * downloads and the day it was last released; empty when the catalog says none of them.
 *
 * @param {Row} row
 */
export function factsLine(row) {
  const facts = [];
  if (row.platforms?.length) facts.push(`Runs on ${row.platforms.map((id) => PLATFORM_LABEL[id]).join(', ')}`);
  if (Number.isInteger(row.downloads)) facts.push(`${row.downloads} ${row.downloads === 1 ? 'download' : 'downloads'}`);
  if (row.updated) facts.push(`updated ${row.updated}`);
  return facts.join(' · ');
}

function botRow(bot) {
  return {
    kind: 'bot', name: bot.repo.split('/')[1],
    ...(bot.newest.platforms?.length ? { platforms: bot.newest.platforms } : {}),
    ...(Number.isInteger(bot.downloads) ? { downloads: bot.downloads } : {}),
    ...(bot.forkOf ? { forkOf: bot.forkOf } : {}),
    ...(bot.bmk ? { bmkTag: bot.bmk.tag, bmkSha256: bot.bmk.sha256 } : {}),
    ...(bot.download ? { download: bot.download } : {}),
    ...(bot.gone ? { gone: true } : {}),
  };
}

/**
 * A read catalog as rows: bots first, then plugins, each in the catalog's order.
 *
 * @param {ReturnType<typeof readCatalog>} catalog
 * @param {Set<string>} pages the plugin repositories the build made a page for
 * @returns {Row[]}
 */
export function toRows(catalog, pages = new Set()) {
  if (!catalog?.ok) return [];
  const common = (entry) => ({
    repo: entry.repo, description: entry.description, rank: entry.rank, tag: entry.newest.tag, stars: entry.stars,
    ...(entry.icon ? { icon: entry.icon } : {}),
    ...(entry.updated ? { updated: entry.updated } : {}),
  });
  const pictured = (row) => ({ ...row, letter: letterOf(row.name) });
  return [
    ...catalog.bots.map((bot) => pictured({ ...common(bot), ...botRow(bot) })),
    ...catalog.plugins.map((plugin) => pictured({
      kind: 'plugin', name: plugin.name, ...common(plugin),
      ...(pages.has(plugin.repo) ? { page: pagePath(plugin.repo) } : {}),
    })),
  ];
}

/**
 * What Explore lists when the build could not read the catalog: the plugins whose page is written by hand, so those
 * pages keep a link to them. No release, rank or stars: only the catalog knows them.
 *
 * @param {{repo: string, name: string, summary?: string}[]} fronts each page's front matter
 * @returns {Row[]}
 */
export const writtenRows = (fronts) => fronts.map(({ repo, name, summary = '' }) => ({
  kind: 'plugin', repo, name, description: summary, letter: letterOf(name), page: pagePath(repo),
}));

/** @typedef {'all' | 'bots' | 'plugins'} Kind */

/** The filter an address asks for, `?kind=bots` or `?kind=plugins`; anything else is every kind. @returns {Kind} */
export function kindFrom(search) {
  const kind = new URLSearchParams(search).get('kind');
  return kind === 'bots' || kind === 'plugins' ? kind : 'all';
}

/** `address` with the filter written in it, the rest of it kept. @param {string} address @param {Kind} kind */
export function kindAddress(address, kind) {
  const url = new URL(address);
  if (kind === 'all') url.searchParams.delete('kind');
  else url.searchParams.set('kind', kind);
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * The rows of one kind whose repository, name or description holds the query, in any case.
 *
 * @param {Row[]} rows
 * @param {{query?: string, kind?: Kind}} filter
 */
export function filterRows(rows, { query = '', kind = 'all' } = {}) {
  const wanted = query.trim().toLowerCase();
  return rows.filter((row) => (kind === 'all' || `${row.kind}s` === kind)
    && (!wanted || [row.repo, row.name, row.description].some((text) => text.toLowerCase().includes(wanted))));
}

/**
 * What Home offers to start from: up to two bots, then up to two plugins, the most downloaded first (the catalog's
 * order between equals). Without a bot there is nothing to start from, so nothing at all.
 *
 * @param {Row[]} rows
 * @returns {Row[]}
 */
export function pickForHome(rows) {
  const two = (kind) => rows.filter((row) => row.kind === kind)
    .sort((a, b) => (b.downloads ?? 0) - (a.downloads ?? 0)).slice(0, 2);
  const bots = two('bot');
  return bots.length ? [...bots, ...two('plugin')] : [];
}

/** The catalog as it is now, for mergeLive; an error, never a throw, when it cannot be read. */
export async function readLive(fetch = globalThis.fetch) {
  try {
    const response = await fetch(CATALOG_URL, { cache: 'no-store' });
    return response.ok ? readCatalog(await response.json()) : new Error(`HTTP ${response.status}`);
  } catch (e) {
    return e instanceof Error ? e : new Error(String(e));
  }
}

/**
 * The rows after the browser's re-read: the live catalog's when it read, the built ones otherwise. A plugin keeps
 * the page link only when the build made that page, and a bot its file link only when the build looked up that
 * same release's `.bmk`. The browser cannot read github.com's release pages, so a newer release links its release
 * page until the next build; it keeps Open in Studio, which asks Studio for the catalog's file and needs no address.
 * A row the build saw at the same tag keeps what it found of the icon; a newer one shows it unchecked, over its letter.
 *
 * @param {Row[]} built
 * @param {ReturnType<typeof readCatalog> | Error | undefined} live
 * @param {Set<string>} pages
 */
export function mergeLive(built, live, pages = new Set(built.filter((row) => row.page).map((row) => row.repo))) {
  if (!live || live instanceof Error || !live.ok) return built;
  const builtRow = (row) => built.find((old) => keyOf(old) === keyOf(row));
  return toRows(live, pages).map((row) => {
    const was = builtRow(row);
    let next = row;
    if (was && was.tag === row.tag) {
      const { icon, ...rest } = row;
      next = { ...rest, ...(was.icon ? { icon: was.icon } : {}) };
    }
    if (row.kind !== 'bot') return next;
    if (!row.bmkTag) return next;
    if (was?.bmkTag !== row.bmkTag || was.bmkSha256 !== row.bmkSha256) {
      return { ...next, download: `https://github.com/${row.repo}/releases/tag/${encodeURIComponent(row.bmkTag)}` };
    }
    return { ...next, ...(was.download ? { download: was.download } : {}), ...(was.gone ? { gone: true } : {}) };
  });
}
