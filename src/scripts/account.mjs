// What the account page says: its view of a state, and its sentences (components/account/ draws them). Plain code: the
// steps themselves, signing in and the relay, are lib/account/'s.

import { providersOf } from '../lib/account/firebase.mjs';

const METHOD = { google: 'Google', github: 'GitHub' };
export const methodName = (provider) => METHOD[provider] ?? provider;
export const pcName = (pc) => pc.name || 'Unnamed PC';

const NOBODY = 'Your BotMaker account';

/** What stands in place of a list that is not there, by why. */
const UNKNOWN = { asking: 'Looking…', unreachable: 'Not known right now.', listed: '' };

/**
 * @typedef {'unconfigured' | 'loading' | 'unavailable' | 'signed-out' | 'signed-in'} ViewKind
 * @typedef {'asking' | 'unreachable' | 'listed'} RelayState whether the account's PCs and phones are here, and if not, why
 *
 * @param {object} state
 * @param {boolean} state.configured whether this build can sign in
 * @param {string} [state.failed] why sign-in did not load
 * @param {object | null} [state.user] Firebase's user; null for nobody, undefined while that is not known
 * @param {boolean} [state.listed] whether the relay gave the PCs and phones
 * @param {string} [state.problem] what last went wrong with the relay
 * @returns {{kind: ViewKind, title: string, line: string, relay?: RelayState, unknown?: string}}
 */
export function accountView({ configured, failed = '', user, listed = false, problem = '' }) {
  if (!configured) {
    return { kind: 'unconfigured', title: NOBODY, line: 'Sign-in is not set up on this copy of the website.' };
  }
  if (failed) return { kind: 'unavailable', title: NOBODY, line: `Sign-in could not be loaded: ${failed}` };
  if (user === undefined) return { kind: 'loading', title: NOBODY, line: 'Checking whether you are signed in…' };
  if (user === null) {
    return {
      kind: 'signed-out', title: NOBODY,
      line: 'The same account as Studio and the phone app. Sign in to see your PCs, remove a phone, send a bot from '
        + 'Explore to a PC, or delete the account.',
    };
  }
  const relay = listed ? 'listed' : problem ? 'unreachable' : 'asking';
  const methods = providersOf(user).map(methodName).join(' and ');
  return {
    kind: 'signed-in', title: 'Your account', relay, unknown: UNKNOWN[relay],
    line: `Signed in with ${methods}${user.email ? ` · ${user.email}` : ''}`,
  };
}

/** When a phone was last seen, in the reader's own words for a day; nothing for a date that is none. */
export function seenLine(iso) {
  const at = new Date(iso);
  return Number.isNaN(at.getTime()) ? ''
    : `Seen ${at.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
}

export function signInProblem(e) {
  if (e.code === 'auth/account-exists-with-different-credential') {
    return 'This email already has an account with the other sign-in method: use that one.';
  }
  if (e.code === 'auth/popup-closed-by-user') return 'Sign-in did not finish: its window was closed.';
  return `Sign-in did not finish: ${e.message}`;
}

export function linkProblem(e) {
  return e.code === 'auth/credential-already-in-use'
    ? 'That GitHub account is already another BotMaker account: sign in with GitHub to use that one.'
    : `GitHub was not linked: ${e.message}`;
}

/** @param {boolean} [half] whether the relay already deleted what it kept */
export function deletionProblem(e, half = false) {
  if (half) return `Your PCs and phones are gone from it, but the account itself was not deleted. Try again. (${e.message})`;
  if (e.reason === 'sign-in-again') return 'The sign-in was not fresh enough: try again.';
  return `The account was not deleted: ${e.message}`;
}

/** What deleting the account takes, line by line. A list the relay never gave (null) is told without names. */
export function deletionItems(pcs, devices) {
  const names = (list, nameOf) => list.map(nameOf).join(', ');
  const items = [];
  if (!pcs) items.push('Your PCs become unowned and change their keys.');
  else if (pcs.length === 1) items.push(`${pcName(pcs[0])} becomes unowned and changes its keys.`);
  else if (pcs.length) items.push(`${names(pcs, pcName)} become unowned and change their keys.`);
  if (!devices) items.push('Your phones lose your PCs.');
  else if (devices.length) items.push(`${names(devices, (d) => d.name)} ${devices.length === 1 ? 'loses' : 'lose'} your PCs.`);
  items.push('Your catalog listings stay; they belong to your GitHub account.');
  return items;
}
