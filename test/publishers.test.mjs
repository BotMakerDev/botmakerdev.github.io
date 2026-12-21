import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CATALOG_URL, readCatalog } from '../src/lib/catalog-read.mjs';
import {
  countsLine, listingRows, openPullRequests, publisherPath, publishersOf, yourListings,
} from '../src/lib/publishers.mjs';
import { renderRow, toRows } from '../src/scripts/gallery.mjs';

const v5 = () => JSON.parse(readFileSync(new URL('./fixtures/catalog-v5.json', import.meta.url), 'utf8'));
const release = { tag: 'v1.2.0', commit: 'abc1234', plugins: [] };

function withEntries() {
  const json = v5();
  json.bots.push({ repo: 'someone/farm-bot', rank: 'community', stars: 3, description: 'Waters.', releases: [release] });
  json.bots.push({ repo: 'botmakerdev/sword-bot', rank: 'admin', stars: 1, description: 'Plays.', releases: [release] });
  return json;
}

function memory() {
  const kept = new Map();
  return { kept, getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
}

/** A fetch that answers by URL and counts its calls. */
function fakeFetch(answers) {
  const calls = [];
  const fetch = async (url) => {
    calls.push(url);
    const key = Object.keys(answers).find((prefix) => url.startsWith(prefix));
    if (!key) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => answers[key] };
  };
  return { fetch, calls };
}

const githubUser = { providerData: [{ providerId: 'google.com', uid: 'g-1' }, { providerId: 'github.com', uid: '4242' }] };
const googleOnly = { providerData: [{ providerId: 'google.com', uid: 'g-1' }] };
const pullItem = {
  number: 52, title: 'someone/farm-bot v1.3.0', html_url: 'https://github.com/BotMakerDev/botmaker-catalog/pull/52',
};

test('groupsEntriesByOwner', () => {
  const publishers = publishersOf(readCatalog(withEntries()));
  assert.deepEqual([...publishers.keys()], ['someone', 'botmakerdev']);
  const official = publishers.get('botmakerdev');
  assert.equal(official.login, 'botmakerdev', 'the first spelling seen names the page');
  assert.deepEqual(official.bots.map((b) => b.repo), ['botmakerdev/sword-bot']);
  assert.deepEqual(official.plugins.map((p) => p.repo), ['BotMakerDev/botmaker-plugin-basics', 'BotMakerDev/botmaker-sdk']);
  assert.equal(publisherPath('someone'), '/publishers/someone/');
});

test('rankFromTheCatalog', () => {
  const publishers = publishersOf(readCatalog(withEntries()));
  assert.equal(publishers.get('botmakerdev').rank, 'admin');
  assert.equal(countsLine(publishers.get('botmakerdev')), 'Official · 1 bot · 2 plugins');
});

test('unknownOwnerIsCommunity', () => {
  assert.equal(publishersOf(readCatalog(withEntries())).get('someone').rank, 'community');
  assert.equal(publishersOf({ ok: false }).size, 0);
});

test('galleryRowsLinkTheirPublisher', () => {
  const [bot] = toRows(readCatalog(withEntries()));
  const doc = { createElement: (tag) => ({ tagName: tag.toUpperCase(), children: [], attributes: {}, setAttribute(n, v) { this.attributes[n] = v; }, append(...n) { this.children.push(...n); } }) };
  const all = (node) => [node, ...(node.children ?? []).flatMap((c) => (typeof c === 'string' ? [] : all(c)))];
  const hrefs = (options) => all(renderRow(doc, bot, options)).map((n) => n.attributes?.href).filter(Boolean);
  assert.ok(hrefs({ publishers: new Set(['someone']) }).includes('/publishers/someone/'));
  assert.ok(!hrefs().includes('/publishers/someone/'), 'no page built for the owner: no link');
});

const builtDir = new URL('../dist/publishers/', import.meta.url);

test('pageExistsForEveryOwner', { skip: !existsSync(builtDir) && 'run npm run build first' }, async () => {
  const { loadCatalog } = await import('../src/lib/catalog.mjs');
  const catalog = await loadCatalog();
  for (const publisher of publishersOf(catalog).values()) {
    const page = new URL(`./${publisher.login}/index.html`, builtDir);
    assert.ok(existsSync(page), `${publisher.login} has a page`);
    const html = readFileSync(page, 'utf8');
    for (const entry of [...publisher.bots, ...publisher.plugins]) assert.ok(html.includes(entry.repo), entry.repo);
  }
});

test('googleOnlyAccountOffersLinkGitHub', async () => {
  const { fetch, calls } = fakeFetch({});
  assert.deepEqual(await yourListings(googleOnly, { fetch, storage: memory() }), { kind: 'link' });
  assert.equal(calls.length, 0, 'nothing is asked of GitHub');
});

test('githubLinkedAccountListsOwnListings', async () => {
  const { fetch } = fakeFetch({
    'https://api.github.com/user/4242': { login: 'someone' },
    [CATALOG_URL]: withEntries(),
    'https://api.github.com/search/issues': { items: [] },
  });
  const listed = await yourListings(githubUser, { fetch, storage: memory() });
  assert.equal(listed.kind, 'listed');
  assert.equal(listed.login, 'someone');
  assert.deepEqual(listed.rows.map((r) => [r.name, r.detail, r.state]), [['farm-bot', 'Bot · v1.2.0', 'Listed']]);
});

test('openPullRequestShownFromGitHubSearch', async () => {
  const storage = memory();
  const { fetch, calls } = fakeFetch({
    'https://api.github.com/search/issues': {
      items: [pullItem, { number: 9, title: 'elsewhere', html_url: 'https://github.com/evil/repo/pull/9' }],
    },
  });
  const pulls = await openPullRequests('someone', { fetch, storage });
  assert.deepEqual(pulls, [{ number: 52, title: 'someone/farm-bot v1.3.0', url: pullItem.html_url }]);
  assert.match(decodeURIComponent(calls[0]), /repo:BotMakerDev\/botmaker-catalog is:pr is:open author:someone/);
  await openPullRequests('someone', { fetch, storage });
  assert.equal(calls.length, 1, 'kept in sessionStorage');
  const [row] = listingRows(undefined, pulls);
  assert.deepEqual([row.state, row.href, row.waiting], ['Pull request #52 open', pullItem.html_url, true]);
});

test('aFailedSearchStillListsTheCatalog', async () => {
  const { fetch } = fakeFetch({ 'https://api.github.com/user/4242': { login: 'someone' }, [CATALOG_URL]: withEntries() });
  const listed = await yourListings(githubUser, { fetch, storage: memory() });
  assert.equal(listed.rows.length, 1);
});
