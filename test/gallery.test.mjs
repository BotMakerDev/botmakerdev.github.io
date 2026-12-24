// The catalog's rows and what Explore does with them. How a row is drawn: test/explore.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATALOG_URL } from '../src/lib/catalog-read.mjs';
import { readCatalog } from '../src/lib/catalog.mjs';
import {
  OPEN_WAIT_MS, downloadLabel, factsLine, filterRows, keyOf, kindAddress, kindFrom, letterOf, mergeLive, pickForHome,
  readLive, toRows, watchOpen, writtenRows,
} from '../src/scripts/gallery.mjs';

const v5 = () => JSON.parse(readFileSync(new URL('./fixtures/catalog-v5.json', import.meta.url), 'utf8'));
const SDK = 'BotMakerDev/botmaker-sdk';

const farmBot = {
  repo: 'someone/farm-bot', rank: 'community', stars: 3, forkOf: 'BotMakerDev/farm-bot',
  description: 'Waters the crops every morning.',
  releases: [{ tag: 'v1.2.0', commit: 'abc1234', plugins: [{ repo: SDK, version: 'v1.5.0' }] }],
};

function withBot(json = v5()) {
  json.bots.push(farmBot);
  return json;
}

test('rows: bots first, then plugins, each with its kind, rank and newest tag', () => {
  const rows = toRows(readCatalog(withBot()), new Set([SDK]));
  assert.deepEqual(rows.map((row) => row.kind), ['bot', 'plugin', 'plugin']);
  const [bot, , sdk] = rows;
  assert.equal(bot.tag, 'v1.2.0');
  assert.equal(bot.forkOf, 'BotMakerDev/farm-bot');
  assert.equal(sdk.tag, 'v1.5.0');
  assert.equal(sdk.page, '/plugins/BotMakerDev/botmaker-sdk/');
  assert.equal(rows[1].page, undefined);
});

test('a repository listed as a bot and as a plugin is two rows', () => {
  const json = withBot();
  json.plugins.push({ ...json.plugins[1], repo: farmBot.repo });
  const keys = toRows(readCatalog(json)).map(keyOf);
  assert.ok(keys.includes('bot:someone/farm-bot') && keys.includes('plugin:someone/farm-bot'));
  assert.equal(new Set(keys).size, keys.length);
});

test('the filter an address asks for; anything it does not know is every kind', () => {
  assert.equal(kindFrom('?kind=bots'), 'bots');
  assert.equal(kindFrom('?a=1&kind=plugins'), 'plugins');
  for (const search of ['', '?kind=', '?kind=all', '?kind=nonsense', '?kind=Bots']) assert.equal(kindFrom(search), 'all', search);
});

test('a filter is written in the address, the rest of it kept', () => {
  const at = 'https://botmakerhub.com/explore/';
  assert.equal(kindAddress(at, 'bots'), '/explore/?kind=bots');
  assert.equal(kindAddress(`${at}?kind=bots&a=1#x`, 'plugins'), '/explore/?kind=plugins&a=1#x');
  assert.equal(kindAddress(`${at}?kind=bots`, 'all'), '/explore/');
});

test('without a catalog, the plugins written by hand keep their pages and claim nothing else', () => {
  const [row, bare] = writtenRows([{ repo: SDK, name: 'BotMaker SDK', summary: 'Plays.' }, { repo: 'a/b', name: 'b' }]);
  assert.deepEqual(row, {
    kind: 'plugin', repo: SDK, name: 'BotMaker SDK', description: 'Plays.', letter: 'B', page: '/plugins/BotMakerDev/botmaker-sdk/',
  });
  assert.deepEqual(filterRows([row, bare], { query: 'plays' }), [row]);
});

test('the browser\'s re-read answers a catalog or an error, and never throws', async () => {
  const asked = [];
  const ok = await readLive(async (url) => { asked.push(url); return { ok: true, json: async () => v5() }; });
  assert.deepEqual(asked, [CATALOG_URL]);
  assert.equal(ok.plugins.length, 2);
  const failed = [
    async () => { throw new TypeError('Failed to fetch'); },
    async () => ({ ok: false, status: 503 }),
    async () => ({ ok: true, json: async () => { throw new SyntaxError('not JSON'); } }),
  ];
  for (const fetch of failed) assert.ok(await readLive(fetch) instanceof Error);
});

test('Home picks up to two bots, then up to two plugins, the most downloaded first', () => {
  const row = (kind, name, downloads) => ({ kind, name, ...(downloads === undefined ? {} : { downloads }) });
  const rows = [
    row('bot', 'uncounted'), row('bot', 'few', 3), row('bot', 'many', 61), row('bot', 'also few', 3),
    row('plugin', 'one'), row('plugin', 'two'), row('plugin', 'three'),
  ];
  const before = rows.map((r) => r.name);
  assert.deepEqual(pickForHome(rows).map((r) => r.name), ['many', 'few', 'one', 'two']);
  assert.deepEqual(rows.map((r) => r.name), before);
  assert.deepEqual(pickForHome([row('bot', 'only')]).map((r) => r.name), ['only']);
});

test('Home picks nothing from an empty or unreadable catalog, nor from one without a bot', () => {
  assert.deepEqual(pickForHome([]), []);
  assert.deepEqual(pickForHome(toRows({ ok: false, reason: 'not JSON' })), []);
  assert.deepEqual(pickForHome([{ kind: 'plugin', name: 'one' }]), []);
});

test('filterRows by kind', () => {
  const rows = toRows(readCatalog(withBot()));
  assert.equal(filterRows(rows, { kind: 'all' }).length, 3);
  assert.deepEqual(filterRows(rows, { kind: 'bots' }).map((row) => row.repo), ['someone/farm-bot']);
  assert.equal(filterRows(rows, { kind: 'plugins' }).length, 2);
});

test('filterRows by a query matching the repository, the name or the description, any case', () => {
  const rows = toRows(readCatalog(withBot()));
  assert.deepEqual(filterRows(rows, { query: 'FARM' }).map((row) => row.repo), ['someone/farm-bot']);
  assert.deepEqual(filterRows(rows, { query: '  crops ' }).map((row) => row.repo), ['someone/farm-bot']);
  assert.deepEqual(filterRows(rows, { query: 'durations', kind: 'plugins' }).map((row) => row.name), ['BotMaker Basics Plugin']);
  assert.deepEqual(filterRows(rows, { query: 'crops', kind: 'plugins' }), []);
  assert.equal(filterRows(rows, { query: '' }).length, 3);
});

test('failed re-read keeps the built list', () => {
  const built = toRows(readCatalog(v5()), new Set([SDK]));
  assert.equal(mergeLive(built, new Error('offline')), built);
  assert.equal(mergeLive(built, { ok: false, reason: 'schema 3' }), built);
  assert.equal(mergeLive(built, undefined), built);
});

test('a live result adds a newly listed bot, and keeps the pages the build made', () => {
  const built = toRows(readCatalog(v5()), new Set([SDK]));
  const rows = mergeLive(built, readCatalog(withBot()));
  assert.deepEqual(rows.map((row) => row.repo), ['someone/farm-bot', ...built.map((row) => row.repo)]);
  assert.equal(rows.find((row) => row.repo === SDK).page, '/plugins/BotMakerDev/botmaker-sdk/');
});

test('a plugin listed after the build links its repository, not a page that does not exist', () => {
  const built = toRows(readCatalog(v5()), new Set([SDK]));
  const json = v5();
  json.plugins.push({ ...json.plugins[1], repo: 'someone/weather' });
  const added = mergeLive(built, readCatalog(json)).find((row) => row.repo === 'someone/weather');
  assert.equal(added.page, undefined);
});

const SHA = 'b'.repeat(64);
const bmkBot = { ...farmBot, releases: [{ tag: 'v1.2.0', commit: 'abc1234', plugins: [], bmkSha256: SHA }] };

test('a bot\'s row says whether its release is gone; one with no .bmk says neither', () => {
  const json = v5();
  json.bots.push(bmkBot, { ...farmBot, repo: 'someone/plain-bot' });
  const catalog = readCatalog(json);
  catalog.bots[0] = { ...catalog.bots[0], gone: true };
  const [gone, plain] = toRows(catalog);
  assert.deepEqual([gone.gone, gone.bmkTag, gone.download], [true, 'v1.2.0', undefined]);
  assert.deepEqual([plain.gone, plain.bmkTag, plain.download], [undefined, undefined, undefined]);
});

test('the re-read keeps the file for the release the build looked up, a newer one\'s release page', () => {
  const json = v5();
  json.bots.push(bmkBot);
  const catalog = readCatalog(json);
  const url = 'https://github.com/someone/farm-bot/releases/download/v1.2.0/farm-1.2.0.bmk';
  catalog.bots[0] = { ...catalog.bots[0], download: url };
  const built = toRows(catalog);
  assert.equal(mergeLive(built, readCatalog(json))[0].download, url);
  const newer = v5();
  newer.bots.push({ ...bmkBot, releases: [{ tag: 'v1.3.0', commit: 'def5678', plugins: [], bmkSha256: SHA }] });
  assert.equal(mergeLive(built, readCatalog(newer))[0].download,
    'https://github.com/someone/farm-bot/releases/tag/v1.3.0');
  const repinned = v5();
  repinned.bots.push({ ...bmkBot, releases: [{ ...bmkBot.releases[0], bmkSha256: 'c'.repeat(64) }] });
  assert.equal(mergeLive(built, readCatalog(repinned))[0].download,
    'https://github.com/someone/farm-bot/releases/tag/v1.2.0');
});

test('Download names the file\'s release when the newest one has no .bmk', () => {
  const json = v5();
  json.bots.push({ ...farmBot, releases: [{ tag: 'v1.3.0', commit: 'def5678', plugins: [] }, ...bmkBot.releases] });
  const [row] = toRows(readCatalog(json));
  assert.equal(downloadLabel(row), 'Download .bmk (v1.2.0)');
  assert.equal(downloadLabel({ ...row, bmkTag: 'v1.3.0' }), 'Download .bmk');
});

// A window and a document whose events and one timer the test fires by hand.
function fakePage() {
  const listeners = new Map();
  const on = (name, fn) => listeners.set(name, fn);
  const off = (name) => listeners.delete(name);
  const page = {
    timer: null,
    win: { addEventListener: on, removeEventListener: off, setTimeout: (fn, ms) => { page.timer = { fn, ms }; } },
    doc: { visibilityState: 'visible', addEventListener: on, removeEventListener: off },
    fire: (name) => listeners.get(name)?.(),
    listeners,
  };
  return page;
}

test('Open in Studio says "Didn\'t open?" only when the page kept the focus and stayed visible', () => {
  const quiet = fakePage();
  let missed = 0;
  watchOpen(quiet.win, quiet.doc, () => missed++);
  assert.equal(quiet.timer.ms, OPEN_WAIT_MS);
  quiet.timer.fn();
  assert.equal(missed, 1);
  assert.equal(quiet.listeners.size, 0);

  const blurred = fakePage();
  watchOpen(blurred.win, blurred.doc, () => missed++);
  blurred.fire('blur');
  blurred.timer.fn();
  assert.equal(missed, 1);

  const hidden = fakePage();
  watchOpen(hidden.win, hidden.doc, () => missed++);
  hidden.doc.visibilityState = 'hidden';
  hidden.fire('visibilitychange');
  hidden.doc.visibilityState = 'visible';
  hidden.timer.fn();
  assert.equal(missed, 1);
});

test('the re-read keeps what the build found of the icon at the same tag, and shows a newer one unchecked', () => {
  const json = withBot();
  const catalog = readCatalog(json);
  const { icon, ...noIcon } = catalog.bots[0];
  const built = toRows({ ...catalog, bots: [noIcon] });
  assert.equal(mergeLive(built, readCatalog(json))[0].icon, undefined);
  const newer = v5();
  newer.bots.push({ ...farmBot, releases: [{ tag: 'v1.3.0', commit: 'def5678', plugins: [] }] });
  assert.equal(mergeLive(built, readCatalog(newer))[0].icon,
    'https://raw.githubusercontent.com/someone/farm-bot/def5678/icon.png');
});

test('letterOf takes the first letter or digit', () => {
  assert.equal(letterOf('farm-bot'), 'F');
  assert.equal(letterOf('-9lives'), '9');
  assert.equal(letterOf('---'), '?');
});

test('a row\'s facts line: platforms, downloads and day of update, each only when the catalog says it', () => {
  const json = withBot();
  json.schemaVersion = 6;
  // farmBot is shared by every test: change a copy.
  json.bots[0] = { ...structuredClone(farmBot), downloads: 1, updatedAt: '2026-11-20T09:00:00Z' };
  json.bots[0].releases[0].platforms = ['linux', 'macos'];
  const [bot] = toRows(readCatalog(json));
  assert.equal(factsLine(bot), 'Runs on Linux, macOS · 1 download · updated 2026-11-20');
  const [plain] = toRows(readCatalog(withBot()));
  assert.equal(factsLine(plain), '');
});
