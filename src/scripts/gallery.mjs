// The gallery: every bot and plugin in the catalog as rows, a search and a kind filter over them, and a re-read of
// the catalog in the browser so a listing merged since the last build shows. The pure functions are tested by
// test/gallery.test.mjs; mount wires them to the markup gallery.astro renders.
//
// Every text lands through textContent (or a text node), never as HTML: a description is whatever its author
// wrote. A re-read that fails, for any reason, changes nothing on the page.

import { CATALOG_URL, PLATFORM_LABEL, RANK_LABEL, readCatalog } from '../lib/catalog-read.mjs';
import { el } from './dom.mjs';
import { sendButton } from './send-to-pc.mjs';
import { DOWNLOAD } from '../lib/nav.mjs';
import { ownerOf, publisherPath } from '../lib/publishers.mjs';

/**
 * A row's `icon` is its icon.png's address, shown over its `letter`; a plugin's `page` is the one the build made for
 * its repository. A bot's `bmkTag` is the release whose `.bmk` the build looked up, `download` where it is and
 * `gone` when it no longer is. `updated` is the day of the newest release; a bot's `platforms` are its newest
 * release's ids (absent: every system) and `downloads` its `.bmk` downloads (absent: none counted).
 *
 * @typedef {{kind: 'bot' | 'plugin', repo: string, name: string, description: string,
 *   rank: string, tag: string, stars: number, letter: string, forkOf?: string, page?: string, icon?: string,
 *   bmkTag?: string, bmkSha256?: string, download?: string, gone?: true, updated?: string, platforms?: string[],
 *   downloads?: number}} Row
 */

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
const repoUrl = (repo) => `https://github.com/${repo}`;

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
 * The rows of one kind whose repository, name or description holds the query, in any case.
 *
 * @param {Row[]} rows
 * @param {{query?: string, kind?: 'all' | 'bots' | 'plugins'}} filter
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
  const builtRow = (row) => built.find((old) => old.kind === row.kind && old.repo === row.repo);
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

/**
 * One row as an element; gallery.astro renders the same markup at build time. With `send`, a bot that can be opened
 * also offers Send to my PC (a build that cannot sign in shows none).
 *
 * @param {Document} doc
 * @param {Row} row
 * @param {{send?: boolean, publishers?: Set<string>}} options `publishers`: the logins (lower case) the build made a
 *   page for, whose rows link it
 */
export function renderRow(doc, row, { send = false, publishers = new Set() } = {}) {
  const name = row.page ? el(doc, 'a', { href: row.page }, row.name) : row.name;
  const main = el(doc, 'div', { class: 'gmain' });
  // The letter is under the picture: a row with no icon.png (a 404, alt="") shows the letter, with no script.
  const icon = el(doc, 'span', { class: 'gicon', 'aria-hidden': 'true' }, row.letter ?? '?');
  if (row.icon) icon.append(el(doc, 'img', { src: row.icon, alt: '', width: '44', height: '44', loading: 'lazy' }));
  main.append(icon);
  const owner = ownerOf(row.repo);
  main.append(el(doc, 'p', { class: 'gname' }, el(doc, 'b', {}, name), ' ',
    el(doc, 'span', { class: 'kind' }, row.kind === 'bot' ? 'Bot' : 'Plugin'),
    ...(publishers.has(owner.toLowerCase())
      ? [' ', el(doc, 'span', { class: 'gby' }, 'by ', el(doc, 'a', { href: publisherPath(owner) }, owner))] : [])));
  if (row.description) main.append(el(doc, 'p', { class: 'd' }, row.description));
  if (row.forkOf) {
    main.append(el(doc, 'p', { class: 'note' }, 'based on ', el(doc, 'a', { href: repoUrl(row.forkOf) }, row.forkOf)));
  }
  const facts = factsLine(row);
  if (facts) main.append(el(doc, 'p', { class: 'note gfacts' }, facts));
  if (row.download) {
    main.append(
      el(doc, 'p', { class: 'gget' },
        el(doc, 'a', { class: 'btn sm primary', href: openLink(row.repo), 'data-open': row.repo }, 'Open in Studio'), ' ',
        ...(send ? [sendButton(doc, row.repo), ' '] : []),
        el(doc, 'a', { class: 'gfile', href: row.download }, downloadLabel(row)), ' ',
        el(doc, 'span', { class: 'note', 'data-missed': row.repo, hidden: '' },
          'Didn\'t open? ', el(doc, 'a', { href: INSTALL }, 'Install BotMaker Studio'))),
      ...(send ? [el(doc, 'div', { class: 'gsend', 'data-send-panel': row.repo, hidden: '' })] : []),
      el(doc, 'p', { class: 'note gneeds' }, 'Needs ', el(doc, 'a', { href: INSTALL }, 'BotMaker Studio')));
  } else if (row.gone) {
    main.append(el(doc, 'p', { class: 'note' }, GONE));
  }
  return el(doc, 'li', { class: 'grow' },
    main,
    el(doc, 'span', { class: 'tag' }, row.tag),
    el(doc, 'span', { class: `rank ${row.rank}` }, RANK_LABEL[row.rank]),
    el(doc, 'span', { class: 'stars' }, el(doc, 'span', { 'aria-hidden': 'true' }, '★ '), String(row.stars),
      el(doc, 'span', { class: 'vh' }, row.stars === 1 ? ' star' : ' stars')),
    el(doc, 'a', { class: 'btn sm', href: repoUrl(row.repo) }, 'Repository'));
}

/**
 * @param {HTMLElement} root the [data-gallery] section
 * @param {{send?: boolean, drawn?: () => void}} options `send` as renderRow's; `drawn` runs after each redraw
 */
export function mount(root, { send = false, drawn = () => {} } = {}) {
  const $ = (name) => root.querySelector(`[data-${name}]`);
  const list = $('list');
  const built = JSON.parse(root.dataset.rows);
  const pages = new Set(JSON.parse(root.dataset.pages));
  const publishers = new Set(JSON.parse(root.dataset.publishers ?? '[]'));
  // A restored page (back button) may bring the search box back filled.
  const filter = { query: $('search').value, kind: 'all' };
  let rows = built;
  let ok = root.dataset.ok === 'true';
  // The bots whose Open in Studio opened nothing: their "Didn't open?" line stays through a redraw.
  const missed = new Set();

  function draw() {
    const shown = filterRows(rows, filter);
    const bots = rows.filter((row) => row.kind === 'bot').length;
    // "No bots yet" answers an unfiltered look at the bots; a search that finds nothing says so instead.
    const noBots = ok && bots === 0 && filter.kind !== 'plugins' && !filter.query.trim();
    list.replaceChildren(...shown.map((row) => renderRow(document, row, { send, publishers })));
    for (const line of list.querySelectorAll('[data-missed]')) line.hidden = !missed.has(line.dataset.missed);
    list.hidden = !ok || shown.length === 0;
    $('unreadable').hidden = ok;
    $('controls').hidden = !ok;
    $('nobots').hidden = !noBots;
    $('none').hidden = !ok || shown.length > 0 || noBots;
    $('count').textContent = ok ? `${shown.length} of ${rows.length} shown` : '';
    drawn();
  }

  list.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('[data-open]') : null;
    if (!(link instanceof HTMLElement)) return;
    const repo = link.dataset.open;
    // A new try starts clean: Studio may have been installed since the last miss.
    if (missed.delete(repo)) draw();
    watchOpen(window, document, () => {
      missed.add(repo);
      draw();
    });
  });
  $('search').addEventListener('input', (event) => {
    filter.query = event.target.value;
    draw();
  });
  const kinds = [...root.querySelectorAll('[data-kind]')];
  for (const button of kinds) {
    button.addEventListener('click', () => {
      filter.kind = button.dataset.kind;
      for (const other of kinds) other.setAttribute('aria-pressed', String(other === button));
      draw();
    });
  }
  draw();

  fetch(CATALOG_URL, { cache: 'no-store' })
    .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
    .then(readCatalog, (error) => error)
    .then((live) => {
      const next = mergeLive(built, live, pages);
      if (next === built) return;
      rows = next;
      ok = true;
      draw();
    });
}
