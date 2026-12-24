// The docs' order, by reader: every page has one place, and each page's menu holds its own part only. The built site
// is read where it exists: run after `npm run build`, those are skipped without dist/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PARTS, firstPage, keepPart, pagesOf, partOf } from '../src/lib/docs-parts.mjs';

const content = fileURLToPath(new URL('../src/content/docs/', import.meta.url));
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const skip = !existsSync(dist) && 'dist/ not built';
const HOME = 'docs/index';
const written = globSync('**/*.{md,mdx}', { cwd: content }).map((f) => f.replace(/\.mdx?$/, '')).filter((p) => p !== HOME);
const listed = PARTS.flatMap(pagesOf);

const built = (page) => readFileSync(`${dist}${page}/index.html`, 'utf8');
const between = (html, start, end) => {
  const from = html.indexOf(start);
  assert.notEqual(from, -1, `the page has no ${start}`);
  return html.slice(from, html.indexOf(end, from));
};
const hrefs = (html) => [...html.matchAll(/href="(\/docs\/[^"#]+)"/g)].map((m) => m[1]);
// The docs menu, without what the phone adds at its bottom (the site's own links).
const menu = (html) => between(html, '<sl-sidebar-state-persist', '</sl-sidebar-state-persist>');

test('every page of the docs is in one part, once', () => {
  assert.deepEqual([...listed].sort(), [...written].sort());
});

test('a page knows its part, and the docs home has none', () => {
  assert.equal(partOf('docs/how-to/run-a-bot')?.name, 'Run a bot');
  assert.equal(partOf('docs/reference/slot-editors')?.name, 'Make a plugin');
  assert.equal(partOf('docs'), undefined);
});

test('previous and next stop at the edge of a part', () => {
  const [one, two] = PARTS;
  const link = (page) => ({ type: 'link', label: page, href: `/${page}/` });
  const last = pagesOf(one).at(-1);
  assert.deepEqual(keepPart(one, { prev: link(pagesOf(one)[0]), next: link(firstPage(two)) }),
    { prev: link(pagesOf(one)[0]), next: undefined });
  assert.deepEqual(keepPart(two, { prev: link(last), next: undefined }), { prev: undefined, next: undefined });
});

test('the docs home names every part and links every page', { skip }, () => {
  const home = between(built('docs'), '<main', '</main>');
  for (const part of PARTS) assert.ok(home.includes(`>${part.name}</h2>`), `the docs home has no ${part.name}`);
  const lists = between(home, 'class="docs-parts', '</main>').split('<ul').slice(1).map((ul) => hrefs(ul.split('</ul>')[0]));
  assert.deepEqual(lists, PARTS.map((part) => pagesOf(part).map((page) => `/${page}/`)));
});

test('the docs home\'s menu is the parts, each leading to its first page', { skip }, () => {
  assert.deepEqual(hrefs(menu(built('docs'))), PARTS.map((part) => `/${firstPage(part)}/`));
});

test('a page\'s menu holds its own part, whole and in order', { skip }, () => {
  for (const part of PARTS) {
    for (const page of pagesOf(part)) {
      assert.deepEqual(hrefs(menu(built(page))), pagesOf(part).map((p) => `/${p}/`), page);
    }
  }
});

test('a page\'s previous and next pages are in its own part', { skip }, () => {
  for (const part of PARTS) {
    const pages = pagesOf(part);
    pages.forEach((page, i) => {
      const html = built(page);
      const around = [pages[i - 1], pages[i + 1]].filter(Boolean).map((p) => `/${p}/`);
      const foot = html.includes('class="pagination-links') ? between(html, 'class="pagination-links', '</footer>') : '';
      assert.deepEqual(hrefs(foot), around, page);
    });
  }
});

test('every docs page has the bar of readers, its own marked', { skip }, () => {
  for (const page of ['docs', ...listed]) {
    const bar = between(built(page), '<nav class="readers"', '</nav>');
    assert.deepEqual(hrefs(bar), PARTS.map((part) => `/${firstPage(part)}/`), page);
    const marked = [...bar.matchAll(/<a[^>]*aria-current="true"[^>]*>([^<]+)</g)].map((m) => m[1].trim());
    assert.deepEqual(marked, page === 'docs' ? [] : [partOf(page).name], page);
  }
});
