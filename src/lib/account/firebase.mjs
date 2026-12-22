// Sign-in on the website: the same Firebase project as Studio and the phone app (`botmaker-pilot`), so the same account and
// uid. The web config's API key and app id come from the build's environment (PUBLIC_FIREBASE_API_KEY,
// PUBLIC_FIREBASE_APP_ID, the repository's Actions variables), never from this source. The SDK loads only when used.

export const FIREBASE_PROJECT = 'botmaker-pilot';

/** Whether this build can sign in at all. */
export const configured = () => Boolean(import.meta.env.PUBLIC_FIREBASE_API_KEY);

let loaded = null;

async function load() {
  loaded ??= (async () => {
    const app = await import('firebase/app');
    const sdk = await import('firebase/auth');
    const instance = app.getApps()[0] ?? app.initializeApp({
      apiKey: import.meta.env.PUBLIC_FIREBASE_API_KEY,
      appId: import.meta.env.PUBLIC_FIREBASE_APP_ID || undefined,
      projectId: FIREBASE_PROJECT,
      authDomain: `${FIREBASE_PROJECT}.firebaseapp.com`,
    });
    const auth = sdk.getAuth(instance);
    // A sign-in that fell back to a redirect comes back here: finish it before anyone asks who is signed in.
    await sdk.getRedirectResult(auth).catch(() => null);
    await auth.authStateReady();
    return { sdk, auth };
  })();
  return loaded;
}

const providerOf = (sdk, provider) => (provider === 'github' ? new sdk.GithubAuthProvider() : new sdk.GoogleAuthProvider());

/** A popup the browser blocks or cannot open (phones): the redirect is used instead. */
const popupRefused = (e) => ['auth/popup-blocked', 'auth/operation-not-supported-in-environment',
  'auth/cancelled-popup-request'].includes(e?.code);

/** Signs in with `provider` ('google' | 'github'): a popup, or a redirect when the popup is blocked. */
export async function signIn(provider) {
  const { sdk, auth } = await load();
  try {
    await sdk.signInWithPopup(auth, providerOf(sdk, provider));
  } catch (e) {
    if (!popupRefused(e)) throw e;
    await sdk.signInWithRedirect(auth, providerOf(sdk, provider));
  }
}

/** The signed-in user, or null. */
export async function currentUser() {
  const { auth } = await load();
  return auth.currentUser;
}

/** Calls `changed(user | null)` now and on every sign-in or sign-out. */
export async function watchUser(changed) {
  const { sdk, auth } = await load();
  return sdk.onAuthStateChanged(auth, changed);
}

/** The user's ID token, a newly minted one when `fresh`. */
export async function idToken(fresh = false) {
  const user = await currentUser();
  if (!user) throw new Error('Not signed in.');
  return user.getIdToken(fresh);
}

/** The sign-in methods linked to the account: 'google', 'github'. */
export function providersOf(user) {
  return (user?.providerData ?? []).map((p) => (p.providerId === 'github.com' ? 'github'
    : p.providerId === 'google.com' ? 'google' : p.providerId));
}

/** Links GitHub to the signed-in account; the uid stays the same. */
export async function linkGitHub() {
  const { sdk, auth } = await load();
  if (!auth.currentUser) throw new Error('Not signed in.');
  await sdk.linkWithPopup(auth.currentUser, new sdk.GithubAuthProvider());
}

/** A fresh sign-in with a method the account already has, as deleting the account requires. */
export async function reauthenticate() {
  const { sdk, auth } = await load();
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in.');
  const provider = providersOf(user).includes('google') ? 'google' : 'github';
  await sdk.reauthenticateWithPopup(user, providerOf(sdk, provider));
}

export async function signOut() {
  const { sdk, auth } = await load();
  await sdk.signOut(auth);
}

/** Deletes the Firebase user itself, after the relay deleted what it kept. */
export async function deleteFirebaseUser() {
  const { sdk, auth } = await load();
  if (auth.currentUser) await sdk.deleteUser(auth.currentUser);
}
