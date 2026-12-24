<script setup>
// Every bot and plugin of the catalog, with a search and a filter by kind. The build draws the whole list, so it reads
// without JavaScript; the browser adds the two controls and reads the catalog again, so a listing merged since the
// build shows. A re-read that fails, for any reason, changes nothing on the page.
import { computed, onMounted, reactive, ref, shallowRef } from 'vue';
import EntryList from './EntryList.vue';
import { GUIDES } from '../../lib/nav.mjs';
import { filterRows, keyOf, kindAddress, kindFrom, mergeLive, readLive } from '../../scripts/gallery.mjs';

const props = defineProps({
  /** The build's rows, and whether the catalog read then: when it did not, they are the plugins written by hand. */
  built: { type: Array, required: true },
  ok: { type: Boolean, required: true },
  /** The plugin repositories the build made a page for. */
  pages: { type: Array, default: () => [] },
  publishers: { type: Array, default: () => [] },
  send: { type: Boolean, default: false },
  account: { type: Object, default: null },
});

const KINDS = [{ id: 'all', name: 'All' }, { id: 'bots', name: 'Bots' }, { id: 'plugins', name: 'Plugins' }];

const rows = shallowRef(props.built);
const read = ref(props.ok);
const filter = reactive({ query: '', kind: 'all' });
const inBrowser = ref(false);

const shown = computed(() => new Set(filterRows(rows.value, filter).map(keyOf)));
// "No bots yet" answers an unfiltered look at the bots; a search that finds nothing says so instead.
const noBots = computed(() => read.value && filter.kind !== 'plugins' && !filter.query.trim()
  && !rows.value.some((row) => row.kind === 'bot'));

function show(kind) {
  filter.kind = kind;
  // Replaced, not added: Back leaves the page, and coming back to it finds the filter in its address.
  window.history.replaceState(window.history.state, '', kindAddress(window.location.href, kind));
}

// Only once taken over: the first drawing has to be the build's.
onMounted(async () => {
  filter.kind = kindFrom(window.location.search);
  inBrowser.value = true;
  const live = mergeLive(props.built, await readLive(), new Set(props.pages));
  if (live === props.built) return;
  rows.value = live;
  read.value = true;
});
</script>

<template>
  <div>
    <div class="gfilters" :hidden="!inBrowser || rows.length === 0">
      <label class="vh" for="explore-search">Search bots and plugins</label>
      <input id="explore-search" v-model="filter.query" type="search" placeholder="Search bots and plugins" autocomplete="off" />
      <div class="kinds" role="group" aria-label="Show">
        <button v-for="kind in KINDS" :key="kind.id" type="button" class="pill" :aria-pressed="filter.kind === kind.id" @click="show(kind.id)">{{ kind.name }}</button>
      </div>
      <p class="note count" aria-live="polite">{{ inBrowser ? `${shown.size} of ${rows.length} shown` : '' }}</p>
    </div>

    <div v-if="!read" class="empty unread">
      <h2>The catalog could not be read</h2>
      <p>These are only the plugins with a page here. The whole list is on <a href="https://github.com/BotMakerDev/botmaker-catalog">GitHub</a>.</p>
    </div>

    <EntryList v-show="shown.size > 0" :rows="rows" :shown="shown" :publishers="publishers" :send="send" :account="account" />

    <p v-if="rows.length > 0 && shown.size === 0 && !noBots" class="note none">Nothing matches. Try another word, or All.</p>

    <div v-if="noBots" class="empty no-bots">
      <h2>No bots yet</h2>
      <p>The first bot listed here could be yours: publish it from Studio, or run <code>botmaker bot publish</code> in its folder.</p>
      <a class="btn primary" :href="GUIDES.publishBot">How to publish</a>
    </div>
  </div>
</template>
