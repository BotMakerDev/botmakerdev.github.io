<script setup>
// Deleting the account: what goes with it, then a fresh sign-in, which the deletion needs.
import { computed, shallowRef, useTemplateRef } from 'vue';
import { deletionItems, deletionProblem } from '../../scripts/account.mjs';

const props = defineProps({
  pcs: { type: Array, default: null },
  devices: { type: Array, default: null },
  /** Signs in again and deletes; what it throws has `half` once the relay's part is gone. */
  erase: { type: Function, required: true },
});

const items = computed(() => deletionItems(props.pcs, props.devices));
const dialog = useTemplateRef('dialog');
const problem = shallowRef('');
const busy = shallowRef(false);

function ask() {
  problem.value = '';
  dialog.value.showModal();
}

async function confirmed() {
  if (busy.value) return;
  problem.value = '';
  busy.value = true;
  try {
    await props.erase();
    // Signed out by now, the page may have taken the dialog away.
    dialog.value?.close();
  } catch (e) {
    problem.value = deletionProblem(e, e.half);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <h2>Delete account</h2>
  <p>Your PCs become unowned and change their keys; your phones lose them. Listings in the catalog stay.</p>
  <button type="button" class="btn danger" @click="ask">Delete account…</button>

  <dialog ref="dialog" aria-labelledby="delete-title">
    <h2 id="delete-title">Delete your BotMaker account?</h2>
    <ul>
      <li v-for="item in items" :key="item">{{ item }}</li>
    </ul>
    <p>To be sure it is you, sign in once more first.</p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <div class="ctas">
      <button type="button" class="btn" @click="dialog.close()">Keep my account</button>
      <!-- Not `disabled`, which would drop the keyboard's place should the deletion fail. -->
      <button type="button" class="btn danger" :aria-disabled="busy" @click="confirmed">Sign in and delete</button>
    </div>
  </dialog>
</template>
