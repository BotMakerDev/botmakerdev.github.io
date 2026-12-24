<script setup>
// The account page. The build draws it before anyone is known: loading, or not set up. In the browser it follows who is
// signed in, and holds the one relay connection the PCs and phones come from.
import { computed, onBeforeUnmount, onMounted, shallowRef, triggerRef, useTemplateRef, watch } from 'vue';
import { followVisibility } from '../../lib/account/relay.mjs';
import { accountView, signInProblem } from '../../scripts/account.mjs';
import DeleteDialog from './DeleteDialog.vue';
import Devices from './Devices.vue';
import Listings from './Listings.vue';
import Pcs from './Pcs.vue';

const props = defineProps({
  /** Whether this build can sign in. */
  configured: { type: Boolean, required: true },
  /**
   * What the page's script gives, which a build has not: lib/account/firebase.mjs's functions, `connect()` for a new
   * AccountConnection and `listings(user)`, publishers.mjs's yourListings.
   */
  services: { type: Object, default: null },
});

const failed = shallowRef('');
/** Firebase's user, as it is: undefined until known, null for nobody. */
const user = shallowRef(undefined);
const pcs = shallowRef(null);
const devices = shallowRef(null);
const problem = shallowRef('');
const signInFailed = shallowRef('');

const view = computed(() => accountView({
  configured: props.configured, failed: failed.value, user: user.value, listed: pcs.value !== null, problem: problem.value,
}));

let connection = null;
let unfollow = () => {};
/** The relay deleted its half of the account: only Firebase's is left to delete. */
let forgotten = false;

function leave() {
  unfollow();
  unfollow = () => {};
  connection?.close();
  connection = null;
}

/** Whether messages reach the relay: a connection keeps its socket after the socket ended. */
const reachable = (at) => at?.socket?.readyState === WebSocket.OPEN;

// An answer that comes after the reader signed out, or as someone else, is another account's: `mine` tells.
async function list(mine) {
  if (mine !== connection) {
    // It opened after leave(), which could not close it yet.
    mine.close();
    return;
  }
  try {
    const got = [await mine.pcs(), await mine.devices()];
    if (mine !== connection) return;
    [pcs.value, devices.value] = got;
    problem.value = '';
  } catch (e) {
    if (mine === connection) problem.value = `Your PCs and phones could not be listed. ${e.message}`;
  }
}

async function enter() {
  const mine = props.services.connect();
  connection = mine;
  mine.onClosed = (reason) => {
    if (mine === connection && reason && document.visibilityState === 'visible') {
      problem.value = `The relay closed the connection: ${reason}`;
    }
  };
  unfollow = followVisibility(mine, document, () => list(mine));
  try {
    await mine.open();
  } catch (e) {
    if (mine === connection) problem.value = `Your PCs and phones could not be listed. ${e.message}`;
    return;
  }
  await list(mine);
}

function changed(next) {
  leave();
  pcs.value = null;
  devices.value = null;
  problem.value = '';
  signInFailed.value = '';
  forgotten = false;
  user.value = next;
  if (next) enter();
}

let unwatch = () => {};
onMounted(async () => {
  if (!props.configured) return;
  try {
    unwatch = await props.services.watchUser(changed) ?? unwatch;
  } catch (e) {
    failed.value = e.message;
  }
});
onBeforeUnmount(() => {
  unwatch();
  leave();
});

// Signing in or out takes the pressed button away: the keyboard goes to the title rather than to the top of the page.
const title = useTemplateRef('title');
watch(() => view.value.kind, (_, before) => {
  if (before !== 'loading') title.value.focus();
}, { flush: 'post' });

async function signIn(provider) {
  signInFailed.value = '';
  try {
    await props.services.signIn(provider);
  } catch (e) {
    signInFailed.value = signInProblem(e);
  }
}

/** @returns {Promise<boolean>} whether the phone is gone */
async function removeDevice(device) {
  const mine = connection;
  try {
    if (!reachable(mine)) await mine.open();
    const left = await mine.removeDevice(device.deviceId);
    if (mine === connection) {
      devices.value = left;
      problem.value = '';
    }
    return true;
  } catch (e) {
    if (mine === connection) problem.value = `${device.name} could not be removed: ${e.reason ?? e.message}`;
    return false;
  }
}

async function linkGitHub() {
  await props.services.linkGitHub();
  // The same user, with one more sign-in method: Vue sees no change by itself.
  user.value = await props.services.currentUser();
  triggerRef(user);
}

async function deleteAccount() {
  const { reauthenticate, deleteFirebaseUser } = props.services;
  const mine = connection;
  // Another tab may sign out, or in as someone else, meanwhile: that account was never asked about.
  const stillMine = () => {
    if (mine !== connection) throw new Error('Who is signed in changed meanwhile.');
  };
  try {
    await reauthenticate();
    stillMine();
    if (!forgotten) {
      // Either way the relay gets the new sign-in, which it wants before it deletes.
      if (reachable(mine)) await mine.refresh();
      else await mine.open();
      stillMine();
      await mine.deleteAccount();
      stillMine();
      forgotten = true;
      // Before a hidden tab coming back opens the account again.
      leave();
      pcs.value = [];
      devices.value = [];
    }
    await deleteFirebaseUser();
  } catch (e) {
    throw Object.assign(e, { half: forgotten });
  }
}
</script>

<template>
  <div class="account" :data-view="view.kind">
    <div class="title-row">
      <h1 ref="title" tabindex="-1">{{ view.title }}</h1>
      <button v-if="view.kind === 'signed-in'" type="button" class="btn" @click="services.signOut()">Sign out</button>
    </div>
    <p class="lede">{{ view.line }}</p>

    <template v-if="view.kind === 'signed-out'">
      <div class="ctas">
        <button type="button" class="btn primary" @click="signIn('google')">Sign in with Google</button>
        <button type="button" class="btn" @click="signIn('github')">Sign in with GitHub</button>
      </div>
      <p v-if="signInFailed" class="problem" role="alert">{{ signInFailed }}</p>
      <p class="note">Sign in with GitHub if you publish bots: your listings show here too.</p>
      <p class="note">This browser never becomes one of your devices. <a href="/privacy/#website">What the website reads</a></p>
    </template>

    <template v-else-if="view.kind === 'signed-in'">
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      <Pcs :pcs="pcs" :unknown="view.unknown" />
      <Devices :devices="devices" :unknown="view.unknown" :remove="removeDevice" />
      <Listings :user="user" :read="services.listings" :link="linkGitHub" />
      <DeleteDialog :pcs="pcs" :devices="devices" :erase="deleteAccount" />
    </template>
  </div>
</template>
