// Publishers (plan 2026-12-21-website-account.md phase 7): the catalog's entries grouped by the GitHub login that owns
// their repository, for the public page /publishers/<login>/ and the account page's "Your listings". Plain code with
// no Node import: the account page runs it in the browser.
//
// The rank is the catalog's: botmaker-catalog stamps each entry from publishers.json by the owner's account id, so
// every entry of one owner carries the same rank (the best seen is kept should two disagree).

import { CATALOG_URL, RANK_LABEL, readCatalog } from './catalog-read.mjs';

export const publisherPath = (login) => `/publishers/${login}/`;
export const ownerOf = (repo) => repo.split('/')[0];
export const avatarUrl = (login) => `https://avatars.githubusercontent.com/${login}?s=176`;

const RANK_ORDER = ['admin', 'trusted', 'community'];
const better = (a, b) => (RANK_ORDER.indexOf(a) <= RANK_ORDER.indexOf(b) ? a : b);

/**
 * @param {{ok: boolean, bots?: object[], plugins?: object[]}} catalog a read catalog
 * @returns {Map<string, {login: string, rank: string, bots: object[], plugins: object[]}>} keyed by the login in lower
 *   case (GitHub logins ignore case), each in the catalog's order
 */
export function publishersOf(catalog) {
  const publishers = new Map();
  if (!catalog?.ok) return publishers;
  const add = (entry, kind) => {
    const login = ownerOf(entry.repo);
    const key = login.toLowerCase();
    const publisher = publishers.get(key) ?? { login, rank: entry.rank, bots: [], plugins: [] };
    publisher.rank = better(publisher.rank, entry.rank);
    publisher[kind].push(entry);
    publishers.set(key, publisher);
  };
  for (const bot of catalog.bots) add(bot, 'bots');
  for (const plugin of catalog.plugins) add(plugin, 'plugins');
  return publishers;
}

/** The header's line: its rank, then how many of each there is. */
export function countsLine(publisher) {
  const many = (n, one) => n > 0 && `${n} ${one}${n === 1 ? '' : 's'}`;
  return [RANK_LABEL[publisher.rank], many(publisher.bots.length, 'bot'), many(publisher.plugins.length, 'plugin')]
    .filter(Boolean)
    .join(' · ');
}

// ---- Your listings, in the browser ----

export const CATALOG_REPO = 'BotMakerDev/botmaker-catalog';
const PULL = new RegExp(`^https://github\\.com/${CATALOG_REPO}/pull/\\d+$`);
const LOGIN = /^[A-Za-z0-9-]{1,39}$/;

/** The GitHub account's numeric id a Firebase user has linked, or nothing. */
export const githubIdOf = (user) => (user?.providerData ?? []).find((p) => p.providerId === 'github.com')?.uid;

async function cached(storage, key, read) {
  const kept = storage?.getItem(key);
  if (kept) return JSON.parse(kept);
  const value = await read();
  storage?.setItem(key, JSON.stringify(value));
  return value;
}

async function github(fetch, path) {
  const response = await fetch(`https://api.github.com${path}`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  return response.json();
}

/**
 * The login of a GitHub account by its id, which is what Firebase keeps: logins change, ids do not. Kept for the
 * session.
 */
export async function loginOf(id, { fetch = globalThis.fetch, storage = globalThis.sessionStorage } = {}) {
  if (!/^\d+$/.test(String(id))) throw new Error('No GitHub account is linked.');
  return cached(storage, `github-login:${id}`, async () => {
    const login = (await github(fetch, `/user/${id}`))?.login;
    if (typeof login !== 'string' || !LOGIN.test(login)) throw new Error('GitHub gave no login.');
    return login;
  });
}

/**
 * The catalog pull requests `login` opened that are still open, from GitHub's search: `{number, title, url}`. Kept for
 * the session, as the search allows few calls without a token.
 */
export async function openPullRequests(login, { fetch = globalThis.fetch, storage = globalThis.sessionStorage } = {}) {
  if (!LOGIN.test(login)) return [];
  return cached(storage, `catalog-pulls:${login.toLowerCase()}`, async () => {
    const q = encodeURIComponent(`repo:${CATALOG_REPO} is:pr is:open author:${login}`);
    const found = await github(fetch, `/search/issues?q=${q}&per_page=50`);
    return (Array.isArray(found?.items) ? found.items : [])
      .filter((item) => Number.isInteger(item?.number) && typeof item.title === 'string' && PULL.test(item.html_url))
      .map((item) => ({ number: item.number, title: item.title, url: item.html_url }));
  });
}

/**
 * The listings block's rows: each open pull request first (`title` is the entry and its release, as the cli writes
 * it), then each listed entry at its newest release.
 *
 * @returns {{name: string, detail: string, state: string, href: string, waiting: boolean}[]}
 */
export function listingRows(publisher, pulls = []) {
  const listed = (entry, kind) => ({
    name: entry.name ?? entry.repo.split('/')[1], detail: `${kind} · ${entry.newest.tag}`,
    state: 'Listed', href: `https://github.com/${entry.repo}`, waiting: false,
  });
  return [
    ...pulls.map((pull) => ({
      name: pull.title, detail: 'Waiting for the catalog', state: `Pull request #${pull.number} open`, href: pull.url,
      waiting: true,
    })),
    ...(publisher?.bots ?? []).map((bot) => listed(bot, 'Bot')),
    ...(publisher?.plugins ?? []).map((plugin) => listed(plugin, 'Plugin')),
  ];
}

/**
 * What the account page's "Your listings" shows for a Firebase user: Link GitHub when no GitHub account is linked;
 * otherwise its login, its publisher in the live catalog (none when nothing of it is listed yet) and the rows. A
 * search that fails leaves the pull requests out; the catalog's listings still show.
 *
 * @returns {Promise<{kind: 'link'} | {kind: 'listed', login: string, publisher?: object, rows: object[]}>}
 */
export async function yourListings(user, { fetch = globalThis.fetch, storage = globalThis.sessionStorage } = {}) {
  const id = githubIdOf(user);
  if (!id) return { kind: 'link' };
  const login = await loginOf(id, { fetch, storage });
  const response = await fetch(CATALOG_URL, { cache: 'no-store' });
  if (!response.ok) throw new Error(`The catalog could not be read (${response.status}).`);
  const catalog = readCatalog(await response.json());
  if (!catalog.ok) throw new Error(`The catalog could not be read: ${catalog.reason}.`);
  const publisher = publishersOf(catalog).get(login.toLowerCase());
  const pulls = await openPullRequests(login, { fetch, storage }).catch(() => []);
  return { kind: 'listed', login, ...(publisher ? { publisher } : {}), rows: listingRows(publisher, pulls) };
}
