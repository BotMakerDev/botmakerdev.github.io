// The menus name pages that exist. Checked on the built site: run after `npm run build`, skipped without dist/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ACCOUNT, GUIDES, PHONE_APP, SECTIONS, isCurrent } from '../src/lib/nav.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const built = existsSync(dist);
const page = (href) => `${dist}${href.slice(1)}index.html`;

test('every address of the menus is a page of the site, not a redirect', { skip: !built && 'dist/ not built' }, () => {
  for (const href of [...SECTIONS.map((s) => s.href), ACCOUNT, ...Object.values(GUIDES)]) {
    assert.ok(existsSync(page(href)), `${href} is not built`);
    assert.doesNotMatch(readFileSync(page(href), 'utf8'), /http-equiv="refresh"/, `${href} is a redirect`);
  }
});

test('the phone app\'s address leads to the app, not to the Android games', { skip: !built && 'dist/ not built' }, () => {
  const [address, id] = PHONE_APP.split('#');
  const html = readFileSync(page(address), 'utf8');
  const from = html.indexOf(`id="${id}"`);
  assert.notEqual(from, -1, `${address} has no #${id}`);
  assert.match(html.slice(from, html.indexOf('</article>', from)), /botmaker\.apk/);
});

test('without JavaScript every section is still in the page\'s header', { skip: !built && 'dist/ not built' }, () => {
  const html = readFileSync(`${dist}index.html`, 'utf8');
  const header = html.slice(html.indexOf('<header'), html.indexOf('</header>'));
  const menu = header.slice(header.indexOf('<details'), header.indexOf('</details>'));
  for (const { href } of [...SECTIONS, { href: ACCOUNT }]) {
    assert.ok(menu.includes(`href="${href}"`), `the phone's menu has no ${href}`);
  }
});

test('the docs hold every section too, in the bar and in the phone\'s menu', { skip: !built && 'dist/ not built' }, () => {
  const html = readFileSync(page('/docs/'), 'utf8');
  for (const { href } of [...SECTIONS, { href: ACCOUNT }]) {
    const links = html.split(`href="${href}"`).length - 1;
    assert.ok(links >= 2, `${href} is ${links} times in the docs' page: the bar and the phone's menu need one each`);
  }
});

test('an address with no page still leads somewhere: the menu, and a button to each section', { skip: !built && 'dist/ not built' }, () => {
  const html = readFileSync(`${dist}404.html`, 'utf8');
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.match(html, /<details/, 'the phone\'s menu');
  for (const href of ['/', ...SECTIONS.map((s) => s.href)]) assert.ok(main.includes(`href="${href}"`), href);
});

test('a page is in its section, whatever its depth', () => {
  const sectionOf = (path) => SECTIONS.filter((section) => isCurrent(path, section)).map((section) => section.label);
  assert.deepEqual(sectionOf('/docs/how-to/run-a-bot/'), ['Docs']);
  assert.deepEqual(sectionOf('/explore/'), ['Explore']);
  // A plugin's page and a publisher's kept their addresses, outside /explore/.
  assert.deepEqual(sectionOf('/plugins/BotMakerDev/botmaker-sdk/'), ['Explore']);
  assert.deepEqual(sectionOf('/publishers/someone/'), ['Explore']);
  assert.deepEqual(sectionOf('/'), []);
});
