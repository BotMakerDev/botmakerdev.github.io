// Send to my PC (plan 2026-12-21-website-account.md phase 6): a bot's gallery row sends the bot to one of the signed-in
// account's PCs through the relay, and Studio on that PC offers to open it. The pure steps are tested by
// test/send-to-pc.test.mjs; mountSend wires them to the gallery's rows.
//
// Nothing loads until the button is pressed: a reader who never sends never fetches Firebase or opens the socket.

import { el } from './dom.mjs';

export const SEND_LABEL = 'Send to my PC';
export const SIGNED_OUT = 'Sign in to send to your PC';
export const ACCOUNT_PAGE = '/account/';
export const NO_PCS = 'No PC is on your account yet: sign in to Studio on your PC first.';

export const pcName = (pc) => pc.name || 'Unnamed PC';

/**
 * What a send answered, as the row says it: `'sent'` or the relay's reason.
 *
 * @param {string} answer
 * @param {{name?: string}} pc
 */
export function sendSentence(answer, pc) {
  switch (answer) {
    case 'sent': return `Sent — check Studio on ${pcName(pc)}`;
    case 'not-yours': return 'This PC is not on your account.';
    case 'offline': return `${pcName(pc)} is offline.`;
    case 'busy': return 'Too many sends: try again in a minute.';
    case 'bad-repo': return 'This bot cannot be sent.';
    default: return `Not sent: ${answer}`;
  }
}

/**
 * What a row's panel shows: the sign-in link, the PCs to pick from, or a sentence.
 *
 * @typedef {{kind: 'signed-out'} | {kind: 'pcs', pcs: {pcId: string, name?: string, online: boolean}[]}
 *   | {kind: 'said', text: string}} SendState
 */

/**
 * @typedef {{ signedIn: () => Promise<boolean>,
 *   connection: () => Promise<Pick<import('../lib/account/relay.mjs').AccountConnection, 'pcs' | 'send'>> }} Account
 */

/** The first step after the button: who is signed in, then their PCs. @param {Account} account @returns {Promise<SendState>} */
export async function askPcs(account) {
  try {
    if (!await account.signedIn()) return { kind: 'signed-out' };
    const pcs = await (await account.connection()).pcs();
    return pcs.length ? { kind: 'pcs', pcs } : { kind: 'said', text: NO_PCS };
  } catch (e) {
    return { kind: 'said', text: `Your PCs could not be listed: ${e.reason ?? e.message}` };
  }
}

/** Sends `repo` to `pc`. @param {Account} account @returns {Promise<SendState>} */
export async function sendTo(account, pc, repo) {
  try {
    return { kind: 'said', text: sendSentence(await (await account.connection()).send(pc.pcId, repo), pc) };
  } catch (e) {
    return { kind: 'said', text: `Not sent: ${e.reason ?? e.message}` };
  }
}

/** A bot row's button. @param {Document} doc @param {string} repo */
export const sendButton = (doc, repo) => el(doc, 'button', { type: 'button', class: 'btn sm', 'data-send': repo }, SEND_LABEL);

/**
 * The panel's contents for a state: an offline PC is listed but cannot be picked.
 *
 * @param {Document} doc
 * @param {SendState} state
 * @returns {Node[]}
 */
export function panelContents(doc, state) {
  if (state.kind === 'signed-out') return [el(doc, 'p', { class: 'note' }, el(doc, 'a', { href: ACCOUNT_PAGE }, SIGNED_OUT))];
  if (state.kind === 'said') return [el(doc, 'p', { class: 'note', role: 'status' }, state.text)];
  return [
    el(doc, 'p', { class: 'note' }, 'Send it to:'),
    ...state.pcs.map((pc) => el(doc, 'button', {
      type: 'button', class: 'btn sm', 'data-send-pc': pc.pcId, ...(pc.online ? {} : { disabled: '' }),
    }, pc.online ? pcName(pc) : `${pcName(pc)} (offline)`)),
  ];
}

/**
 * Wires the Send buttons of `list`'s rows. The gallery redraws its rows on a search or a re-read; `restore` puts each
 * open panel back after a redraw.
 *
 * @param {HTMLElement} list
 * @param {Account} account
 */
export function mountSend(list, account) {
  /** @type {Map<string, SendState>} */
  const panels = new Map();
  const panelOf = (repo) => [...list.querySelectorAll('[data-send-panel]')].find((p) => p.dataset.sendPanel === repo);
  const show = (repo, state) => {
    panels.set(repo, state);
    const panel = panelOf(repo);
    if (!panel) return;
    panel.replaceChildren(...panelContents(document, state));
    panel.hidden = false;
  };

  list.addEventListener('click', async (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest('[data-send], [data-send-pc]');
    if (!(button instanceof HTMLButtonElement)) return;
    if (button.dataset.send) {
      const repo = button.dataset.send;
      show(repo, { kind: 'said', text: 'Looking for your PCs…' });
      show(repo, await askPcs(account));
      return;
    }
    const repo = button.closest('[data-send-panel]')?.dataset.sendPanel;
    const state = repo && panels.get(repo);
    const pc = state?.kind === 'pcs' ? state.pcs.find((p) => p.pcId === button.dataset.sendPc) : undefined;
    if (!pc) return;
    show(repo, { kind: 'said', text: `Sending to ${pcName(pc)}…` });
    show(repo, await sendTo(account, pc, repo));
  });

  return { restore: () => { for (const [repo, state] of panels) show(repo, state); } };
}
