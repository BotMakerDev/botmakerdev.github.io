<script setup>
// Send to my PC on a bot's row: the button, and under the row's links what came of it. The steps are
// src/scripts/send-to-pc.mjs's. Nothing loads until the button is pressed: a reader who never sends never fetches
// Firebase or opens the relay's socket.
import { ref } from 'vue';
import { ACCOUNT_PAGE, SEND_LABEL, SIGNED_OUT, askPcs, pcName, sendTo } from '../../scripts/send-to-pc.mjs';

const props = defineProps({
  repo: { type: String, required: true },
  /** Whether this build can sign in; without it only the slot is drawn. */
  offered: { type: Boolean, default: false },
  /** send-to-pc.mjs's Account; the page gives it in the browser, a build has none. */
  account: { type: Object, default: null },
});

/** @type {import('vue').Ref<import('../../scripts/send-to-pc.mjs').SendState | null>} */
const state = ref(null);
// A second press starts over: an answer to the first one, arriving late, is dropped.
let latest = 0;

async function run(saying, step) {
  const mine = ++latest;
  state.value = { kind: 'said', text: saying };
  const next = await step();
  if (mine === latest) state.value = next;
}

const panel = ref(null);
const ask = () => run('Looking for your PCs…', () => askPcs(props.account));
function send(pc) {
  // The pressed button goes away with the list: the keyboard stays here rather than at the top of the page.
  panel.value.focus();
  return run(`Sending to ${pcName(pc)}…`, () => sendTo(props.account, pc, props.repo));
}
</script>

<template>
  <button v-if="offered" type="button" class="btn sm send" @click="ask">{{ SEND_LABEL }}</button>
  <!-- The row's other links, between the two: Tab goes through them in the order they are drawn. -->
  <slot />
  <div v-if="offered" ref="panel" class="gsend" aria-live="polite" tabindex="-1" :hidden="!state">
    <p v-if="state?.kind === 'signed-out'" class="note"><a :href="ACCOUNT_PAGE">{{ SIGNED_OUT }}</a></p>
    <p v-else-if="state?.kind === 'said'" class="note">{{ state.text }}</p>
    <template v-else-if="state">
      <p class="note">Send it to:</p>
      <!-- An offline PC is listed but cannot be picked. -->
      <button v-for="pc in state.pcs" :key="pc.pcId" type="button" class="btn sm" :disabled="!pc.online" @click="send(pc)">{{ pc.online ? pcName(pc) : `${pcName(pc)} (offline)` }}</button>
    </template>
  </div>
</template>
