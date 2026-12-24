// The dark look is written twice in tokens.css — once for the system setting (inside the media query) and
// once for the toggle ([data-theme='dark']) — because CSS cannot share a declaration block between the two.
// This keeps the copies equal, so system-dark and toggle-dark never drift apart, and the looks one design: dark
// changes colours, never a font, a corner or a colour of the blocks, which are Studio's in both.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tokens } from '../tools/check-contrast.mjs';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');

function declarations(afterSelector) {
  const start = css.indexOf(afterSelector);
  assert.ok(start >= 0, `no ${afterSelector} in tokens.css`);
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  return css
    .slice(open + 1, close)
    .split(';')
    .map((d) => d.replace(/\/\*.*?\*\//gs, '').trim())
    .filter(Boolean)
    .sort();
}

test('system-dark and toggle-dark declare the same tokens', () => {
  assert.deepEqual(declarations(":root:not([data-theme='light'])"), declarations(":root[data-theme='dark']"));
});

test('dark changes colours only, each of a token light has', () => {
  const light = tokens(css, ':root');
  for (const [name, value] of Object.entries(tokens(css, ":root[data-theme='dark']"))) {
    assert.match(value, /^#[0-9a-f]{6}$/, `dark --${name} is not a colour`);
    assert.ok(light[name], `dark --${name} has no light value`);
  }
});

test('a block has one colour in both looks', () => {
  const dark = tokens(css, ":root[data-theme='dark']");
  for (const name of ['k1', 'k2', 'k3', 'k4', 'k-fg']) assert.equal(dark[name], undefined, `--${name}`);
});
