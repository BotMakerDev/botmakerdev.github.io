import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { AccountConnection, TOKEN_EVERY_MS, followVisibility } from '../src/lib/account/relay.mjs';

// A WebSocket the test drives: it opens on the next tick, records what is sent and lets the test answer.
class FakeSocket {
  static made = [];

  constructor(url) {
    this.url = url;
    this.sent = [];
    this.closed = null;
    FakeSocket.made.push(this);
    queueMicrotask(() => this.onopen?.());
  }

  send(text) {
    this.sent.push(JSON.parse(text));
  }

  close(code, reason) {
    this.closed = { code, reason };
  }

  answer(message) {
    this.onmessage?.({ data: JSON.stringify({ v: 1, ...message }) });
  }

  end(reason) {
    this.onclose?.({ code: 1000, reason });
  }

  types() {
    return this.sent.map((m) => m.type);
  }
}

function connection() {
  FakeSocket.made = [];
  let n = 0;
  const conn = new AccountConnection({
    url: 'wss://relay.test/relay/account',
    getToken: async () => `token-${++n}`,
    WebSocketImpl: FakeSocket,
  });
  return conn;
}

const last = () => FakeSocket.made.at(-1);

test('opensWithAuthFirst', async () => {
  const conn = connection();
  await conn.open();
  assert.deepEqual(last().sent[0], { type: 'auth', v: 1, idToken: 'token-1' });
  conn.close();
});

test('refreshesTokenEvery50Minutes', async () => {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  try {
    const conn = connection();
    await conn.open();
    mock.timers.tick(TOKEN_EVERY_MS);
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(last().sent[1], { type: 'token', v: 1, idToken: 'token-2' });
    mock.timers.tick(TOKEN_EVERY_MS);
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(last().types(), ['auth', 'token', 'token']);
    conn.close();
  } finally {
    mock.timers.reset();
  }
});

test('reopensWithFreshTokenWhenVisibleAgain', async () => {
  const conn = connection();
  await conn.open();
  const doc = { visibilityState: 'visible', listeners: [], addEventListener(_, f) { this.listeners.push(f); },
    removeEventListener() {} };
  let reopened = 0;
  followVisibility(conn, doc, () => reopened++);
  const first = last();
  doc.visibilityState = 'hidden';
  await doc.listeners[0]();
  assert.equal(first.closed.code, 1000);
  doc.visibilityState = 'visible';
  await doc.listeners[0]();
  assert.notEqual(last(), first);
  assert.deepEqual(last().sent[0], { type: 'auth', v: 1, idToken: 'token-2' });
  assert.equal(reopened, 1);
  conn.close();
});

test('pcsAndDevicesAreListed', async () => {
  const conn = connection();
  await conn.open();
  const pcs = conn.pcs();
  last().answer({ type: 'pcs', list: [{ pcId: 'P', name: 'Desk PC', online: true, approved: true }] });
  assert.deepEqual(await pcs, [{ pcId: 'P', name: 'Desk PC', online: true, approved: true }]);
  const devices = conn.devices();
  last().answer({ type: 'devices', list: [] });
  assert.deepEqual(await devices, []);
  conn.close();
});

test('removeDeviceSendsRemoveDevice', async () => {
  const conn = connection();
  await conn.open();
  const left = conn.removeDevice('D1');
  assert.deepEqual(last().sent.at(-1), { type: 'remove-device', v: 1, deviceId: 'D1' });
  last().answer({ type: 'devices', list: [] });
  assert.deepEqual(await left, []);
  const unknown = conn.removeDevice('D2');
  last().answer({ type: 'error', of: 'remove-device', reason: 'unknown-device' });
  await assert.rejects(unknown, { reason: 'unknown-device' });
  conn.close();
});

test('deleteAccountSendsDeleteAccount', async () => {
  const conn = connection();
  await conn.open();
  const stale = conn.deleteAccount();
  assert.deepEqual(last().sent.at(-1), { type: 'delete-account', v: 1 });
  last().answer({ type: 'error', of: 'delete-account', reason: 'sign-in-again' });
  await assert.rejects(stale, { reason: 'sign-in-again' });
  const deleted = conn.deleteAccount();
  last().end('Account deleted');
  await deleted;
});

test('sendAnswersSentOrTheReason', async () => {
  const conn = connection();
  await conn.open();
  const sent = conn.send('P', 'LiQiyeDev/SwordXStaff');
  assert.deepEqual(last().sent.at(-1), { type: 'send', v: 1, pcId: 'P', repo: 'LiQiyeDev/SwordXStaff' });
  last().answer({ type: 'sent', pcId: 'P' });
  assert.equal(await sent, 'sent');
  const offline = conn.send('P', 'LiQiyeDev/SwordXStaff');
  last().answer({ type: 'error', of: 'send', reason: 'offline' });
  assert.equal(await offline, 'offline');
  conn.close();
});

test('neverRegistersADevice', async () => {
  const conn = connection();
  await conn.open();
  conn.pcs().catch(() => {});
  conn.devices().catch(() => {});
  conn.removeDevice('D1').catch(() => {});
  conn.send('P', 'a/b').catch(() => {});
  await conn.refresh();
  conn.close();
  const types = FakeSocket.made.flatMap((s) => s.types());
  assert.ok(!types.includes('register-device'));
  assert.ok(!types.includes('hello-device'));
});

const built = new URL('../dist/account/index.html', import.meta.url);

test('accountPageCarriesTheCsp', { skip: !existsSync(built) && 'run npm run build first' }, () => {
  const html = readFileSync(built, 'utf8');
  const meta = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/);
  assert.ok(meta, 'the account page has a CSP meta');
  const csp = meta[1].replaceAll('&#39;', "'");
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /connect-src [^;]*'self'[^;]*wss:\/\/pilot\.botmakerhub\.com[^;]*https:\/\/api\.github\.com/);
  assert.match(csp, /connect-src [^;]*https:\/\/identitytoolkit\.googleapis\.com/);
  assert.match(csp, /script-src [^;]*'self'/);
  assert.doesNotMatch(csp, /unsafe-eval|google-analytics|googletagmanager/);
  // Every inline script the page carries is allowed by its hash, or the theme would not boot.
  for (const [, body] of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    if (!body.trim()) continue;
    const hash = `'sha256-${createHash('sha256').update(body).digest('base64')}'`;
    assert.ok(csp.includes(hash), `inline script allowed by ${hash}`);
  }
});
