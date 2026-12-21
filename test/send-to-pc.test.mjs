import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { renderRow } from '../src/scripts/gallery.mjs';
import {
  ACCOUNT_PAGE, NO_PCS, SIGNED_OUT, askPcs, panelContents, sendSentence, sendTo,
} from '../src/scripts/send-to-pc.mjs';

// Elements with children, attributes and text, as test/gallery.test.mjs's: nothing parses markup.
function stubDocument() {
  const element = (tag) => ({
    tagName: tag.toUpperCase(),
    children: [],
    attributes: {},
    className: '',
    get textContent() { return this.children.map((c) => c.textContent).join(''); },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    append(...nodes) {
      for (const node of nodes) this.children.push(typeof node === 'string' ? { textContent: node, children: [] } : node);
    },
  });
  return { createElement: element };
}

const all = (el) => [el, ...(el.children ?? []).flatMap(all)];
const nodesOf = (list) => list.flatMap(all);

const bot = {
  kind: 'bot', repo: 'someone/farm-bot', name: 'farm-bot', description: '', rank: 'community', tag: 'v1.0.0',
  stars: 0, letter: 'F', download: 'https://github.com/someone/farm-bot/releases/download/v1.0.0/farm-bot.bmk',
};
const plugin = { kind: 'plugin', repo: 'someone/tools', name: 'tools', description: '', rank: 'community', tag: 'v1.0.0', stars: 0, letter: 'T' };

const home = { pcId: 'pc-1', name: 'Home PC', online: true };
const laptop = { pcId: 'pc-2', name: 'Laptop', online: false };

function account({ signedIn = true, pcs = [home, laptop], answer = 'sent' } = {}) {
  const sent = [];
  return {
    sent,
    signedIn: async () => signedIn,
    connection: async () => ({
      pcs: async () => pcs,
      send: async (pcId, repo) => { sent.push({ pcId, repo }); return answer; },
    }),
  };
}

test('onlyBotsGetTheButton', () => {
  const sendable = (row, options) => all(renderRow(stubDocument(), row, options))
    .some((node) => node.attributes?.['data-send'] === row.repo);
  assert.ok(sendable(bot, { send: true }));
  assert.ok(!sendable(plugin, { send: true }));
  assert.ok(!sendable(bot), 'a build that cannot sign in offers no Send');
  const panel = all(renderRow(stubDocument(), bot, { send: true })).find((n) => n.attributes?.['data-send-panel']);
  assert.equal(panel.attributes.hidden, '');
});

test('signedOutSaysSignInToSend', async () => {
  const state = await askPcs(account({ signedIn: false }));
  assert.deepEqual(state, { kind: 'signed-out' });
  const link = nodesOf(panelContents(stubDocument(), state)).find((n) => n.tagName === 'A');
  assert.equal(link.attributes.href, ACCOUNT_PAGE);
  assert.equal(link.textContent, SIGNED_OUT);
  assert.equal(SIGNED_OUT, 'Sign in to send to your PC');
});

test('offlinePcsAreDisabled', async () => {
  const state = await askPcs(account());
  assert.equal(state.kind, 'pcs');
  const buttons = nodesOf(panelContents(stubDocument(), state)).filter((n) => n.tagName === 'BUTTON');
  assert.deepEqual(buttons.map((b) => [b.attributes['data-send-pc'], 'disabled' in b.attributes, b.textContent]),
    [['pc-1', false, 'Home PC'], ['pc-2', true, 'Laptop (offline)']]);
});

test('noPcsSaysSo', async () => {
  assert.deepEqual(await askPcs(account({ pcs: [] })), { kind: 'said', text: NO_PCS });
});

test('eachReasonHasItsSentence', () => {
  assert.equal(sendSentence('not-yours', home), 'This PC is not on your account.');
  assert.equal(sendSentence('offline', home), 'Home PC is offline.');
  assert.equal(sendSentence('busy', home), 'Too many sends: try again in a minute.');
  assert.equal(sendSentence('bad-repo', home), 'This bot cannot be sent.');
});

test('sentSaysCheckStudio', async () => {
  const acc = account();
  assert.deepEqual(await sendTo(acc, home, bot.repo), { kind: 'said', text: 'Sent — check Studio on Home PC' });
  assert.deepEqual(acc.sent, [{ pcId: 'pc-1', repo: 'someone/farm-bot' }]);
});

const builtGallery = new URL('../dist/gallery/index.html', import.meta.url);

test('galleryCarriesTheCsp', { skip: !existsSync(builtGallery) && 'run npm run build first' }, () => {
  const html = readFileSync(builtGallery, 'utf8');
  const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1].replaceAll('&#39;', "'");
  assert.ok(csp, 'the gallery has a CSP meta');
  // The catalog's re-read and its icons come from raw.githubusercontent.com; the send goes to the relay.
  assert.match(csp, /connect-src [^;]*wss:\/\/pilot\.botmakerhub\.com[^;]*https:\/\/raw\.githubusercontent\.com/);
  assert.match(csp, /img-src [^;]*https:\/\/raw\.githubusercontent\.com/);
  for (const [, body] of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    if (!body.trim()) continue;
    assert.ok(csp.includes(`'sha256-${createHash('sha256').update(body).digest('base64')}'`), 'inline script hashed');
  }
});

test('anUnreachableRelaySaysNotSent', async () => {
  const acc = { signedIn: async () => true, connection: async () => { throw new Error('The relay could not be reached.'); } };
  assert.deepEqual(await sendTo(acc, home, bot.repo), { kind: 'said', text: 'Not sent: The relay could not be reached.' });
  assert.equal((await askPcs(acc)).kind, 'said');
});
