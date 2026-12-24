// The steps of a send. The button and what it shows: test/explore.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { NO_PCS, askPcs, sendSentence, sendTo } from '../src/scripts/send-to-pc.mjs';

const REPO = 'someone/farm-bot';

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

test('asksWhoIsSignedInThenListsTheirPcs', async () => {
  assert.deepEqual(await askPcs(account({ signedIn: false })), { kind: 'signed-out' });
  assert.deepEqual(await askPcs(account()), { kind: 'pcs', pcs: [home, laptop] });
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
  assert.deepEqual(await sendTo(acc, home, REPO), { kind: 'said', text: 'Sent — check Studio on Home PC' });
  assert.deepEqual(acc.sent, [{ pcId: 'pc-1', repo: 'someone/farm-bot' }]);
});

const builtExplore = new URL('../dist/explore/index.html', import.meta.url);

test('exploreCarriesTheCsp', { skip: !existsSync(builtExplore) && 'run npm run build first' }, () => {
  const html = readFileSync(builtExplore, 'utf8');
  const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1].replaceAll('&#39;', "'");
  assert.ok(csp, 'Explore has a CSP meta');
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
  assert.deepEqual(await sendTo(acc, home, REPO), { kind: 'said', text: 'Not sent: The relay could not be reached.' });
  assert.equal((await askPcs(acc)).kind, 'said');
});
