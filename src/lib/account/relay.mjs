// The website's account socket to the BotMaker relay (plan 2026-12-21-website-account.md phase 5). It signs in with a
// Firebase ID token and asks for the account's PCs and devices, removes a device, sends a bot to a PC and deletes the
// account. The browser is never one of the account's devices: it holds no key and never sends `register-device` or
// `hello-device`, so the relay answers only what a token's uid may see.

export const RELAY_ACCOUNT_URL = 'wss://pilot.botmakerhub.com/relay/account';

/** How often a fresh ID token is sent: Firebase tokens last an hour. */
export const TOKEN_EVERY_MS = 50 * 60 * 1000;

/** How long an answer is waited for. */
export const ANSWER_WAIT_MS = 15 * 1000;

/** What Studio says when a phone is removed: one paired by QR code only must scan again. */
export const REMOVE_WARNING =
  'The phone loses its PCs. If it paired with a PC by QR code only, it must scan that PC’s code again.';

const V = 1;

export class AccountConnection {
  /**
   * @param {{ url?: string, getToken: (fresh: boolean) => Promise<string>, WebSocketImpl?: typeof WebSocket }} options
   *   `getToken(fresh)` gives a Firebase ID token, a newly minted one when `fresh`.
   */
  constructor({ url = RELAY_ACCOUNT_URL, getToken, WebSocketImpl = globalThis.WebSocket }) {
    this.url = url;
    this.getToken = getToken;
    this.WebSocketImpl = WebSocketImpl;
    this.socket = null;
    this.waiting = [];
    this.timer = null;
    /** Called with the close's reason when the relay ends the socket (not after `close()`). */
    this.onClosed = () => {};
  }

  /** Opens the socket and signs in on it; resolves once `auth` is sent. */
  async open() {
    this.close();
    const idToken = await this.getToken(true);
    const socket = new this.WebSocketImpl(this.url);
    this.socket = socket;
    await new Promise((resolve, reject) => {
      socket.onopen = resolve;
      socket.onerror = () => reject(new Error('The relay could not be reached.'));
    });
    socket.onerror = null;
    socket.onmessage = (event) => this.heard(event.data);
    socket.onclose = (event) => {
      if (this.socket !== socket) return;
      this.ended(new Error(event.reason || 'The relay closed the connection.'));
      this.onClosed(event.reason || '');
    };
    this.write({ type: 'auth', v: V, idToken });
    this.timer = setInterval(() => this.refresh().catch(() => {}), TOKEN_EVERY_MS);
  }

  /** Sends a newly minted token: keeps the socket signed in, and makes a fresh sign-in count for `deleteAccount`. */
  async refresh() {
    const idToken = await this.getToken(true);
    this.write({ type: 'token', v: V, idToken });
  }

  /** The account's PCs: `{ pcId, name, online, approved }`. */
  pcs() {
    return this.ask({ type: 'pcs', v: V }, (m) => (m.type === 'pcs' ? m.list : undefined), 'pcs');
  }

  /** The account's phones: `{ deviceId, name, lastSeen }`. */
  devices() {
    return this.ask({ type: 'devices', v: V }, (m) => (m.type === 'devices' ? m.list : undefined), 'devices');
  }

  /** Removes one of the account's phones; resolves with the devices left. */
  removeDevice(deviceId) {
    return this.ask({ type: 'remove-device', v: V, deviceId },
      (m) => (m.type === 'devices' ? m.list : undefined), 'remove-device');
  }

  /**
   * Deletes the account on the relay. The relay wants a sign-in made in the last minutes: reauthenticate, then
   * `refresh()`, first. Resolves when the relay closes the socket for it; rejects with reason `sign-in-again`.
   */
  deleteAccount() {
    if (!this.socket) return Promise.reject(new Error('Not connected.'));
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('The relay did not answer.')), ANSWER_WAIT_MS);
      this.waiting.push({
        match: (m) => (m.type === 'error' && m.of === 'delete-account' ? m : undefined),
        resolve: (m) => { clearTimeout(timeout); reject(Object.assign(new Error(m.reason), { reason: m.reason })); },
        // The relay answers a deletion by closing every socket of the account with this reason.
        reject: (e) => { clearTimeout(timeout); if (e.message === 'Account deleted') resolve(); else reject(e); },
      });
      this.write({ type: 'delete-account', v: V });
    });
  }

  /** Sends a bot to one of the account's PCs: `'sent'`, or the relay's reason (`not-yours`, `offline`, `busy`, …). */
  send(pcId, repo) {
    return this.ask({ type: 'send', v: V, pcId, repo },
      (m) => (m.type === 'sent' && m.pcId === pcId ? 'sent' : undefined), 'send', true);
  }

  /** Closes the socket; what waited is refused. */
  close() {
    clearInterval(this.timer);
    this.timer = null;
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      this.ended(new Error('Closed.'));
      socket.close(1000, 'Page hidden');
    }
  }

  ask(message, match, of, reasonIsAnswer = false) {
    if (!this.socket) return Promise.reject(new Error('Not connected.'));
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.waiting = this.waiting.filter((w) => w !== waiter);
        reject(new Error('The relay did not answer.'));
      }, ANSWER_WAIT_MS);
      const waiter = {
        match: (m) => {
          if (m.type === 'error' && m.of === of) return { error: m.reason };
          const value = match(m);
          return value === undefined ? undefined : { value };
        },
        resolve: (got) => {
          clearTimeout(timeout);
          if (got.error === undefined) resolve(got.value);
          else if (reasonIsAnswer) resolve(got.error);
          else reject(Object.assign(new Error(got.error), { reason: got.error }));
        },
        reject: (e) => { clearTimeout(timeout); reject(e); },
      };
      this.waiting.push(waiter);
      this.write(message);
    });
  }

  heard(data) {
    let message;
    try {
      message = JSON.parse(String(data));
    } catch {
      return;
    }
    if (!message || message.v !== V) return;
    for (const waiter of this.waiting) {
      const got = waiter.match(message);
      if (got !== undefined) {
        this.waiting = this.waiting.filter((w) => w !== waiter);
        waiter.resolve(got);
        return;
      }
    }
  }

  ended(error) {
    clearInterval(this.timer);
    this.timer = null;
    const waiting = this.waiting;
    this.waiting = [];
    for (const waiter of waiting) waiter.reject(error);
  }

  write(message) {
    this.socket?.send(JSON.stringify(message));
  }
}

/**
 * Keeps `connection` open only while the page is visible: hidden closes it, visible again reopens it with a fresh
 * token (a tab left in the background past the token's hour comes back signed in). `reopened` runs after each reopen.
 */
export function followVisibility(connection, doc, reopened = () => {}) {
  const changed = async () => {
    if (doc.visibilityState === 'hidden') {
      connection.close();
      return;
    }
    if (connection.socket) return;
    try {
      await connection.open();
      reopened();
    } catch {
      // The page shows the relay as unreachable on its next ask.
    }
  };
  doc.addEventListener('visibilitychange', changed);
  return () => doc.removeEventListener('visibilitychange', changed);
}
