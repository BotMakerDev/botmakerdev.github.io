// Explore's components: what a row shows, and what the page does once the browser has taken it over.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { components, draw, page, press, settled, shown, takeOver, textOf } from './helpers/components.mjs';
import { readCatalog } from '../src/lib/catalog-read.mjs';
import { ACCOUNT_PAGE, SIGNED_OUT } from '../src/scripts/send-to-pc.mjs';
import { OPEN_WAIT_MS, factsLine, toRows, writtenRows } from '../src/scripts/gallery.mjs';

const { EntryList, EntryRow, Explore } = components;
const v5 = () => JSON.parse(readFileSync(new URL('./fixtures/catalog-v5.json', import.meta.url), 'utf8'));
const SDK = 'BotMakerDev/botmaker-sdk';
const FILE = 'https://github.com/someone/farm-bot/releases/download/v1.2.0/farm-1.2.0.bmk';

const farmBot = {
  repo: 'someone/farm-bot', rank: 'community', stars: 3, forkOf: 'BotMakerDev/farm-bot',
  description: 'Waters the crops every morning.',
  releases: [{ tag: 'v1.2.0', commit: 'abc1234', plugins: [], bmkSha256: 'b'.repeat(64) }],
};

function catalogOf(...bots) {
  const json = v5();
  json.bots.push(...bots);
  return json;
}
/** The rows of a catalog with one bot, whose file the build found. */
const built = () => toRows(readCatalog(catalogOf(farmBot)), new Set([SDK]))
  .map((row) => (row.kind === 'bot' ? { ...row, download: FILE } : row));

const elementOf = (html) => {
  const el = page.document.createElement('div');
  el.innerHTML = html;
  return el;
};
const drawRow = async (row, more = {}) => elementOf(await draw(EntryRow, { row, ...more }));
const linksOf = (el) => [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));

const props = (more = {}) => ({ built: built(), ok: true, pages: [SDK], publishers: ['someone'], send: true, ...more });
const names = (el) => shown(el, '.gname b').map(textOf);
const ALL = ['farm-bot', 'BotMaker Basics Plugin', 'botmaker-sdk'];

const realFetch = globalThis.fetch;
/** What the browser's re-read of the catalog answers: a catalog, or nothing (offline). */
function answer(json) {
  globalThis.fetch = async () => {
    if (!json) throw new TypeError('Failed to fetch');
    return { ok: true, status: 200, json: async () => json };
  };
}

let open;
const explore = async (more, where, account) => {
  open = await takeOver(Explore, props(more), { account }, where);
  return open.el;
};
afterEach(() => {
  open?.close();
  open = undefined;
  globalThis.fetch = realFetch;
});

/* ---------- a row ---------- */

test('a bot\'s row: rank, newest tag, the fork it is based on, stars, repository and publisher', async () => {
  const [row] = built();
  const el = await drawRow(row, { publishers: ['someone'] });
  for (const said of ['farm-bot Bot by someone', 'Community', 'v1.2.0', 'based on BotMakerDev/farm-bot', '3 stars']) {
    assert.ok(textOf(el).includes(said), said);
  }
  for (const href of ['https://github.com/someone/farm-bot', 'https://github.com/BotMakerDev/farm-bot', '/publishers/someone/']) {
    assert.ok(linksOf(el).includes(href), href);
  }
  assert.ok(!linksOf(await drawRow(row)).includes('/publishers/someone/'), 'no page built for the owner: no link');
});

test('a description is text, whatever its author wrote', async () => {
  const description = '<img src=x onerror=alert(1)>';
  const [row] = toRows(readCatalog(catalogOf({ ...farmBot, description })));
  const el = await drawRow(row);
  // The bot's own icon is the one picture the row draws.
  assert.deepEqual([...el.querySelectorAll('img')].map((img) => img.getAttribute('src')), [row.icon]);
  assert.equal(textOf(el.querySelector('.d')), description);
});

test('the icon lies over the letter; without one the letter stands alone', async () => {
  const [basics, sdk] = toRows(readCatalog(v5()), new Set([SDK]));
  const icon = (await drawRow(sdk)).querySelector('.gicon');
  assert.ok(textOf(icon).startsWith('B'));
  assert.equal(icon.querySelector('img').getAttribute('src'), sdk.icon);
  assert.equal(icon.querySelector('img').getAttribute('alt'), '');
  const { icon: _, ...plain } = basics;
  assert.equal((await drawRow(plain)).querySelector('img'), null);
});

test('a plugin listed after the build links its repository only', async () => {
  const [row] = toRows(readCatalog(v5()));
  assert.deepEqual(linksOf(await drawRow(row)), [`https://github.com/${row.repo}`]);
});

test('a bot with a file: Open in Studio, the file, and where Studio comes from', async () => {
  const el = await drawRow(built()[0]);
  const link = (text) => [...el.querySelectorAll('a')].find((a) => textOf(a) === text)?.getAttribute('href');
  assert.equal(link('Open in Studio'), 'botmaker://run/someone/farm-bot');
  assert.equal(link('Download .bmk'), FILE);
  assert.equal(link('BotMaker Studio'), '/download/');
  assert.equal(link('Install BotMaker Studio'), '/download/');
  assert.deepEqual(shown(el, '.missed'), []);
});

test('a bot whose release is gone says so and offers nothing; one without a file says nothing of it', async () => {
  const { download: _, ...noFile } = built()[0];
  const gone = await drawRow({ ...noFile, gone: true }, { send: true });
  assert.ok(textOf(gone).includes('This release is no longer available.'));
  const plain = await drawRow(noFile, { send: true });
  assert.ok(!textOf(plain).includes('no longer available'));
  for (const el of [gone, plain]) assert.doesNotMatch(textOf(el), /Open in Studio|Download|Send to my PC/);
});

test('the facts line shows only when the catalog says something', async () => {
  const [row] = built();
  const facts = { ...row, platforms: ['linux'], downloads: 1, updated: '2026-11-20' };
  assert.equal(textOf((await drawRow(facts)).querySelector('.gfacts')), factsLine(facts));
  assert.equal((await drawRow(row)).querySelector('.gfacts'), null);
});

test('only a bot offers Send to my PC, and only in a build that can sign in', async () => {
  const [bot, plugin] = built();
  const offers = async (row, send) => (await drawRow(row, { send })).querySelector('.send') !== null;
  assert.ok(await offers(bot, true));
  assert.ok(!await offers(plugin, true));
  assert.ok(!await offers(bot, false));
});

/* ---------- the page ---------- */

test('without JavaScript: every row, and no control that would do nothing', async () => {
  const el = elementOf(await draw(Explore, props()));
  assert.deepEqual(names(el), ALL);
  assert.deepEqual(shown(el, 'input, .pill'), []);
  // The one button left is each row's Send, which the stylesheet hides: the build cannot know who has JavaScript.
  assert.ok(shown(el, 'button').every((button) => button.classList.contains('send')));
  const css = readFileSync(new URL('../src/styles/explore.css', import.meta.url), 'utf8');
  assert.match(css, /@media \(scripting: none\) \{ \.gget \.send \{ display: none; \} \}/);
});

test('a take-over that finds another page says so: the check these tests rest on', async () => {
  answer();
  open = await takeOver(Explore, props(), {}, { html: '<div><p>Something else</p></div>' });
  assert.ok(open.said.some((line) => /hydration/i.test(line)), open.said.join('\n'));
});

test('a filter shows its kind, and the address follows; Back is left alone', async () => {
  answer();
  const el = await explore({}, { address: '/explore/?from=home#list' });
  const before = page.history.length;
  assert.deepEqual(names(el), ALL);
  await press(el, 'Plugins');
  assert.deepEqual(names(el), ALL.slice(1));
  assert.equal(page.location.search + page.location.hash, '?from=home&kind=plugins#list');
  assert.equal(textOf(shown(el, '[aria-pressed=true]')[0]), 'Plugins');
  assert.equal(textOf(el.querySelector('.count')), '2 of 3 shown');
  await press(el, 'All');
  assert.deepEqual(names(el), ALL);
  assert.equal(page.location.search, '?from=home');
  assert.equal(page.history.length, before);
});

test('the address picks the filter, and one that means nothing shows everything', async () => {
  answer();
  assert.deepEqual(names(await explore({}, { address: '/explore/?kind=bots' })), ['farm-bot']);
  open.close();
  assert.deepEqual(names(await explore({}, { address: '/explore/?kind=nonsense' })), ALL);
});

test('the search narrows the list, and says when nothing matches', async () => {
  answer();
  const el = await explore();
  const search = async (text) => {
    const input = el.querySelector('input');
    input.value = text;
    input.dispatchEvent(new page.Event('input', { bubbles: true }));
    await settled();
  };
  await search('crops');
  assert.deepEqual(names(el), ['farm-bot']);
  await search('nothing has this');
  assert.deepEqual(names(el), []);
  assert.equal(shown(el, '.none').length, 1);
  await search('');
  assert.deepEqual(names(el), ALL);
});

test('a bot listed since the build shows; a re-read that fails changes nothing', async () => {
  answer(catalogOf(farmBot, { ...farmBot, repo: 'someone/new-bot' }));
  assert.deepEqual(names(await explore()), ['farm-bot', 'new-bot', ...ALL.slice(1)]);
  open.close();
  answer();
  assert.deepEqual(names(await explore()), ALL);
});

test('a catalog without a bot asks for the first one, but not a reader of plugins', async () => {
  answer();
  const el = await explore({ built: built().slice(1) });
  assert.equal(shown(el, '.no-bots').length, 1);
  assert.deepEqual(names(el), ALL.slice(1));
  await press(el, 'Plugins');
  assert.equal(shown(el, '.no-bots').length, 0);
  await press(el, 'Bots');
  assert.equal(shown(el, '.no-bots').length, 1);
  assert.equal(shown(el, '.none').length, 0, 'one message, not two');
});

test('a catalog the build could not read: the written plugins and a sentence, until the browser reads it', async () => {
  const written = writtenRows([{ repo: SDK, name: 'BotMaker SDK Plugin', summary: 'Plays.' }]);
  answer();
  const el = await explore({ built: written, ok: false });
  assert.deepEqual(names(el), ['BotMaker SDK Plugin']);
  assert.equal(shown(el, '.unread').length, 1);
  assert.equal(shown(el, '.no-bots').length, 0);
  assert.equal(textOf(el.querySelector('.stars')), '');
  open.close();
  answer(catalogOf(farmBot));
  const read = await explore({ built: written, ok: false });
  assert.deepEqual(names(read), ALL);
  assert.equal(shown(read, '.unread').length, 0);
});

test('"Didn\'t open?" shows when Studio did not take the link, and stays through a filter', async (t) => {
  answer();
  const el = await explore();
  // Only the page's own timer is held: the helper waits with Node's.
  const waits = [];
  t.mock.method(page, 'setTimeout', (fn, ms) => { waits.push({ fn, ms }); return 0; });
  await press(el, 'Open in Studio');
  assert.deepEqual(waits.map((wait) => wait.ms), [OPEN_WAIT_MS]);
  assert.equal(shown(el, '.missed').length, 0);
  waits[0].fn();
  await settled();
  assert.equal(shown(el, '.missed').length, 1);
  await press(el, 'Plugins');
  await press(el, 'All');
  assert.equal(shown(el, '.missed').length, 1);
});

/* ---------- Send to my PC ---------- */

const PCS = [{ pcId: 'pc-1', name: 'Home PC', online: true }, { pcId: 'pc-2', name: 'Laptop', online: false }];
function account({ signedIn = true, sent = [] } = {}) {
  return {
    sent,
    signedIn: async () => signedIn,
    connection: async () => ({
      pcs: async () => PCS,
      send: async (pcId, repo) => { sent.push([pcId, repo]); return 'sent'; },
    }),
  };
}

test('Send to my PC: signed out, it leads to the account page', async () => {
  answer();
  const el = await explore({}, {}, account({ signedIn: false }));
  await press(el, 'Send to my PC');
  assert.deepEqual([...el.querySelectorAll('.gsend a')].map((a) => [a.getAttribute('href'), textOf(a)]), [[ACCOUNT_PAGE, SIGNED_OUT]]);
});

test('Send to my PC: picks among the account\'s PCs, not one that is offline', async () => {
  answer();
  const mine = account();
  const el = await explore({}, {}, mine);
  await press(el, 'Send to my PC');
  assert.deepEqual([...el.querySelectorAll('.gsend button')].map((b) => [textOf(b), b.disabled]),
    [['Home PC', false], ['Laptop (offline)', true]]);
  await press(el, 'Home PC');
  assert.deepEqual(mine.sent, [['pc-1', 'someone/farm-bot']]);
  const panel = el.querySelector('.gsend');
  assert.equal(textOf(panel), 'Sent — check Studio on Home PC');
  assert.equal(panel.getAttribute('aria-live'), 'polite');
  assert.equal(page.document.activeElement, panel, 'the keyboard stays in the row');
});

test('Send to my PC: Tab goes through the row in the order it is drawn, the PCs last', async () => {
  answer();
  const el = await explore({}, {}, account());
  await press(el, 'Send to my PC');
  assert.deepEqual(shown(el, '.gget a, .gget button').map(textOf),
    ['Open in Studio', 'Send to my PC', 'Download .bmk', 'Home PC', 'Laptop (offline)']);
});

test('Send to my PC: an answer that comes after a second press is dropped', async () => {
  answer();
  const answers = [];
  const slow = { signedIn: () => new Promise((resolve) => { answers.push(resolve); }), connection: account().connection };
  const el = await explore({}, {}, slow);
  await press(el, 'Send to my PC');
  await press(el, 'Send to my PC');
  answers[1](false);
  await settled();
  answers[0](true);
  await settled();
  assert.equal(textOf(el.querySelector('.gsend')), SIGNED_OUT);
});

test('a publisher\'s list is taken over the same way', async () => {
  open = await takeOver(EntryList, { rows: built().slice(0, 1), send: true }, { account: account() });
  assert.deepEqual(names(open.el), ['farm-bot']);
  await press(open.el, 'Send to my PC');
  assert.equal(open.el.querySelectorAll('.gsend button').length, 2);
});
