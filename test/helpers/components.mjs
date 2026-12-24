// The site's Vue components in a test: compiled once per test file, drawn as the build draws them, then taken over in a
// happy-dom window as the page's script does. Vue says on the console when what it finds is not what it would draw, so
// a take-over that says anything there fails.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Window } from 'happy-dom';

const root = fileURLToPath(new URL('../../', import.meta.url));

export const page = new Window({ url: 'https://botmakerhub.com/explore/' });

// Vue looks for its document when it is imported, and its Vite plugin imports it: the window comes before both.
for (const name of ['document', 'Element', 'HTMLElement', 'SVGElement', 'MathMLElement', 'Node', 'Event', 'MouseEvent']) {
  if (page[name]) globalThis[name] = page[name];
}
globalThis.window = page;

const { createSSRApp, nextTick } = await import('vue');
const { renderToString } = await import('vue/server-renderer');
const { default: vuePlugin } = await import('@vitejs/plugin-vue');
const { build } = await import('vite');

// Inside node_modules, so the compiled components find the same `vue` as this file.
const cache = `${root}node_modules/.cache/`;
mkdirSync(cache, { recursive: true });
const out = mkdtempSync(`${cache}components-`);
process.on('exit', () => rmSync(out, { recursive: true, force: true }));

/** Each compiled component, and its folder under src/components/. */
const FOLDERS = { Account: 'account', EntryList: 'explore', EntryRow: 'explore', Explore: 'explore' };
await build({
  configFile: false,
  root,
  publicDir: false,
  logLevel: 'error',
  plugins: [vuePlugin()],
  define: { 'process.env.NODE_ENV': '"development"' },
  build: {
    outDir: out,
    minify: false,
    lib: {
      entry: Object.fromEntries(Object.entries(FOLDERS)
        .map(([name, folder]) => [name, `${root}src/components/${folder}/${name}.vue`])),
      formats: ['es'],
    },
    // Firebase loads only at a sign-in, which no test makes.
    rolldownOptions: { external: ['vue', /^firebase\//] },
  },
});

/** The compiled components, by name. */
export const components = Object.fromEntries(await Promise.all(Object.keys(FOLDERS).map(async (name) =>
  [name, (await import(pathToFileURL(`${out}/${name}.js`))).default])));

/** A component as the build writes it. @returns {Promise<string>} */
export const draw = (component, props) => renderToString(createSSRApp(component, props));

/** Everything pending in Vue and in the promises a click started. */
export async function settled() {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => { setTimeout(resolve, 0); });
    await nextTick();
  }
}

/**
 * Draws a component, then takes it over with the same props and `more`.
 *
 * @param {{html?: string, address?: string}} [options] other HTML to take over; the page's address
 * @returns {Promise<{el: any, said: string[], close: () => void}>} `said` is what Vue said on the console
 */
export async function takeOver(component, props, more = {}, { html, address = '/explore/' } = {}) {
  page.happyDOM.setURL(`https://botmakerhub.com${address}`);
  const el = page.document.createElement('div');
  el.innerHTML = html ?? await draw(component, props);
  page.document.body.append(el);
  const said = [];
  const { warn, error } = console;
  console.warn = console.error = (...words) => { said.push(words.join(' ')); };
  const app = createSSRApp(component, { ...props, ...more });
  try {
    app.mount(el);
    await settled();
  } finally {
    Object.assign(console, { warn, error });
  }
  if (html === undefined) assert.deepEqual(said, []);
  return { el, said, close: () => { app.unmount(); el.remove(); } };
}

/** The shown elements a selector finds: neither they nor what holds them is hidden. */
export const shown = (el, selector) => [...el.querySelectorAll(selector)].filter((node) => {
  for (let at = node; at && at !== el; at = at.parentElement) {
    if (at.hasAttribute('hidden') || at.style.display === 'none') return false;
  }
  return true;
});

/** An element's text, its spaces as a reader sees them. */
export const textOf = (node) => node.textContent.replace(/\s+/g, ' ').trim();

/** Presses the shown button or link that says `text`. */
export async function press(el, text) {
  const found = shown(el, 'button, a').find((node) => textOf(node) === text);
  assert.ok(found, `nothing says "${text}"`);
  found.dispatchEvent(new page.MouseEvent('click', { bubbles: true, cancelable: true }));
  await settled();
}
