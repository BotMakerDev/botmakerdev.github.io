<script setup>
// The account's PCs, and whether each is reachable now.
import { pcName } from '../../scripts/account.mjs';

defineProps({
  /** The relay's list; null while it is not known. */
  pcs: { type: Array, default: null },
  /** What stands in place of an unknown list. */
  unknown: { type: String, default: '' },
});
</script>

<template>
  <h2>PCs</h2>
  <div aria-live="polite" data-pcs>
    <p v-if="!pcs" class="note">{{ unknown }}</p>
    <p v-else-if="!pcs.length" class="note">No PC is on this account yet. In Studio, open Remote Pilot and sign in.</p>
    <ul v-else class="rows">
      <li v-for="pc in pcs" :key="pc.pcId">
        <strong class="name">{{ pcName(pc) }}</strong>
        {{ ' ' }}<span class="state" :class="{ on: pc.online }">{{ pc.online ? 'Online' : 'Offline' }}</span>
      </li>
    </ul>
  </div>
</template>
