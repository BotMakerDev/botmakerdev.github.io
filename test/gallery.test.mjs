import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readCatalog } from '../src/lib/catalog.mjs';
import {
  OPEN_WAIT_MS, downloadLabel, filterRows, letterOf, mergeLive, pickForHome, renderRow, toRows, watchOpen,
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

// Just enough of a document for renderRow: elements with children, attributes and text. Setting textContent
// stores text; nothing here parses markup, so an element appears only if renderRow creates it.
function stubDocument() {
  const element = (tag) => ({
    tagName: tag.toUpperCase(),
    children: [],
    attributes: {},
    className: '',
    text: '',
    set textContent(value) { this.text = String(value); this.children = []; },
    get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    append(...nodes) {
      for (const node of nodes) this.children.push(typeof node === 'string' ? { textContent: node, children: [] } : node);
    },
  });
  return { createElement: element };
}

const all = (el) => [el, ...(el.children ?? []).flatMap(all)];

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

test('a plugin row shows its icon over its letter', () => {
  const [basics, sdk] = toRows(readCatalog(v5()), new Set([SDK]));
  assert.equal(sdk.letter, 'B');
  const nodes = all(renderRow(stubDocument(), sdk));
  const icon = nodes.find((node) => node.className === 'gicon');
  assert.ok(icon.textContent.startsWith('B'));
  assert.equal(nodes.find((node) => node.tagName === 'IMG').attributes.src, sdk.icon);
  const { icon: _, ...plain } = basics;
  assert.ok(!all(renderRow(stubDocument(), plain)).some((node) => node.tagName === 'IMG'));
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
  const links = all(renderRow(stubDocument(), added)).filter((el) => el.tagName === 'A');
  assert.deepEqual(links.map((a) => a.attributes.href), ['https://github.com/someone/weather']);
});

test('description is text', () => {
  const json = withBot();
  json.bots[0] = { ...farmBot, description: '<img src=x onerror=alert(1)>' };
  const [row] = toRows(readCatalog(json));
  const el = renderRow(stubDocument(), row);
  // The bot's own icon is the one picture the row draws.
  assert.ok(row.icon);
  assert.ok(!all(el).some((node) => node.tagName === 'IMG' && node.attributes.src !== row.icon));
  assert.ok(el.textContent.includes('<img src=x onerror=alert(1)>'));
});

test('a row shows the rank, the newest tag, the fork it is based on, the stars and the repository', () => {
  const [row] = toRows(readCatalog(withBot()));
  const el = renderRow(stubDocument(), row);
  for (const text of ['Community', 'v1.2.0', 'based on', 'BotMakerDev/farm-bot', '3']) {
    assert.ok(el.textContent.includes(text), text);
  }
  const hrefs = all(el).filter((node) => node.tagName === 'A').map((a) => a.attributes.href);
  assert.ok(hrefs.includes('https://github.com/someone/farm-bot'));
  assert.ok(hrefs.includes('https://github.com/BotMakerDev/farm-bot'));
});

const SHA = 'b'.repeat(64);
const bmkBot = { ...farmBot, releases: [{ tag: 'v1.2.0', commit: 'abc1234', plugins: [], bmkSha256: SHA }] };

test('a bot row with a .bmk shows Open in Studio, Download .bmk, the install line and a hidden "Didn\'t open?"', () => {
  const json = v5();
  json.bots.push(bmkBot);
  const catalog = readCatalog(json);
  catalog.bots[0] = { ...catalog.bots[0], download: 'https://github.com/someone/farm-bot/releases/download/v1.2.0/farm-1.2.0.bmk' };
  const [row] = toRows(catalog);
  const el = renderRow(stubDocument(), row);
  const nodes = all(el);
  const hrefs = nodes.filter((node) => node.tagName === 'A').map((a) => a.attributes.href);
  const open = nodes.find((node) => node.tagName === 'A' && node.textContent === 'Open in Studio');
  assert.equal(open.attributes.href, 'botmaker://run/someone/farm-bot');
  assert.equal(open.attributes['data-open'], 'someone/farm-bot');
  assert.equal(nodes.find((node) => node.attributes?.href === row.download).textContent, 'Download .bmk');
  assert.ok(el.textContent.includes('Needs BotMaker Studio'));
  const missed = nodes.find((node) => node.attributes?.['data-missed'] === 'someone/farm-bot');
  assert.equal(missed.attributes.hidden, '');
  assert.equal(missed.textContent, 'Didn\'t open? Install BotMaker Studio');
  assert.equal(all(missed).find((node) => node.tagName === 'A').attributes.href, '/download/');
  assert.equal(hrefs.filter((href) => href === '/download/').length, 2);
  const img = nodes.find((node) => node.tagName === 'IMG');
  assert.equal(img.attributes.src, 'https://raw.githubusercontent.com/someone/farm-bot/abc1234/icon.png');
  assert.equal(img.attributes.alt, '');
  assert.ok(nodes.find((node) => node.className === 'gicon').textContent.startsWith('F'));
});

test('a bot whose release is gone says so and links nothing; one with no .bmk shows neither', () => {
  const json = v5();
  json.bots.push(bmkBot, { ...farmBot, repo: 'someone/plain-bot' });
  const catalog = readCatalog(json);
  catalog.bots[0] = { ...catalog.bots[0], gone: true };
  const [gone, plain] = toRows(catalog);
  const goneEl = renderRow(stubDocument(), gone);
  assert.ok(goneEl.textContent.includes('This release is no longer available.'));
  assert.ok(!all(goneEl).some((node) => node.tagName === 'A' && node.textContent.startsWith('Download')));
  assert.ok(!goneEl.textContent.includes('Open in Studio'));
  const plainEl = renderRow(stubDocument(), plain);
  assert.ok(!plainEl.textContent.includes('Download'));
  assert.ok(!plainEl.textContent.includes('Open in Studio'));
  assert.ok(!plainEl.textContent.includes('no longer available'));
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

test('a row\'s facts line: platforms, downloads and day of update, each only when the catalog says it', async () => {
  const { factsLine } = await import('../src/scripts/gallery.mjs');
  const json = withBot();
  json.schemaVersion = 6;
  // farmBot is shared by every test: change a copy.
  json.bots[0] = { ...structuredClone(farmBot), downloads: 1, updatedAt: '2026-11-20T09:00:00Z' };
  json.bots[0].releases[0].platforms = ['linux', 'macos'];
  const [bot] = toRows(readCatalog(json));
  assert.equal(factsLine(bot), 'Runs on Linux, macOS · 1 download · updated 2026-11-20');
  assert.ok(all(renderRow(stubDocument(), bot)).some((node) => node.className === 'note gfacts'
    && node.textContent === factsLine(bot)));
  const [plain] = toRows(readCatalog(withBot()));
  assert.equal(factsLine(plain), '');
  assert.ok(!all(renderRow(stubDocument(), plain)).some((node) => node.className === 'note gfacts'));
});
