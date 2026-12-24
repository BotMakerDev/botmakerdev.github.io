import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { failures, looks, ratio } from '../tools/check-contrast.mjs';
import { DARK, LIGHT } from '../src/lib/code-themes.mjs';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');

test('ratio is WCAG\'s', () => {
  assert.equal(ratio('#000000', '#ffffff'), 21);
  assert.equal(ratio('#777', '#777'), 1);
  assert.ok(ratio('#15171c', '#f1f3f6') >= 4.5);
});

test('the dark look is the light one with its own colours over it', () => {
  const { light, dark } = looks(css);
  assert.notEqual(dark.bg, light.bg);
  assert.equal(dark.k1, light.k1);
});

test('every pair the pages draw is AA in both looks', () => {
  assert.deepEqual(failures(css), []);
});

test('the docs\' code blocks use the tokens\' Java colours', () => {
  const { light, dark } = looks(css);
  for (const [theme, t] of [[LIGHT, light], [DARK, dark]]) {
    const colours = Object.fromEntries(theme.tokenColors.map((c) => [c.scope[0], c.settings.foreground]));
    assert.deepEqual(
      [theme.colors['editor.background'], theme.colors['editor.foreground'], colours.comment, colours.keyword,
        colours['entity.name.function'], colours.string],
      [t['code-bg'], t.fg, t.muted, t.kw, t.fn, t.st],
      theme.name,
    );
  }
});

test('a mixed background is mixed as color-mix does', () => {
  const light = css.replace('--accent-text: #b8480c;', '--accent-text: #d4550f;');
  assert.notEqual(light, css, 'the light --accent-text in tokens.css changed: update this test');
  // color-mix(#b8480c 10%, #ffffff) = #f8ede7.
  assert.ok(failures(light).some((line) => line.includes('on --accent 10% bg #f8ede7 is ')));
});

test('a token under AA is reported', () => {
  const bad = css.replace('--muted: #59606c;', '--muted: #a5abb5;');
  assert.notEqual(bad, css, 'the light --muted in tokens.css changed: update this test');
  assert.ok(failures(bad).some((line) => line.startsWith('light: --muted #a5abb5 on --bg')));
});
