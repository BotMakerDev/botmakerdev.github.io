// Send to my PC (plan 2026-12-21-website-account.md phase 6): a bot's row sends the bot to one of the signed-in
// account's PCs through the relay, and Studio on that PC offers to open it. These are its steps, tested by
// test/send-to-pc.test.mjs; src/components/explore/SendToPc.vue shows them.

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
 * What a row shows under its links: the sign-in link, the PCs to pick from, or a sentence.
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
