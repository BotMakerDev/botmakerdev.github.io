<script setup>
// Your listings: the catalog's entries of the linked GitHub account, and its open catalog pull requests.
import { shallowRef, watch } from 'vue';
import { RANK_LABEL } from '../../lib/catalog-read.mjs';
import { GUIDES } from '../../lib/nav.mjs';
import { publisherPath } from '../../lib/publishers.mjs';
import { linkProblem } from '../../scripts/account.mjs';

const props = defineProps({
  user: { type: Object, required: true },
  /** publishers.mjs's yourListings. */
  read: { type: Function, required: true },
  /** Links GitHub to the signed-in account. */
  link: { type: Function, required: true },
});

/** What `read` gave; null while it is awaited. */
const mine = shallowRef(null);
const problem = shallowRef('');
// Reading starts over for another user or after a link: an answer to an earlier start is dropped.
let latest = 0;

async function load() {
  const start = ++latest;
  mine.value = null;
  problem.value = '';
  try {
    const got = await props.read(props.user);
    if (start === latest) mine.value = got;
  } catch (e) {
    if (start === latest) problem.value = `Your listings could not be read: ${e.message}`;
  }
}
watch(() => props.user, load, { immediate: true });

async function linkGitHub() {
  problem.value = '';
  try {
    await props.link();
  } catch (e) {
    problem.value = linkProblem(e);
    return;
  }
  await load();
}
</script>

<template>
  <h2>Your listings</h2>
  <div aria-live="polite" data-listings>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-else-if="!mine" class="note">Looking…</p>
    <template v-if="mine?.kind === 'link'">
      <p>Your bots and plugins in the catalog belong to your GitHub account. Link it to see them here. You stay the same
        account.</p>
      <button type="button" class="btn primary" @click="linkGitHub">Link GitHub</button>
    </template>
    <template v-else-if="mine">
      <p class="note">
        From the catalog, for GitHub user {{ mine.login }}.
        <template v-if="mine.publisher">
          Rank: {{ RANK_LABEL[mine.publisher.rank] }}.
          <a :href="publisherPath(mine.publisher.login)">Your public page</a>
        </template>
      </p>
      <p v-if="!mine.rows.length" class="note">Nothing of yours is in the catalog yet. <a :href="GUIDES.publishBot">How to publish</a></p>
      <ul v-else class="rows">
        <li v-for="row in mine.rows" :key="row.href">
          <div class="name">
            <strong>{{ row.name }}</strong>
            {{ ' ' }}<span class="state">{{ row.detail }}</span>
          </div>
          {{ ' ' }}<a class="chip" :class="{ waiting: row.waiting }" :href="row.href">{{ row.state }}</a>
        </li>
      </ul>
    </template>
  </div>
  <p class="note">Linking does not let the website publish: publishing stays in Studio and the botmaker command.</p>
</template>
