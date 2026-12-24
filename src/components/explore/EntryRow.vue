<script setup>
// One bot or plugin of the catalog, on Explore and on a publisher's page: drawn at build time, and by the same
// component in the browser. Every text lands as text, never as HTML: a description is whatever its author wrote.
//
// On a phone Send to my PC takes the place of Open in Studio, which nothing there could open (site.css, phone).
import { computed, ref } from 'vue';
import SendToPc from './SendToPc.vue';
import { RANK_LABEL } from '../../lib/catalog-read.mjs';
import { ownerOf, publisherPath } from '../../lib/publishers.mjs';
import { GONE, INSTALL, downloadLabel, factsLine, openLink, repoUrl, watchOpen } from '../../scripts/gallery.mjs';

const props = defineProps({
  /** src/scripts/gallery.mjs's Row. */
  row: { type: Object, required: true },
  /** The logins (lower case) the build made a page for: a row of one of them links it. */
  publishers: { type: Array, default: () => [] },
  /** Whether this build can sign in, which Send to my PC needs. */
  send: { type: Boolean, default: false },
  account: { type: Object, default: null },
});

const owner = computed(() => ownerOf(props.row.repo));
const publisher = computed(() => (props.publishers.includes(owner.value.toLowerCase()) ? publisherPath(owner.value) : ''));
const facts = computed(() => factsLine(props.row));

const missed = ref(false);
function opening() {
  // A new try starts clean: Studio may have been installed since the last miss.
  missed.value = false;
  watchOpen(window, document, () => { missed.value = true; });
}
</script>

<template>
  <li class="grow">
    <div class="gmain">
      <!-- The letter is under the picture: a row with no icon.png (a 404, alt="") shows the letter, with no script. -->
      <span class="gicon" aria-hidden="true">{{ row.letter }}<img v-if="row.icon" :src="row.icon" alt="" width="44" height="44" loading="lazy" /></span>
      <p class="gname"><b><a v-if="row.page" :href="row.page">{{ row.name }}</a><template v-else>{{ row.name }}</template></b> <span class="kind">{{ row.kind === 'bot' ? 'Bot' : 'Plugin' }}</span> <span v-if="publisher" class="gby">by <a :href="publisher">{{ owner }}</a></span></p>
      <p v-if="row.description" class="d">{{ row.description }}</p>
      <p v-if="row.forkOf" class="note">based on <a :href="repoUrl(row.forkOf)">{{ row.forkOf }}</a></p>
      <p v-if="facts" class="note gfacts">{{ facts }}</p>
      <template v-if="row.download">
        <div class="gget">
          <a class="btn sm primary on-computer" :href="openLink(row.repo)" @click="opening">Open in Studio</a>
          <SendToPc :offered="send" :repo="row.repo" :account="account">
            <a class="gfile" :href="row.download">{{ downloadLabel(row) }}</a>
            <span class="note missed" :hidden="!missed">Didn't open? <a :href="INSTALL">Install BotMaker Studio</a></span>
          </SendToPc>
        </div>
        <p class="note gneeds">Needs <a :href="INSTALL">BotMaker Studio</a><span class="on-phone"> on your computer</span></p>
      </template>
      <p v-else-if="row.gone" class="note">{{ GONE }}</p>
    </div>
    <span class="tag">{{ row.tag }}</span>
    <span :class="['rank', row.rank]">{{ RANK_LABEL[row.rank] }}</span>
    <span class="stars"><template v-if="row.stars !== undefined"><span aria-hidden="true">★ </span>{{ row.stars }}<span class="vh">{{ row.stars === 1 ? ' star' : ' stars' }}</span></template></span>
    <a class="btn sm" :href="repoUrl(row.repo)">Repository</a>
  </li>
</template>
