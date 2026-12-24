// What Home shows and links. Checked on the built page: run after `npm run build`, skipped without dist/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const built = existsSync(dist);
const unbuilt = { skip: !built && 'dist/ not built' };
const read = (path) => readFileSync(`${dist}${path}`, 'utf8');
const home = built ? read('index.html') : '';
const main = home.slice(home.indexOf('<main'), home.indexOf('</main>'));
const [beforeCatalog, catalog = ''] = main.split('data-from-catalog');
const loop = beforeCatalog.slice(beforeCatalog.indexOf('data-loop'));

const count = (text, wanted) => text.split(wanted).length - 1;
const hrefs = (html) => [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);

test('Home says what BotMaker does', unbuilt, () => {
  const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(main)[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  assert.equal(h1, 'Build a bot from blocks. Let it play.');
  assert.match(main, /Linux and Windows\. Free for noncommercial use\./);
  // A catalog description is its author's own text.
  assert.doesNotMatch(home.replace(catalog, ''), /mac\s?os/i);
});

test('one loop holds the three steps in order, the demo editor in the first', unbuilt, () => {
  const steps = [...loop.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map((match) => match[1]);
  assert.deepEqual(steps, ['Build it', 'Watch it work', 'Leave it running']);
  assert.equal(count(main, 'data-demo'), 1);
  const demo = loop.indexOf('data-demo');
  assert.ok(demo > loop.indexOf('Build it') && demo < loop.indexOf('Watch it work'));
  assert.doesNotMatch(main, /<video/);
});

test('without JavaScript the demo still shows its program, as blocks and as Java', unbuilt, () => {
  assert.match(loop, /Counting Loop/);
  assert.match(loop.replace(/<[^>]+>/g, ''), /System\.out\.println\("Hello!"\);|println\(&quot;Hello!&quot;\);/);
});

test('at most four catalog entries, then the way to all of them', unbuilt, () => {
  // The same build's Explore says whether the catalog read and holds a bot: without one the section is left out.
  if (!/<span class="kind"[^>]*>Bot</.test(read('explore/index.html'))) return assert.equal(catalog, '');
  const entries = count(catalog, 'data-entry');
  assert.ok(entries >= 1 && entries <= 4, `${entries} entries`);
  assert.match(catalog, /Explore all/);
});

test('every link of Home that stays on the site leads to a page, and to a place that page has', unbuilt, () => {
  const inside = hrefs(main).filter((href) => href.startsWith('/'));
  assert.ok(inside.length >= 4);
  for (const href of inside) {
    const [path, id] = href.split('#');
    assert.ok(existsSync(`${dist}${path.slice(1)}index.html`), `${href} is not built`);
    if (id) assert.ok(read(`${path.slice(1)}index.html`).includes(`id="${id}"`), `${href}: the page has no such place`);
  }
});
