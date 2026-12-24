// The Download page and the docs page that holds every other way to install. Checked on the built site: run after
// `npm run build`, skipped without dist/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const skip = !existsSync(dist) && 'dist/ not built';
const read = (file) => readFileSync(`${dist}${file}`, 'utf8');
const main = (html) => html.slice(html.indexOf('<main'), html.indexOf('</main>'));
const block = (html, id) => {
  const from = html.indexOf(`id="${id}"`);
  assert.notEqual(from, -1, `no #${id}`);
  return html.slice(from, html.indexOf('</article>', from));
};

test('the computer\'s side has both systems, readable without JavaScript', { skip }, () => {
  const computer = block(read('download/index.html'), 'computer');
  const panels = [...computer.matchAll(/<div[^>]*data-panel="(\w+)"[^>]*>/g)];
  assert.deepEqual(panels.map((m) => m[1]), ['linux', 'windows']);
  for (const [tag] of panels) assert.doesNotMatch(tag, /\shidden/);
  assert.match(computer, /curl -fsSL https:\/\/botmakerhub\.com\/botmaker-studio\/install\.sh \| sudo bash/);
  assert.match(computer, /href="https:\/\/[^"]+-windows-x64\.msi"/);
});

test('the phone\'s side has the code to scan, and the buttons a phone presses', { skip }, () => {
  const phone = block(read('download/index.html'), 'phone-app');
  assert.match(phone, /<svg/);
  // F-Droid itself first: without it the next button opens nothing. Its page, never the file (2026-12-24, the user's call).
  assert.ok(phone.indexOf('href="https://f-droid.org/"') > 0);
  assert.ok(phone.indexOf('href="https://f-droid.org/"') < phone.indexOf('href="fdroidrepos:'));
  assert.doesNotMatch(phone, /f-droid\.org\/[^"]*\.apk/);
  assert.match(phone, /href="fdroidrepos:\/\/botmakerhub\.com\/fdroid\/repo\?fingerprint=[0-9A-F]{64}"/);
  assert.match(phone, /href="obtainium:\/\/app\//);
  assert.match(phone, /href="[^"]+\/botmaker\.apk"/);
});

test('Download says nothing of emulators or the Android SDK: that is the docs\'', { skip }, () => {
  assert.doesNotMatch(main(read('download/index.html')), /emulator|sdkmanager|Android games/i);
});

test('every other way to install is in the docs', { skip }, () => {
  const docs = main(read('docs/how-to/install-studio/index.html'));
  for (const id of ['by-hand', 'the-appimage']) assert.ok(docs.includes(`id="${id}"`), `the docs have no #${id}`);
  for (const said of ['botmaker-studio.repo', '/etc/apt/keyrings/botmaker.asc', '.AppImage', '-windows-x64.msi',
    'jbang', 'checksums_sha256.txt', '/fdroid/repo?fingerprint=']) {
    assert.ok(docs.includes(said), `the docs have no ${said}`);
  }
});

test('every #place Download and the docs link on each other exists', { skip }, () => {
  for (const page of ['download', 'docs/how-to/install-studio', 'docs/how-to/follow-from-your-phone']) {
    const places = [...main(read(`${page}/index.html`)).matchAll(/href="(\/[^"#]*)#([^"]+)"/g)];
    assert.notEqual(places.length, 0, `${page} links to no #place`);
    for (const [, address, id] of places) {
      assert.ok(read(`${address.slice(1)}index.html`).includes(`id="${id}"`), `${page}: ${address}#${id}`);
    }
  }
});

// Studio has no macOS build since 1.19 (2026-12-22): until it has one, no page may promise it.
// Only the site's own words count: a page that shows the catalog holds what listings say of themselves, and a listing
// must not be able to stop the daily build. So Home is read from its sources, and the listings' pages not at all.
test('no page names macOS', { skip }, () => {
  const mac = /macOS|\bMac\b/;
  const pages = globSync(['download/index.html', 'docs/**/*.html', 'privacy/index.html', 'account/index.html'], { cwd: dist });
  assert.ok(pages.length > 20, `only ${pages.length} pages read`);
  for (const file of pages) {
    const text = read(file).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(text, mac, file);
  }
  const src = fileURLToPath(new URL('../src/', import.meta.url));
  for (const file of globSync(['pages/index.astro', 'components/home/*.astro'], { cwd: src })) {
    assert.doesNotMatch(readFileSync(`${src}${file}`, 'utf8'), mac, file);
  }
});
