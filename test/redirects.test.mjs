// An address the site had before still leads to the page that took over. Checked on the built site: run after
// `npm run build`, skipped without dist/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const skip = !existsSync(dist) && 'dist/ not built';
const page = (address) => `${dist}${address.slice(1)}index.html`;

const MOVED = {
  '/install/': '/download/',
  '/gallery/': '/explore/',
  '/plugins/': '/explore/?kind=plugins',
};

test('an old address sends to the page that took over', { skip }, () => {
  for (const [from, to] of Object.entries(MOVED)) {
    assert.ok(existsSync(page(from)), `${from} is not built`);
    const target = readFileSync(page(from), 'utf8').match(/<meta http-equiv="refresh" content="\d+;\s*url=([^"]+)"/)?.[1];
    assert.equal(target, to, from);
    assert.ok(existsSync(page(to.split('?')[0])), `${to} is not built`);
  }
});
