<script setup>
// The account's phones, each with a button that removes it.
import { reactive, useTemplateRef } from 'vue';
import { REMOVE_WARNING } from '../../lib/account/relay.mjs';
import { seenLine } from '../../scripts/account.mjs';

const props = defineProps({
  /** The relay's list; null while it is not known. */
  devices: { type: Array, default: null },
  /** What stands in place of an unknown list. */
  unknown: { type: String, default: '' },
  /** Removes a device; says whether it is gone. */
  remove: { type: Function, required: true },
});

/** The ids of the phones being removed. */
const leaving = reactive(new Set());
const heading = useTemplateRef('heading');

async function take(device) {
  if (leaving.has(device.deviceId) || !confirm(`Remove ${device.name}? ${REMOVE_WARNING}`)) return;
  leaving.add(device.deviceId);
  const gone = await props.remove(device);
  leaving.delete(device.deviceId);
  // Its button went with it: the keyboard stays at the list.
  if (gone) heading.value?.focus();
}
</script>

<template>
  <h2 ref="heading" tabindex="-1">Devices</h2>
  <div aria-live="polite" data-devices>
    <p v-if="!devices" class="note">{{ unknown }}</p>
    <p v-else-if="!devices.length" class="note">No phone is on this account yet.</p>
    <ul v-else class="rows">
      <li v-for="device in devices" :key="device.deviceId">
        <div class="name">
          <strong>{{ device.name }}</strong>
          {{ ' ' }}<span class="state">{{ seenLine(device.lastSeen) }}</span>
        </div>
        <!-- Not `disabled`, which would drop the keyboard's place should the removal fail. -->
        {{ ' ' }}<button type="button" class="btn sm" :aria-label="`Remove ${device.name}`" :aria-disabled="leaving.has(device.deviceId)" @click="take(device)">Remove</button>
      </li>
    </ul>
  </div>
  <p v-if="devices?.length" class="note">{{ REMOVE_WARNING }}</p>
</template>
