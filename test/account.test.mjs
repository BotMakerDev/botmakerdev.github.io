// The account page: what it shows in each state, and what its buttons do, on a made-up sign-in and relay.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { components, page, press, settled, shown, takeOver, textOf } from './helpers/components.mjs';
import {
  accountView, deletionItems, deletionProblem, linkProblem, signInProblem,
} from '../src/scripts/account.mjs';
import { AccountConnection, REMOVE_WARNING } from '../src/lib/account/relay.mjs';

const { Account } = components;
const google = { providerId: 'google.com', uid: '1' };
const github = { providerId: 'github.com', uid: '42' };
const ana = { email: 'ana@example.com', providerData: [google] };
const DESK = { pcId: 'd', name: 'Desk', online: true, approved: true };
const LAPTOP = { pcId: 'l', name: '', online: false, approved: true };
const PIXEL = { deviceId: 'p', name: 'Pixel', lastSeen: '2026-12-20T10:00:00Z' };
const TABLET = { deviceId: 't', name: 'Tablet', lastSeen: '' };

/* ---------- the view of a state ---------- */

test('a build without sign-in says so, whatever else', () => {
  const view = accountView({ configured: false });
  assert.equal(view.kind, 'unconfigured');
  assert.match(view.line, /not set up on this copy/);
});

test('until the browser knows who is signed in, it is loading', () => {
  assert.equal(accountView({ configured: true }).kind, 'loading');
});

test('sign-in that did not load is told, not waited for', () => {
  const view = accountView({ configured: true, failed: 'Failed to fetch' });
  assert.equal(view.kind, 'unavailable');
  assert.match(view.line, /Failed to fetch/);
});

test('nobody signed in', () => {
  assert.equal(accountView({ configured: true, user: null }).kind, 'signed-out');
});

test('signed in: by which methods, and the lists while they are asked for', () => {
  const view = accountView({ configured: true, user: { ...ana, providerData: [google, github] } });
  assert.equal(view.kind, 'signed-in');
  assert.equal(view.line, 'Signed in with Google and GitHub · ana@example.com');
  assert.equal(view.relay, 'asking');
  assert.equal(accountView({ configured: true, user: { providerData: [github] } }).line, 'Signed in with GitHub');
});

test('a relay that cannot be reached leaves the lists unknown, not empty', () => {
  const view = accountView({ configured: true, user: ana, problem: 'The relay could not be reached.' });
  assert.equal(view.kind, 'signed-in');
  assert.equal(view.relay, 'unreachable');
  assert.notEqual(view.unknown, accountView({ configured: true, user: ana }).unknown);
});

test('lists that came stay, whatever goes wrong after', () => {
  const view = accountView({ configured: true, user: ana, listed: true, problem: 'Pixel could not be removed: busy' });
  assert.equal(view.relay, 'listed');
  assert.equal(view.unknown, '');
});

/* ---------- sentences ---------- */

test('deleting names what it takes, one or several, known or not', () => {
  assert.deepEqual(deletionItems([DESK], [PIXEL, TABLET]).slice(0, 2),
    ['Desk becomes unowned and changes its keys.', 'Pixel, Tablet lose your PCs.']);
  assert.deepEqual(deletionItems([DESK, LAPTOP], [PIXEL]).slice(0, 2),
    ['Desk, Unnamed PC become unowned and change their keys.', 'Pixel loses your PCs.']);
  assert.equal(deletionItems([], []).length, 1);
  assert.deepEqual(deletionItems(null, null).slice(0, 2),
    ['Your PCs become unowned and change their keys.', 'Your phones lose your PCs.']);
});

test('what did not work is said in words the reader can act on', () => {
  assert.match(signInProblem({ code: 'auth/account-exists-with-different-credential' }), /other sign-in method/);
  assert.match(signInProblem({ code: 'auth/popup-closed-by-user', message: 'x' }), /window was closed/);
  assert.equal(signInProblem({ message: 'No network.' }), 'Sign-in did not finish: No network.');
  assert.match(linkProblem({ code: 'auth/credential-already-in-use' }), /already another BotMaker account/);
  assert.match(deletionProblem({ reason: 'sign-in-again' }), /not fresh enough/);
  assert.equal(deletionProblem({ message: 'x' }), 'The account was not deleted: x');
  assert.match(deletionProblem({ message: 'x' }, true), /PCs and phones are gone from it/);
});

/* ---------- the page ---------- */

/** A sign-in and a relay to press buttons on. `did` is what was asked of them, in order. */
function world({ user = ana, pcs = [DESK, LAPTOP], devices = [PIXEL, TABLET], listings = async () => ({ kind: 'link' }), ...more } = {}) {
  const did = [];
  let changed;
  let now = user;
  const be = (next) => { now = next; changed(next); };
  const connection = {
    socket: null,
    onClosed: () => {},
    async open() { did.push('open'); this.socket = { readyState: WebSocket.OPEN }; },
    close() { did.push('close'); this.socket = null; },
    async refresh() { did.push('refresh'); },
    pcs: async () => pcs,
    devices: async () => devices,
    async removeDevice(id) { did.push(`remove ${id}`); return devices.filter((d) => d.deviceId !== id); },
    async deleteAccount() { did.push('relay forgets'); this.socket = null; },
    ...more.connection,
  };
  const services = {
    watchUser: async (tell) => { changed = tell; tell(now); },
    currentUser: async () => now,
    signIn: async (provider) => { did.push(`sign in ${provider}`); be(ana); },
    signOut: async () => { did.push('sign out'); be(null); },
    linkGitHub: async () => { did.push('link'); now.providerData = [google, github]; },
    reauthenticate: async () => { did.push('reauthenticate'); },
    deleteFirebaseUser: async () => { did.push('firebase forgets'); be(null); },
    connect: () => Object.create(connection),
    listings,
    ...more.services,
  };
  return { did, services, connection, be };
}

let open;
async function account(at, props = { configured: true }) {
  open = await takeOver(Account, props, { services: at?.services }, { address: '/account/' });
  return open.el;
}
const said = (el, selector) => shown(el, selector).map(textOf);
const answering = (yes) => {
  const asked = [];
  globalThis.confirm = (question) => { asked.push(question); return yes; };
  return asked;
};
afterEach(() => {
  open?.close();
  open = undefined;
  delete globalThis.confirm;
});

test('a build without sign-in asks nothing of anyone', async () => {
  const el = await account(undefined, { configured: false });
  assert.match(textOf(el), /not set up on this copy/);
  assert.deepEqual(shown(el, 'button'), []);
});

test('Firebase that does not load is said', async () => {
  const el = await account(world({ services: { watchUser: async () => { throw new Error('Failed to fetch'); } } }));
  assert.match(textOf(el), /could not be loaded: Failed to fetch/);
});

test('signed out: two ways in, then the account', async () => {
  const at = world({ user: null });
  const el = await account(at);
  assert.deepEqual(said(el, 'button'), ['Sign in with Google', 'Sign in with GitHub']);
  await press(el, 'Sign in with GitHub');
  assert.deepEqual(at.did, ['sign in github', 'open']);
  assert.deepEqual(said(el, 'h1'), ['Your account']);
  assert.equal(page.document.activeElement, el.querySelector('h1'), 'the pressed button is gone: the keyboard is at the title');
});

test('a sign-in that fails says why, and the next try starts clean', async () => {
  let fail = true;
  const at = world({ user: null });
  const { signIn } = at.services;
  at.services.signIn = async (provider) => { if (fail) throw new Error('No network.'); return signIn(provider); };
  const el = await account(at);
  await press(el, 'Sign in with Google');
  assert.deepEqual(said(el, '[role=alert]'), ['Sign-in did not finish: No network.']);
  fail = false;
  await press(el, 'Sign in with Google');
  assert.deepEqual(said(el, '[role=alert]'), []);
});

test('signed in: the PCs, the phones and when each was seen', async () => {
  const el = await account(world());
  assert.deepEqual(said(el, '[data-pcs] li'), ['Desk Online', 'Unnamed PC Offline']);
  const [pixel, tablet] = said(el, '[data-devices] li');
  assert.match(pixel, /^Pixel Seen .*20.* Remove$/);
  assert.equal(tablet, 'Tablet Remove');
  assert.equal(el.querySelector('[data-devices] button').getAttribute('aria-label'), 'Remove Pixel');
  assert.ok(textOf(el).includes(REMOVE_WARNING));
});

test('an account with nothing on it says what to do', async () => {
  const text = textOf(await account(world({ pcs: [], devices: [] })));
  assert.match(text, /No PC is on this account yet\. In Studio, open Remote Pilot and sign in\./);
  assert.match(text, /No phone is on this account yet\./);
});

test('a relay that cannot be reached: said once, and neither list claims to be empty', async () => {
  const el = await account(world({ connection: { open: async () => { throw new Error('The relay could not be reached.'); } } }));
  assert.deepEqual(said(el, '[role=alert]'), ['Your PCs and phones could not be listed. The relay could not be reached.']);
  assert.doesNotMatch(textOf(el), /No PC is on|No phone is on/);
});

test('removing a phone asks first, then lists what is left', async () => {
  const at = world();
  const el = await account(at);
  const remove = () => {
    el.querySelector('[data-devices] button').dispatchEvent(new page.MouseEvent('click', { bubbles: true }));
    return settled();
  };
  const asked = answering(false);
  await remove();
  assert.deepEqual(asked, [`Remove Pixel? ${REMOVE_WARNING}`]);
  assert.ok(!at.did.includes('remove p'));
  answering(true);
  await remove();
  assert.ok(at.did.includes('remove p'));
  assert.deepEqual(said(el, '[data-devices] li'), ['Tablet Remove']);
  assert.equal(textOf(page.document.activeElement), 'Devices');
});

test('a phone that could not be removed stays, with the reason', async () => {
  answering(true);
  const el = await account(world({
    connection: { removeDevice: async () => { throw Object.assign(new Error('busy'), { reason: 'busy' }); } },
  }));
  await press(el, 'Remove');
  assert.deepEqual(said(el, '[role=alert]'), ['Pixel could not be removed: busy']);
  assert.equal(said(el, '[data-devices] li').length, 2);
  assert.equal(el.querySelector('[data-devices] button').getAttribute('aria-disabled'), 'false');
});

const LISTED = {
  kind: 'listed', login: 'ana', publisher: { login: 'Ana', rank: 'trusted' },
  rows: [
    { name: 'farm 1.3.0', detail: 'Waiting for the catalog', state: 'Pull request #7 open', href: 'https://github.com/BotMakerDev/botmaker-catalog/pull/7', waiting: true },
    { name: 'farm', detail: 'Bot · v1.2.0', state: 'Listed', href: 'https://github.com/ana/farm', waiting: false },
  ],
};

test('your listings: from GitHub once it is linked', async () => {
  const at = world({
    user: { ...ana },
    listings: async (user) => (user.providerData.includes(github) ? LISTED : { kind: 'link' }),
  });
  const el = await account(at);
  assert.deepEqual(said(el, '[data-listings] li'), []);
  await press(el, 'Link GitHub');
  assert.ok(at.did.includes('link'));
  assert.deepEqual(said(el, '[data-listings] li'),
    ['farm 1.3.0 Waiting for the catalog Pull request #7 open', 'farm Bot · v1.2.0 Listed']);
  assert.match(textOf(el), /Signed in with Google and GitHub/);
  assert.match(textOf(el), /for GitHub user ana\. Rank: Trusted\./);
  const own = shown(el, 'a').find((a) => textOf(a) === 'Your public page');
  assert.equal(own.getAttribute('href'), '/publishers/Ana/');
});

test('your listings: none yet, and a catalog that cannot be read', async () => {
  const none = await account(world({ listings: async () => ({ kind: 'listed', login: 'ana', rows: [] }) }));
  assert.match(textOf(none), /Nothing of yours is in the catalog yet/);
  open.close();
  const broken = await account(world({ listings: async () => { throw new Error('GitHub answered 403'); } }));
  assert.deepEqual(said(broken, '[role=alert]'), ['Your listings could not be read: GitHub answered 403']);
});

test('signing out closes the relay, and a hidden tab coming back does not reopen it', async () => {
  const at = world();
  const el = await account(at);
  await press(el, 'Sign out');
  assert.deepEqual(at.did, ['open', 'sign out', 'close']);
  page.document.dispatchEvent(new page.Event('visibilitychange'));
  await settled();
  assert.deepEqual(at.did, ['open', 'sign out', 'close']);
  assert.deepEqual(said(el, 'button'), ['Sign in with Google', 'Sign in with GitHub']);
});

test('one person\'s late answer never shows on the next one\'s page', async () => {
  let answer;
  const at = world({ connection: { pcs: () => new Promise((resolve) => { answer = resolve; }) } });
  const el = await account(at);
  const first = answer;
  at.be({ email: 'bo@example.com', providerData: [google] });
  await settled();
  first([DESK]);
  await settled();
  assert.match(textOf(el), /bo@example\.com/);
  assert.doesNotMatch(textOf(el), /Desk/);
});

test('deleting: says what goes, signs in again, then the relay forgets before Firebase', async () => {
  const at = world();
  const el = await account(at);
  await press(el, 'Delete account…');
  const dialog = el.querySelector('dialog');
  assert.ok(dialog.open);
  assert.match(textOf(dialog), /Desk, Unnamed PC become unowned/);
  await press(el, 'Keep my account');
  assert.ok(!dialog.open);
  await press(el, 'Delete account…');
  await press(el, 'Sign in and delete');
  assert.deepEqual(at.did.filter((step) => step !== 'close'),
    ['open', 'reauthenticate', 'refresh', 'relay forgets', 'firebase forgets']);
  assert.deepEqual(said(el, 'h1'), ['Your BotMaker account']);
});

test('a deletion that stops half way says so, and trying again does the other half only', async () => {
  let fail = true;
  const at = world();
  const { deleteFirebaseUser } = at.services;
  at.services.deleteFirebaseUser = async () => { if (fail) throw new Error('No network.'); return deleteFirebaseUser(); };
  const el = await account(at);
  await press(el, 'Delete account…');
  await press(el, 'Sign in and delete');
  assert.match(said(el, 'dialog [role=alert]')[0], /PCs and phones are gone from it.*No network\./);
  fail = false;
  await press(el, 'Sign in and delete');
  assert.equal(at.did.filter((step) => step === 'relay forgets').length, 1);
  assert.equal(at.did.at(-1), 'firebase forgets');
});

// On the real connection, which keeps the socket that failed.
test('deleting without the relay reaches for it again', async () => {
  let there = false;
  const asked = [];
  class Socket {
    constructor() {
      this.readyState = WebSocket.CONNECTING;
      setTimeout(() => {
        this.readyState = there ? WebSocket.OPEN : WebSocket.CLOSED;
        if (there) this.onopen();
        else this.onerror();
      }, 0);
    }

    // As a browser's: what is sent on a closed socket goes nowhere.
    send(data) {
      if (this.readyState !== WebSocket.OPEN) return;
      const { type } = JSON.parse(data);
      asked.push(type);
      if (type === 'delete-account') setTimeout(() => this.onclose({ reason: 'Account deleted' }), 0);
    }

    close() { this.readyState = WebSocket.CLOSED; }
  }
  const at = world({
    services: { connect: () => new AccountConnection({ getToken: async () => 'token', WebSocketImpl: Socket }) },
  });
  const el = await account(at);
  await press(el, 'Delete account…');
  await press(el, 'Sign in and delete');
  assert.deepEqual(said(el, 'dialog [role=alert]'), ['The account was not deleted: The relay could not be reached.']);
  there = true;
  await press(el, 'Sign in and delete');
  await settled();
  assert.deepEqual(asked, ['auth', 'delete-account']);
  assert.equal(at.did.at(-1), 'firebase forgets');
});

test('someone else signed in while the deletion ran: their account is left alone', async () => {
  let answer;
  const at = world({ connection: { deleteAccount: () => new Promise((resolve) => { answer = resolve; }) } });
  const el = await account(at);
  await press(el, 'Delete account…');
  await press(el, 'Sign in and delete');
  at.be({ email: 'bo@example.com', providerData: [google] });
  await settled();
  answer();
  await settled();
  assert.ok(!at.did.includes('firebase forgets'));
  assert.match(textOf(el), /bo@example\.com/);
});

test('a relay that opens after the reader left is closed', async () => {
  const opened = [];
  const at = world({ connection: { open() { return new Promise((resolve) => { opened.push(resolve); }); } } });
  const el = await account(at);
  await press(el, 'Sign out');
  const before = at.did.filter((step) => step === 'close').length;
  opened[0]();
  await settled();
  assert.equal(at.did.filter((step) => step === 'close').length, before + 1);
});

test('two phones removed at once: neither button counts for the other', async () => {
  answering(true);
  const answers = [];
  const el = await account(world({ connection: { removeDevice: (id) => new Promise((resolve) => { answers.push([id, resolve]); }) } }));
  const buttons = () => [...el.querySelectorAll('[data-devices] button')];
  const click = (button) => button.dispatchEvent(new page.MouseEvent('click', { bubbles: true }));
  for (const button of [...buttons(), buttons()[0]]) click(button);
  await settled();
  assert.deepEqual(answers.map(([id]) => id), ['p', 't'], 'a second press on the first asks nothing');
  assert.deepEqual(buttons().map((b) => b.getAttribute('aria-disabled')), ['true', 'true']);
  answers[0][1]([TABLET]);
  await settled();
  assert.deepEqual(buttons().map((b) => b.getAttribute('aria-disabled')), ['true']);
});
