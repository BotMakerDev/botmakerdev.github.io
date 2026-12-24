<script setup>
// A list of the catalog's entries. A row `shown` leaves out is hidden, not removed: what it was saying (a PC being
// picked, "Didn't open?") is still there when the filter lets it back.
import EntryRow from './EntryRow.vue';
import { keyOf } from '../../scripts/gallery.mjs';

defineProps({
  rows: { type: Array, required: true },
  /** The keys (keyOf) of the rows to show; none given shows every row. */
  shown: { type: Set, default: null },
  publishers: { type: Array, default: () => [] },
  send: { type: Boolean, default: false },
  account: { type: Object, default: null },
});
</script>

<template>
  <ul class="glist">
    <EntryRow v-for="row in rows" v-show="!shown || shown.has(keyOf(row))" :key="keyOf(row)" :row="row" :publishers="publishers" :send="send" :account="account" />
  </ul>
</template>
