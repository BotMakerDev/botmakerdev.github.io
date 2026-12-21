// The account a page's Send to my PC uses (src/scripts/send-to-pc.mjs's Account): who is signed in, and one relay
// socket for the page, opened by the first send and kept only while the page is visible.

import { currentUser, idToken } from './firebase.mjs';
import { AccountConnection, followVisibility } from './relay.mjs';

export function pageAccount(doc = document) {
  let connection = null;
  return {
    signedIn: async () => Boolean(await currentUser()),
    async connection() {
      if (!connection) {
        connection = new AccountConnection({ getToken: (fresh) => idToken(fresh) });
        followVisibility(connection, doc);
      }
      if (!connection.socket) await connection.open();
      return connection;
    },
  };
}
