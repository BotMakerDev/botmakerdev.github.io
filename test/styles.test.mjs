// No class in the stylesheets, or in a component's own style, that nothing wears, and no page without the stylesheet of
// a class it wears. A class is looked for inside quotes (an attribute, a :class, a classList call), not in prose; a
// name such as 'count' that is also a quoted word elsewhere can still hide a dead rule. A class of Starlight's is not
// in the sources, so starlight.css is checked on the built docs. public/assets/ is not checked: the project pages wear
// it, and they are in other repositories.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BLOCKS } from '../src/demo/blocks.mjs';
import { RANK_LABEL } from '../src/lib/catalog-read.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const notBuilt = !existsSync(`${root}dist`) && 'dist/ not built';

function read(folder, wanted) {
  return readdirSync(root + folder, { recursive: true })
    .filter((name) => wanted.test(name))
    .map((name) => [`${folder}/${name}`, readFileSync(`${root}${folder}/${name}`, 'utf8')]);
}

const STYLE = /<style[^>]*>([\s\S]*?)<\/style>/g;
const sources = [...read('src', /\.(astro|vue|mjs|ts|md|mdx)$/), ['public/assets/copy.js', readFileSync(`${root}public/assets/copy.js`, 'utf8')]];

/** The words a source has inside quotes: every class it could put on an element, and then some. */
function quoted(text) {
  const markup = text.replace(STYLE, '').replace(/^\s*(\/\/|\*).*$/gm, '');
  const strings = markup.match(/"[^"\n]*"|'[^'\n]*'|`[^`]*`/g) ?? [];
  return new Set(strings.join(' ').split(/[^\w-]+/));
}
const words = new Map(sources.map(([name, text]) => [name, quoted(text)]));
const everyWord = new Set([...words.values()].flatMap((set) => [...set]));
// Put together from data: a block's class from its category (DemoEditor.astro, demo/editor.mjs), a rank's from its name.
const made = new Set([...Object.values(BLOCKS).map((block) => `k-${block.category}`), ...Object.keys(RANK_LABEL)]);

/** The classes a stylesheet's selectors name. */
function classes(css) {
  const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{};]+(?=\{)/g) ?? [];
  const names = selectors.filter((s) => !s.trim().startsWith('@')).join('\n').matchAll(/\.([A-Za-z_][\w-]*)/g);
  return [...new Set([...names].map((m) => m[1]))];
}
const styles = new Map(read('src/styles', /\.css$/).map(([name, css]) => [name.split('/').pop(), classes(css)]));

/** The classes a built page wears. */
const worn = (html) => new Set([...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)));

test('every class of a stylesheet is worn', () => {
  const unused = [...styles].filter(([name]) => name !== 'starlight.css')
    .flatMap(([name, own]) => own.filter((c) => !made.has(c) && !everyWord.has(c)).map((c) => `${name} .${c}`));
  assert.deepEqual(unused, []);
});

test('every class of a component\'s own style is worn in that component', () => {
  const unused = sources.flatMap(([name, text]) => [...text.matchAll(STYLE)]
    .flatMap((m) => classes(m[1]))
    .filter((c) => !words.get(name).has(c))
    .map((c) => `${name} .${c}`));
  assert.deepEqual(unused, []);
});

test('every class starlight.css names is in the built docs', { skip: notBuilt }, () => {
  const docs = worn(read('dist/docs', /\.html$/).map(([, html]) => html).join('\n'));
  assert.deepEqual(styles.get('starlight.css').filter((c) => !docs.has(c)), []);
});

test('site.css holds the base: no class of Explore\'s rows or of a plugin\'s page', () => {
  for (const name of ['explore.css', 'plugin.css']) {
    // A row may place a button or a note of the base; every other class of the page is the page's alone.
    assert.deepEqual(styles.get(name).filter((c) => styles.get('site.css').includes(c) && !['btn', 'note'].includes(c)), [], name);
  }
});

test('the base is one layer, so a page\'s own rule wins in whatever order the build links them', () => {
  const css = readFileSync(`${root}src/styles/site.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').trim();
  assert.match(css, /^@layer base \{/);
  let depth = 0;
  const closes = [...css].findIndex((c) => (c === '{' && depth++ < 0) || (c === '}' && --depth === 0));
  assert.equal(closes, css.length - 1, 'nothing after the layer');
});

test('a page links the stylesheet of each class it wears', { skip: notBuilt }, () => {
  const missing = read('dist', /\.html$/).filter(([name]) => !name.startsWith('dist/docs/')).flatMap(([name, html]) => {
    const linked = [...html.matchAll(/\/_astro\/[^"]+\.css/g)].map((m) => readFileSync(`${root}dist${m[0]}`, 'utf8')).join('\n');
    const has = new Set(classes(linked));
    const wears = worn(html);
    return ['explore.css', 'plugin.css', 'account.css', 'demo.css']
      .flatMap((sheet) => styles.get(sheet)).filter((c) => wears.has(c) && !has.has(c)).map((c) => `${name} .${c}`);
  });
  assert.deepEqual(missing, []);
});
